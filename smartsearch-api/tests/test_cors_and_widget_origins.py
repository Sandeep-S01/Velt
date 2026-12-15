import app.core.database as db_module
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.search_engine import SemanticSearchEngine
from app.main import app as fastapi_app
from app.models.database import Product, SearchQueryLog, Store, User
from app.utils.security import get_password_hash
from tests.conftest import TestingSessionLocal, engine


class _FakeRedis:
    def __init__(self):
        self.values = {}

    def ping(self):
        return True

    def set(self, key, value, ex=None, nx=False):
        if nx and key in self.values:
            return False
        self.values[key] = int(value)
        return True

    def incr(self, key):
        self.values[key] += 1
        return self.values[key]

    def get(self, key):
        return self.values.get(key)


def _setup_store(monkeypatch, *, allowed_origins=None, platform="custom", platform_domain=None):
    fake_redis = _FakeRedis()
    monkeypatch.setattr(db_module, "create_tables", lambda: None)
    monkeypatch.setattr(db_module, "get_redis", lambda: fake_redis)
    monkeypatch.setattr("app.main.create_tables", lambda: None)
    monkeypatch.setattr("app.main.get_redis", lambda: fake_redis)
    monkeypatch.setattr("app.core.middleware.get_redis", lambda: fake_redis)
    monkeypatch.setenv("TEST_EMBEDDINGS", "true")
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    user = User(
        email="cors-owner@example.com",
        password_hash=get_password_hash("securepassword123"),
        full_name="CORS Owner",
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    store = Store(
        name="Storefront CORS Shop",
        platform=platform,
        platform_domain=platform_domain,
        owner_user_id=user.id,
        is_active=True,
        widget_token="widget-cors-token-123",
        widget_allowed_origins=allowed_origins,
    )
    db.add(store)
    db.commit()
    db.refresh(store)

    product = Product(
        store_id=store.id,
        external_id="sku-1",
        title="Canvas Tote Bag",
        description="Durable canvas tote for everyday carry",
        price=29.0,
        is_active=True,
    )
    db.add(product)
    log = SearchQueryLog(
        store_id=store.id,
        query="tote bag",
        results_count=1,
        result_product_ids=["sku-1"],
        duration_ms=12.0,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    store_id = store.id
    widget_token = store.widget_token
    event_token = log.event_token
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    fastapi_app.dependency_overrides[get_db] = override_get_db
    se = SemanticSearchEngine(db_path="./unused-cors-chroma")
    se.index_store_products(
        store_id,
        [{"id": "sku-1", "title": "Canvas Tote Bag", "description": "Durable canvas tote", "price": 29.0}],
    )
    fastapi_app.state.search_engine = se
    return store_id, widget_token, event_token


def _cleanup():
    fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_production_allows_storefront_widget_cors_while_blocking_dashboard_routes(monkeypatch):
    store_id, widget_token, event_token = _setup_store(
        monkeypatch, allowed_origins=["https://shop.myshopify.com"]
    )
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "BACKEND_CORS_ORIGINS", ["https://dashboard.example.com"])
    monkeypatch.setattr(settings, "ALLOWED_HOSTS", ["testserver", "api.example.com"])

    try:
        with TestClient(fastapi_app) as client:
            # 1. Storefront preflight to widget search must succeed with exact origin & no credentials
            preflight = client.options(
                "/api/v1/widget/search",
                headers={
                    "Origin": "https://shop.myshopify.com",
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type,x-widget-token",
                },
            )
            assert preflight.status_code in {200, 204}
            assert preflight.headers.get("access-control-allow-origin") == "https://shop.myshopify.com"
            assert preflight.headers.get("access-control-allow-credentials") is None

            # 2. Storefront actual POST to widget search & analytics/click must include CORS headers
            search_resp = client.post(
                "/api/v1/widget/search",
                headers={
                    "Origin": "https://shop.myshopify.com",
                    "X-Widget-Token": widget_token,
                },
                json={"store_id": store_id, "query": "canvas tote", "limit": 3},
            )
            assert search_resp.status_code == 200
            assert search_resp.headers.get("access-control-allow-origin") == "https://shop.myshopify.com"

            click_resp = client.post(
                "/api/v1/analytics/click",
                headers={"Origin": "https://shop.myshopify.com"},
                json={"query_event_token": event_token, "clicked_product_id": "sku-1"},
            )
            assert click_resp.status_code == 200
            assert click_resp.headers.get("access-control-allow-origin") == "https://shop.myshopify.com"

            # 3. Storefront origin must NOT be allowed on dashboard/authenticated routes
            dash_preflight = client.options(
                "/api/v1/stores/",
                headers={
                    "Origin": "https://shop.myshopify.com",
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert dash_preflight.headers.get("access-control-allow-origin") is None

            # 4. Unlisted storefront origin must be blocked in production
            evil_resp = client.post(
                "/api/v1/widget/search",
                headers={
                    "Origin": "https://evil.example",
                    "X-Widget-Token": widget_token,
                },
                json={"store_id": store_id, "query": "canvas tote", "limit": 3},
            )
            assert evil_resp.status_code == 403
            assert evil_resp.headers.get("access-control-allow-origin") is None
    finally:
        _cleanup()


def test_empty_widget_allowed_origins_rejects_unknown_origin_in_production(monkeypatch):
    store_id, widget_token, _ = _setup_store(monkeypatch, allowed_origins=None)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "BACKEND_CORS_ORIGINS", ["https://dashboard.example.com"])
    monkeypatch.setattr(settings, "ALLOWED_HOSTS", ["testserver", "api.example.com"])

    try:
        with TestClient(fastapi_app) as client:
            resp = client.get(
                f"/api/v1/widget/config/{store_id}",
                headers={
                    "Origin": "https://unlisted.example",
                    "X-Widget-Token": widget_token,
                },
            )
            assert resp.status_code == 403
    finally:
        _cleanup()


def test_rate_limit_429_preserves_cors_headers_and_dev_wildcard_omits_credentials(monkeypatch):
    store_id, widget_token, _ = _setup_store(
        monkeypatch, allowed_origins=["https://shop.myshopify.com"]
    )
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "BACKEND_CORS_ORIGINS", ["*"])
    monkeypatch.setattr("app.core.middleware.RateLimitMiddleware._is_rate_limited", lambda self, cid: True)

    try:
        with TestClient(fastapi_app) as client:
            limited = client.post(
                "/api/v1/widget/search",
                headers={
                    "Origin": "https://shop.myshopify.com",
                    "X-Widget-Token": widget_token,
                },
                json={"store_id": store_id, "query": "canvas tote", "limit": 3},
            )
            assert limited.status_code == 429
            assert limited.headers.get("access-control-allow-origin") == "https://shop.myshopify.com"

            # Dev wildcard CORS must not emit Access-Control-Allow-Credentials: true
            dash = client.get(
                "/api/v1/health",
                headers={"Origin": "https://random-dev.example"},
            )
            assert dash.headers.get("access-control-allow-origin") == "*"
            assert dash.headers.get("access-control-allow-credentials") is None
    finally:
        _cleanup()
