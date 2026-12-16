import sys
import types
import pytest
import requests
from fastapi.testclient import TestClient

import app.core.database as db_module
from app.core.search_engine import SemanticSearchEngine, _InMemoryChromaClient
from app.main import app as fastapi_app


class _DummyResponse:
    def __init__(self, status_code: int, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(f"HTTP {self.status_code}", response=self)


def _make_hf_engine(monkeypatch, *, token: str = "hf_test_token") -> SemanticSearchEngine:
    monkeypatch.setenv("TEST_EMBEDDINGS", "false")
    monkeypatch.setenv("USE_HF_INFERENCE", "true")
    monkeypatch.setenv("HF_TOKEN", token)
    fake_chromadb = types.SimpleNamespace(
        PersistentClient=lambda path: _InMemoryChromaClient()
    )
    monkeypatch.setitem(sys.modules, "chromadb", fake_chromadb)
    return SemanticSearchEngine(db_path="./unused-test-chroma")


def test_hf_embeddings_uses_router_endpoint_and_parses_vectors(monkeypatch):
    engine = _make_hf_engine(monkeypatch)
    captured = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        captured["timeout"] = timeout
        return _DummyResponse(200, [[0.1, 0.2], [0.3, 0.4]])

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)

    vectors = engine.get_embeddings(["shoes", "jacket"])

    assert vectors == [[0.1, 0.2], [0.3, 0.4]]
    assert (
        captured["url"]
        == "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction"
    )
    assert captured["headers"] == {"Authorization": "Bearer hf_test_token"}
    assert captured["json"] == {"inputs": ["shoes", "jacket"]}
    assert captured["timeout"] <= 15


def test_hf_embeddings_respects_custom_endpoint_env(monkeypatch):
    monkeypatch.setenv(
        "HF_INFERENCE_API_URL",
        "https://custom-hf.example.com/pipeline/feature-extraction",
    )
    engine = _make_hf_engine(monkeypatch)
    seen_urls = []

    def fake_post(url, headers=None, json=None, timeout=None):
        seen_urls.append(url)
        return _DummyResponse(200, [[0.5, 0.6]])

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)

    assert engine.get_embeddings(["boots"]) == [[0.5, 0.6]]
    assert seen_urls == ["https://custom-hf.example.com/pipeline/feature-extraction"]


@pytest.mark.parametrize("status_code", [401, 402, 403, 404, 410, 422])
def test_hf_embeddings_fails_fast_on_permanent_4xx_without_sleeping(monkeypatch, status_code):
    engine = _make_hf_engine(monkeypatch)
    calls = []
    sleeps = []

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append(url)
        return _DummyResponse(status_code, {"error": "permanent failure"})

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)
    monkeypatch.setattr("app.core.search_engine.time.sleep", sleeps.append)

    with pytest.raises(requests.HTTPError):
        engine.get_embeddings(["waterproof jacket"])

    assert len(calls) == 1
    assert sleeps == []


def test_hf_embeddings_retries_503_with_bounded_wait(monkeypatch):
    engine = _make_hf_engine(monkeypatch)
    attempts = 0
    sleeps = []

    def fake_post(url, headers=None, json=None, timeout=None):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return _DummyResponse(503, {"estimated_time": 120.0})
        return _DummyResponse(200, [[0.25, 0.75]])

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)
    monkeypatch.setattr("app.core.search_engine.time.sleep", sleeps.append)

    vectors = engine.get_embeddings(["office shoes"])

    assert vectors == [[0.25, 0.75]]
    assert attempts == 2
    assert len(sleeps) == 1
    assert 0 < sleeps[0] <= 2.0


def test_demo_search_returns_results_and_does_not_cache_failed_init(monkeypatch):
    monkeypatch.setattr(db_module, "create_tables", lambda: None)
    monkeypatch.setattr(db_module, "get_redis", lambda: None)
    monkeypatch.setenv("TEST_EMBEDDINGS", "true")
    monkeypatch.setenv("USE_HF_INFERENCE", "false")

    class FlakyDemoEngine(SemanticSearchEngine):
        def __init__(self):
            super().__init__(db_path="./unused-test-chroma")
            self.fail_next = True

        def index_store_products(self, store_id, products):
            if self.fail_next:
                self.fail_next = False
                raise RuntimeError("HF temporarily unavailable")
            return super().index_store_products(store_id, products)

    engine = FlakyDemoEngine()

    with TestClient(fastapi_app) as client:
        fastapi_app.state.search_engine = engine
        failed = client.post(
            "/api/v1/demo/search",
            json={"query": "black office shoes under 100", "limit": 3},
        )
        assert failed.status_code == 503
        assert not getattr(engine, "_velt_demo_ready", False)

        recovered = client.post(
            "/api/v1/demo/search",
            json={"query": "black office shoes under 100", "limit": 3},
        )
        assert recovered.status_code == 200
        body = recovered.json()
        assert body["applied_filters"]["price_max"] == 100.0
        assert len(body["products"]) >= 1
        assert all(product["price"] <= 100.0 for product in body["products"])


def test_gemini_embeddings_requests_384_dims_and_l2_normalizes(monkeypatch):
    monkeypatch.setenv("TEST_EMBEDDINGS", "false")
    monkeypatch.setenv("USE_HF_INFERENCE", "true")
    monkeypatch.setenv("HF_TOKEN", "hf_exhausted")
    monkeypatch.setenv("GEMINI_API_KEY", "gem_test_key")
    fake_chromadb = types.SimpleNamespace(
        PersistentClient=lambda path: _InMemoryChromaClient()
    )
    monkeypatch.setitem(sys.modules, "chromadb", fake_chromadb)
    engine = SemanticSearchEngine(db_path="./unused-test-chroma")

    assert engine.active_provider == "gemini"
    captured = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return _DummyResponse(200, {"embeddings": [{"values": [3.0, 4.0]}]})

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)
    vectors = engine.get_embeddings(["waterproof jacket"])

    assert captured["url"] == (
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents"
    )
    assert captured["headers"]["x-goog-api-key"] == "gem_test_key"
    assert captured["json"]["requests"][0]["outputDimensionality"] == 384
    assert len(vectors) == 1
    assert vectors[0] == pytest.approx([0.6, 0.8])


def test_gemini_embeddings_chunks_over_100_and_fails_fast_on_403(monkeypatch):
    monkeypatch.setenv("TEST_EMBEDDINGS", "false")
    monkeypatch.setenv("EMBEDDING_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "gem_test_key")
    fake_chromadb = types.SimpleNamespace(
        PersistentClient=lambda path: _InMemoryChromaClient()
    )
    monkeypatch.setitem(sys.modules, "chromadb", fake_chromadb)
    engine = SemanticSearchEngine(db_path="./unused-test-chroma")

    batches = []

    def fake_post(url, headers=None, json=None, timeout=None):
        reqs = json["requests"]
        batches.append(len(reqs))
        return _DummyResponse(200, {"embeddings": [{"values": [1.0, 0.0]} for _ in reqs]})

    monkeypatch.setattr("app.core.search_engine.requests.post", fake_post)
    vectors = engine.get_embeddings([f"product-{idx}" for idx in range(105)])
    assert batches == [100, 5]
    assert len(vectors) == 105

    sleeps = []
    monkeypatch.setattr(
        "app.core.search_engine.requests.post",
        lambda *args, **kwargs: _DummyResponse(403, {"error": "forbidden"}),
    )
    monkeypatch.setattr("app.core.search_engine.time.sleep", sleeps.append)
    with pytest.raises(requests.HTTPError):
        engine.get_embeddings(["blocked"])
    assert sleeps == []
