"""Single-writer dispatcher for ChromaDB vector index mutations."""

from __future__ import annotations

from threading import Lock
from typing import Any

from app.core.config import settings
from app.core.search_engine import SemanticSearchEngine

_inline_write_lock = Lock()


def enqueue_index_products(
    store_id: str,
    products: list[dict[str, Any]],
    search_engine: SemanticSearchEngine | None = None,
) -> None:
    if not products:
        return
    if settings.USE_WORKER_VECTOR_WRITES:
        from app.tasks.sync import index_store_products_task

        index_store_products_task.delay(store_id, products)
        return
    if search_engine is None:
        raise RuntimeError("search_engine is required for inline vector writes")
    with _inline_write_lock:
        search_engine.index_store_products(store_id=store_id, products=products)


def enqueue_delete_products(
    store_id: str,
    ids: list[str],
    search_engine: SemanticSearchEngine | None = None,
) -> None:
    if not ids:
        return
    if settings.USE_WORKER_VECTOR_WRITES:
        from app.tasks.sync import delete_store_products_task

        delete_store_products_task.delay(store_id, ids)
        return
    if search_engine is None:
        raise RuntimeError("search_engine is required for inline vector deletes")
    with _inline_write_lock:
        search_engine.delete_store_products(store_id=store_id, ids=ids)


def enqueue_delete_store_index(
    store_id: str,
    search_engine: SemanticSearchEngine | None = None,
) -> None:
    if settings.USE_WORKER_VECTOR_WRITES:
        from app.tasks.sync import delete_store_index_task

        delete_store_index_task.delay(store_id)
        return
    if search_engine is None:
        raise RuntimeError("search_engine is required for inline store index deletion")
    with _inline_write_lock:
        search_engine.delete_store_index(store_id)
