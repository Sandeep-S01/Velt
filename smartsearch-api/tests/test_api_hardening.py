import base64
import hashlib
import hmac
import io

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

import app.core.database as db_module
from app.core.config import settings
from app.core.database import Base, get_db
from app.core.search_engine import SemanticSearchEngine
from app.integrations import shopify as shopify_integration
from app.main import app as fastapi_app
from app.models.database import APIKey, Product, Store, User, WebhookEvent
from app.utils.security import api_key_prefix, get_password_hash, hash_api_key
from tests.conftest import TestingSessionLocal, engine


def _setup_app(monkeypatch):
    monkeypatch.setattr(db_module, "create_tables", lambda: None)
    monkeypatch.setattr(db_module, "get_redis", lambda: None)
    monkeypatch.setattr("app.main.create_tables", lambda: None)
    monkeypatch.setattr("app.main.get_redis", lambda: None)
    monkeypatch.setenv("TEST_EMBEDDINGS", "true")
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    user = User(
        email="hardening@example.com",
        password_hash=get_password_hash("securepassword123"),
        full_name="Hardening Owner",
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    store = Store(
        name="Hardened Store",
        platform="shopify",
        platform_domain="hardened-shop.myshopify.com",
        owner_user_id=user.id,
        is_active=True,
        widget_token="widget-hardening-token",
    )
    db.add(store)
    db.commit()
    db.refresh(store)

    raw_key = "ss_live_hardening_test_key_123456"
    db.add(
        APIKey(
            key_hash=hash_api_key(raw_key),
            key_prefix=api_key_prefix(raw_key),
            store_id=store.id,
            name="Hashed Key",
            scopes="search,ingest",
            is_active=True,
        )
    )
    db.add(
        APIKey(
            key="ss_live_legacy_plaintext_key",
            key_hash=None,
            key_prefix="ss_live_",
            store_id=store.id,
            name="Legacy Key",
            scopes="search,ingest",
            is_active=True,
        )
    )
    db.add(
        Product(
            store_id=store.id,
            external_id="shirt-1",
            title="Cotton Crew Shirt",
            description="Soft cotton shirt",
            price=25.0,
            is_active=True,
        )
    )
    db.add(
        Product(
            store_id=store.id,
            external_id="promo-1",
            title="50% Off Wool Socks",
            description="Discounted socks",
            price=12.0,
            is_active=True,
        )
    )
    db.add(
        WebhookEvent(
            store_id=store.id,
            event_type="products/update",
            source="shopify",
            external_id="dup-webhook-id-1",
            payload={"id": 1},
            status="completed",
        )
    )
    db.commit()
    store_id = store.id
    widget_token = store.widget_token
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    fastapi_app.dependency_overrides[get_db] = override_get_db
    fastapi_app.state.search_engine = SemanticSearchEngine(db_path="./unused-hardening-chroma")
    return store_id, raw_key, widget_token


def _cleanup():
    fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_store_csv_upload_enforces_size_limit_and_validates_rows(monkeypatch):
    store_id, raw_key, _ = _setup_app(monkeypatch)
    try:
        with TestClient(fastapi_app) as client:
            oversized = b"id,title\n1," + (b"x" * (10 * 1024 * 1024 + 128)) + b"\n"
            resp_large = client.post(
                f"/api/v1/stores/{store_id}/products/upload",
                headers={"X-API-Key": raw_key},
                files={"file": ("catalog.csv", io.BytesIO(oversized), "text/csv")},
            )
            assert resp_large.status_code == 413

            negative_price_csv = b"id,title,price\np9,Negative Item,-5.00\n"
            resp_neg = client.post(
                f"/api/v1/stores/{store_id}/products/upload",
                headers={"X-API-Key": raw_key},
                files={"file": ("neg.csv", io.BytesIO(negative_price_csv), "text/csv")},
            )
            assert resp_neg.status_code == 400
    finally:
        _cleanup()


def test_api_key_query_param_and_plaintext_fallback_are_rejected(monkeypatch):
    _, raw_key, _ = _setup_app(monkeypatch)
    try:
        with TestClient(fastapi_app) as client:
            query_resp = client.post(
                f"/api/v1/search?api_key={raw_key}",
                json={"query": "cotton shirt"},
            )
            assert query_resp.status_code == 401

            plaintext_resp = client.post(
                "/api/v1/search",
                headers={"X-API-Key": "ss_live_legacy_plaintext_key"},
                json={"query": "cotton shirt"},
            )
            assert plaintext_resp.status_code == 401
    finally:
        _cleanup()


def test_shopify_encryption_uses_settings_key_without_os_environ(monkeypatch):
    explicit_key = Fernet.generate_key().decode()
    monkeypatch.delenv("SHOPIFY_ENCRYPTION_KEY", raising=False)
    monkeypatch.setattr(settings, "SHOPIFY_ENCRYPTION_KEY", explicit_key)

    encrypted = shopify_integration.encrypt_token("shpat_secret_123")
    assert Fernet(explicit_key.encode()).decrypt(encrypted.encode()).decode() == "shpat_secret_123"
    assert shopify_integration.decrypt_token(encrypted) == "shpat_secret_123"


def test_shopify_webhook_verifies_hmac_before_db_lookup_and_guards_content_length(monkeypatch):
    _setup_app(monkeypatch)
    try:
        with TestClient(fastapi_app) as client:
            # Invalid HMAC on unknown shop must return 401, not 404
            unknown_resp = client.post(
                "/api/v1/webhooks/shopify",
                content=b'{"id":1}',
                headers={
                    "X-Shopify-Shop-Domain": "not-registered-anywhere.myshopify.com",
                    "X-Shopify-Topic": "products/update",
                    "X-Shopify-Hmac-Sha256": "invalid-signature",
                    "X-Shopify-Webhook-Id": "wh-probe-1",
                },
            )
            assert unknown_resp.status_code == 401

            # Invalid HMAC on already-seen webhook ID must return 401, not 200 duplicate
            dup_probe = client.post(
                "/api/v1/webhooks/shopify",
                content=b'{"id":1}',
                headers={
                    "X-Shopify-Shop-Domain": "hardened-shop.myshopify.com",
                    "X-Shopify-Topic": "products/update",
                    "X-Shopify-Hmac-Sha256": "invalid-signature",
                    "X-Shopify-Webhook-Id": "dup-webhook-id-1",
                },
            )
            assert dup_probe.status_code == 401

            # Non-numeric Content-Length must return 400, not 500
            bad_len = client.post(
                "/api/v1/webhooks/shopify",
                content=b'{"id":1}',
                headers={
                    "Content-Length": "not-an-integer",
                    "X-Shopify-Shop-Domain": "hardened-shop.myshopify.com",
                    "X-Shopify-Topic": "products/update",
                    "X-Shopify-Hmac-Sha256": base64.b64encode(
                        hmac.new(
                            settings.SHOPIFY_CLIENT_SECRET.encode(), b'{"id":1}', hashlib.sha256
                        ).digest()
                    ).decode(),
                    "X-Shopify-Webhook-Id": "wh-bad-len-1",
                },
            )
            assert bad_len.status_code == 400
    finally:
        _cleanup()


def test_search_sanitizes_internal_errors(monkeypatch):
    _, raw_key, _ = _setup_app(monkeypatch)

    def boom(*args, **kwargs):
        raise RuntimeError("postgresql://secret:password@internal-db:5432 failed")

    try:
        with TestClient(fastapi_app) as client:
            monkeypatch.setattr(fastapi_app.state.search_engine, "search_store", boom)
            resp = client.post(
                "/api/v1/search",
                headers={"X-API-Key": raw_key},
                json={"query": "cotton shirt"},
            )
            assert resp.status_code == 500
            assert "internal-db" not in resp.text
            assert "password" not in resp.text
            assert resp.json()["detail"] == "Semantic search failed"
    finally:
        _cleanup()


def test_widget_autocomplete_escapes_ilike_wildcards(monkeypatch):
    store_id, _, widget_token = _setup_app(monkeypatch)
    try:
        with TestClient(fastapi_app) as client:
            percent_only = client.get(
                "/api/v1/widget/autocomplete",
                params={"store_id": store_id, "query": "%"},
                headers={"X-Widget-Token": widget_token},
            )
            assert percent_only.status_code == 200
            assert percent_only.json()["suggestions"] == ["50% Off Wool Socks"]
    finally:
        _cleanup()


def test_pagination_bounds_reject_excessive_limits(monkeypatch):
    store_id, _, _ = _setup_app(monkeypatch)
    try:
        with TestClient(fastapi_app) as client:
            login = client.post(
                "/api/v1/auth/token",
                data={"username": "hardening@example.com", "password": "securepassword123"},
            )
            headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
            assert client.get("/api/v1/stores/?limit=10000", headers=headers).status_code == 422
            assert client.get("/api/v1/products/?limit=10000", headers=headers).status_code == 422
            assert (
                client.get(f"/api/v1/products/store/{store_id}?limit=10000", headers=headers).status_code
                == 422
            )
    finally:
        _cleanup()
