from app.core.config import settings
from app.core.search_engine import SemanticSearchEngine


def test_index_store_products_chunks_large_batches(monkeypatch):
    monkeypatch.setenv("TEST_EMBEDDINGS", "true")
    monkeypatch.setenv("USE_HF_INFERENCE", "false")
    engine = SemanticSearchEngine(db_path="./unused-chunk-chroma")

    batch_sizes = []
    original_get_embeddings = engine.get_embeddings

    def tracked_get_embeddings(texts):
        batch_sizes.append(len(texts))
        return original_get_embeddings(texts)

    monkeypatch.setattr(engine, "get_embeddings", tracked_get_embeddings)

    products = [
        {
            "id": f"sku-{idx}",
            "title": f"Product {idx}",
            "description": f"Description for item {idx}",
            "price": 10.0 + idx,
        }
        for idx in range(250)
    ]

    engine.index_store_products("store-chunked", products)

    assert batch_sizes == [100, 100, 50]
    assert engine._get_store_collection("store-chunked").count() == 250


def test_vector_sync_routes_mutations_to_worker_when_enabled(monkeypatch):
    from app.services import vector_sync
    from app.tasks import sync as sync_tasks

    monkeypatch.setattr(settings, "USE_WORKER_VECTOR_WRITES", True)
    dispatched = []

    monkeypatch.setattr(
        sync_tasks.index_store_products_task,
        "delay",
        lambda store_id, products: dispatched.append(("index", store_id, len(products))),
    )
    monkeypatch.setattr(
        sync_tasks.delete_store_products_task,
        "delay",
        lambda store_id, ids: dispatched.append(("delete_products", store_id, list(ids))),
    )
    monkeypatch.setattr(
        sync_tasks.delete_store_index_task,
        "delay",
        lambda store_id: dispatched.append(("delete_index", store_id)),
    )

    class ForbiddenEngine:
        def index_store_products(self, *args, **kwargs):
            raise AssertionError("API process must not write directly when worker writer is enabled")

        def delete_store_products(self, *args, **kwargs):
            raise AssertionError("API process must not delete directly when worker writer is enabled")

        def delete_store_index(self, *args, **kwargs):
            raise AssertionError("API process must not drop index directly when worker writer is enabled")

    forbidden = ForbiddenEngine()
    vector_sync.enqueue_index_products("store-1", [{"id": "p1", "title": "Hat"}], forbidden)
    vector_sync.enqueue_delete_products("store-1", ["p1"], forbidden)
    vector_sync.enqueue_delete_store_index("store-1", forbidden)

    assert dispatched == [
        ("index", "store-1", 1),
        ("delete_products", "store-1", ["p1"]),
        ("delete_index", "store-1"),
    ]


def test_worker_vector_tasks_mutate_search_engine(monkeypatch):
    from app.tasks import sync as sync_tasks

    monkeypatch.setenv("TEST_EMBEDDINGS", "true")
    monkeypatch.setenv("USE_HF_INFERENCE", "false")
    engine = SemanticSearchEngine(db_path="./unused-worker-task-chroma")
    monkeypatch.setattr(sync_tasks, "get_search_engine", lambda: engine)

    sync_tasks.index_store_products_task(
        "store-worker",
        [
            {"id": "p1", "title": "Wool Scarf", "description": "Warm wool scarf", "price": 35.0},
            {"id": "p2", "title": "Leather Gloves", "description": "Lined winter gloves", "price": 55.0},
        ],
    )
    assert engine._get_store_collection("store-worker").count() == 2

    sync_tasks.delete_store_products_task("store-worker", ["p1"])
    assert engine._get_store_collection("store-worker").count() == 1

    sync_tasks.delete_store_index_task("store-worker")
    assert engine._get_store_collection("store-worker").count() == 0
