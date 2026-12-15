"""Split CORS policy for dashboard vs. public storefront widget endpoints."""

from __future__ import annotations

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

import app.core.database as database_module
from app.core.config import settings
from app.models.database import Store


def is_public_widget_cors_path(path: str) -> bool:
    api_prefix = settings.API_V1_STR.rstrip("/")
    return (
        path.startswith(f"{api_prefix}/widget/config/")
        or path == f"{api_prefix}/widget/search"
        or path == f"{api_prefix}/widget/autocomplete"
        or path == f"{api_prefix}/analytics/click"
    )


def _store_effective_origins(store: Store) -> list[str]:
    origins = [origin.rstrip("/") for origin in (store.widget_allowed_origins or []) if origin]
    if not origins and store.platform == "shopify" and store.platform_domain:
        origins.append(f"https://{store.platform_domain}")
    return origins


def is_storefront_origin_allowed_for_store(store: Store, origin: str | None) -> bool:
    if not origin:
        return True
    normalized = origin.rstrip("/")
    if "*" in settings.BACKEND_CORS_ORIGINS or normalized in settings.BACKEND_CORS_ORIGINS:
        return True
    allowed = _store_effective_origins(store)
    if allowed:
        return normalized in allowed
    return not settings.is_production


def _is_storefront_origin_allowed_any(origin: str) -> bool:
    normalized = origin.rstrip("/")
    if "*" in settings.BACKEND_CORS_ORIGINS or normalized in settings.BACKEND_CORS_ORIGINS:
        return True
    if not settings.is_production:
        return normalized.startswith(("http://", "https://"))

    db = database_module.SessionLocal()
    try:
        active_stores = db.query(Store).filter(Store.is_active == True).all()
        return any(
            normalized in _store_effective_origins(store)
            for store in active_stores
        )
    finally:
        db.close()


class SplitCORSMiddleware:
    """Apply strict dashboard CORS while allowing verified storefront widget origins."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        origin = headers.get("origin")
        if not origin:
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        method = scope.get("method", "GET")

        if is_public_widget_cors_path(path):
            await self._handle_storefront_cors(scope, receive, send, method, headers, origin)
        else:
            await self._handle_dashboard_cors(scope, receive, send, method, headers, origin)

    async def _handle_storefront_cors(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
        method: str,
        headers: Headers,
        origin: str,
    ) -> None:
        allowed = _is_storefront_origin_allowed_any(origin)

        if method == "OPTIONS" and "access-control-request-method" in headers:
            if not allowed:
                response = PlainTextResponse("Origin not allowed", status_code=403)
                await response(scope, receive, send)
                return

            response = PlainTextResponse(
                "",
                status_code=204,
                headers={
                    "Access-Control-Allow-Origin": origin.rstrip("/"),
                    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type, X-Widget-Token",
                    "Access-Control-Expose-Headers": "X-Query-Event-Token",
                    "Access-Control-Max-Age": "600",
                    "Vary": "Origin",
                },
            )
            await response(scope, receive, send)
            return

        async def send_with_storefront_cors(message: Message) -> None:
            if message["type"] == "http.response.start":
                status_code = message.get("status", 200)
                if allowed and status_code != 403:
                    response_headers = MutableHeaders(scope=message)
                    response_headers["Access-Control-Allow-Origin"] = origin.rstrip("/")
                    response_headers["Access-Control-Expose-Headers"] = "X-Query-Event-Token"
                    response_headers.add_vary_header("Origin")
            await send(message)

        await self.app(scope, receive, send_with_storefront_cors)

    async def _handle_dashboard_cors(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
        method: str,
        headers: Headers,
        origin: str,
    ) -> None:
        allowed_origins = settings.BACKEND_CORS_ORIGINS
        wildcard = "*" in allowed_origins
        origin_allowed = wildcard or origin.rstrip("/") in allowed_origins
        allow_origin_header = "*" if wildcard else origin.rstrip("/")

        if method == "OPTIONS" and "access-control-request-method" in headers:
            if not origin_allowed:
                response = PlainTextResponse("Disallowed CORS origin", status_code=400)
                await response(scope, receive, send)
                return

            req_headers = headers.get(
                "access-control-request-headers",
                "Authorization, Content-Type, X-API-Key",
            )
            cors_headers = {
                "Access-Control-Allow-Origin": allow_origin_header,
                "Access-Control-Allow-Methods": "DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT",
                "Access-Control-Allow-Headers": req_headers,
                "Access-Control-Max-Age": "600",
            }
            if not wildcard:
                cors_headers["Access-Control-Allow-Credentials"] = "true"
                cors_headers["Vary"] = "Origin"

            response = PlainTextResponse("OK", status_code=200, headers=cors_headers)
            await response(scope, receive, send)
            return

        async def send_with_dashboard_cors(message: Message) -> None:
            if message["type"] == "http.response.start" and origin_allowed:
                response_headers = MutableHeaders(scope=message)
                response_headers["Access-Control-Allow-Origin"] = allow_origin_header
                if not wildcard:
                    response_headers["Access-Control-Allow-Credentials"] = "true"
                    response_headers.add_vary_header("Origin")
            await send(message)

        await self.app(scope, receive, send_with_dashboard_cors)
