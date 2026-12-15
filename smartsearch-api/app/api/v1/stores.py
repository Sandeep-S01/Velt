"""
API routes for store management.
"""

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.core.search_engine import SemanticSearchEngine
from app.utils.csv_parser import parse_products_csv
from app.utils.security import (
    api_key_prefix,
    get_current_active_user,
    get_owned_store,
    hash_api_key,
    require_api_key_scope,
    verify_api_key,
)
from app.models.database import APIKey, Product
from app.models.schemas import (
    APIKeyCreate,
    APIKeyCreateResponse,
    APIKeyResponse,
    StoreCreate,
    StoreResponse,
    StoreUpdate,
)
from app.services.store_service import (
    get_stores, create_store, update_store, delete_store
)
from app.services.vector_sync import (
    enqueue_delete_store_index,
    enqueue_index_products,
)

router = APIRouter(prefix="/stores", tags=["stores"])


def get_search_engine(request: Request) -> SemanticSearchEngine:
    """Dependency to retrieve search engine singleton."""
    return request.app.state.search_engine

@router.post("/", response_model=StoreResponse)
def create_new_store(
    store: StoreCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Create a new store."""
    return create_store(db=db, store=store, owner_user_id=current_user.id)

@router.get("/", response_model=List[StoreResponse])
def read_stores(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Retrieve stores with pagination."""
    stores = get_stores(db, skip=skip, limit=limit, owner_user_id=current_user.id)
    return stores

@router.get("/{store_id}", response_model=StoreResponse)
def read_store(
    store_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Get a specific store by ID."""
    return get_owned_store(db, store_id, current_user.id)

@router.put("/{store_id}", response_model=StoreResponse)
def update_existing_store(
    store_id: str,
    store: StoreUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Update a store."""
    get_owned_store(db, store_id, current_user.id)
    db_store = update_store(db, store_id=store_id, store=store)
    if db_store is None:
        raise HTTPException(status_code=404, detail="Store not found")
    return db_store

@router.delete("/{store_id}")
def delete_existing_store(
    store_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user),
    search_engine: SemanticSearchEngine = Depends(get_search_engine),
):
    """Delete a store."""
    get_owned_store(db, store_id, current_user.id)
    enqueue_delete_store_index(store_id, search_engine=search_engine)
    success = delete_store(db, store_id=store_id)
    if not success:
        raise HTTPException(status_code=404, detail="Store not found")
    return {"message": "Store deleted successfully"}


@router.post("/{store_id}/sync", status_code=status.HTTP_202_ACCEPTED)
def sync_store_catalog(
    store_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user),
):
    """Queue a fresh catalog sync for an authorized Shopify store."""
    store = get_owned_store(db, store_id, current_user.id)
    if store.platform != "shopify" or not store.api_key_encrypted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This store is not connected to Shopify",
        )
    if store.index_status == "indexing":
        return {"status": "indexing", "message": "Catalog sync is already running"}

    store.index_status = "pending"
    store.index_progress_percent = 0
    db.commit()

    from app.tasks.sync import sync_shopify_products_task

    sync_shopify_products_task.delay(store.id)
    return {"status": "queued", "message": "Catalog sync queued"}

MAX_DIRECT_CSV_BYTES = 10 * 1024 * 1024


@router.post("/{store_id}/products/upload")
async def upload_products_csv(
    store_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    api_key_info: tuple = Depends(verify_api_key),
    search_engine: SemanticSearchEngine = Depends(get_search_engine)
):
    """
    Upload products via CSV file.
    Requires valid API key for the store.
    """
    api_key, store = api_key_info
    require_api_key_scope(api_key, "ingest")

    # Verify that the store_id matches the API key's store
    if str(store.id) != store_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="API key does not match store"
        )

    # Validate file type
    filename = (file.filename or "").lower()
    if not filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV files are allowed"
        )

    chunks = []
    total_bytes = 0
    while chunk := await file.read(1024 * 1024):
        total_bytes += len(chunk)
        if total_bytes > MAX_DIRECT_CSV_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Upload exceeds 10 MB limit",
            )
        chunks.append(chunk)
    contents = b"".join(chunks)

    try:
        parsed_products = parse_products_csv(contents)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    ext_ids = [str(item["id"]) for item in parsed_products]
    existing_products = (
        {
            product.external_id: product
            for product in db.query(Product)
            .filter(Product.store_id == store_id, Product.external_id.in_(ext_ids))
            .all()
        }
        if ext_ids
        else {}
    )

    products_created = 0
    products_failed = 0
    errors = []
    products_to_index = []

    for row_num, item in enumerate(parsed_products, start=2):
        try:
            ext_id = str(item["id"])
            product = existing_products.get(ext_id)
            if product is None:
                product = Product(external_id=ext_id, store_id=store_id)
                db.add(product)
                existing_products[ext_id] = product

            product.title = item["title"]
            product.description = item.get("description")
            product.price = item.get("price")
            product.category = item.get("category")
            product.brand = item.get("brand")
            product.image_url = item.get("image_url")
            product.product_url = item.get("product_url")
            product.inventory_count = item.get("inventory_count", 0)
            product.is_active = item.get("is_active", True)
            product.product_metadata = item.get("product_metadata")

            products_created += 1
            products_to_index.append(
                {
                    "id": ext_id,
                    "store_id": store_id,
                    "title": product.title,
                    "description": product.description,
                    "price": product.price,
                    "category": product.category,
                    "brand": product.brand,
                    "image_url": product.image_url,
                    "product_url": product.product_url,
                    "inventory_count": product.inventory_count,
                    "is_active": product.is_active,
                }
            )
        except Exception as e:
            errors.append(f"Row {row_num}: {str(e)}")
            products_failed += 1

    db.commit()

    # Batch index the uploaded products in ChromaDB
    if products_to_index:
        try:
            enqueue_index_products(
                store_id=store_id,
                products=products_to_index,
                search_engine=search_engine,
            )
        except Exception as e:
            errors.append(f"Vector Database Indexing Error: {str(e)}")

    return {
        "store_id": store_id,
        "filename": file.filename,
        "products_processed": products_created + products_failed,
        "products_created": products_created,
        "products_failed": products_failed,
        "errors": errors[:10]  # Limit errors returned
    }

import secrets

@router.post("/{store_id}/keys", response_model=APIKeyCreateResponse)
def create_store_api_key(
    store_id: str,
    key_in: APIKeyCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Generate a new API key for the store."""
    get_owned_store(db, store_id, current_user.id)
        
    new_key = f"ss_live_{secrets.token_hex(20)}"
    key_prefix = api_key_prefix(new_key)
    
    db_api_key = APIKey(
        key=None,
        key_hash=hash_api_key(new_key),
        key_prefix=key_prefix,
        store_id=store_id,
        name=key_in.name,
        scopes=",".join(sorted(set(key_in.scopes))),
        is_active=key_in.is_active,
        expires_at=key_in.expires_at
    )
    db.add(db_api_key)
    db.commit()
    db.refresh(db_api_key)
    return {
        "id": db_api_key.id,
        "key": new_key,
        "key_prefix": key_prefix,
        "store_id": db_api_key.store_id,
        "name": db_api_key.name,
        "scopes": db_api_key.scopes,
        "is_active": db_api_key.is_active,
        "expires_at": db_api_key.expires_at,
        "last_used_at": db_api_key.last_used_at,
        "revoked_at": db_api_key.revoked_at,
        "created_at": db_api_key.created_at,
    }

@router.get("/{store_id}/keys", response_model=List[APIKeyResponse])
def get_store_api_keys(
    store_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Retrieve active API keys for the store."""
    get_owned_store(db, store_id, current_user.id)
        
    return db.query(APIKey).filter(APIKey.store_id == store_id).all()

@router.delete("/{store_id}/keys/{key_id}")
def revoke_store_api_key(
    store_id: str,
    key_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user)
):
    """Revoke/Delete an API key."""
    get_owned_store(db, store_id, current_user.id)
    db_key = db.query(APIKey).filter(APIKey.id == key_id, APIKey.store_id == store_id).first()
    if not db_key:
        raise HTTPException(status_code=404, detail="API key not found")
        
    from datetime import UTC, datetime

    db_key.is_active = False
    db_key.revoked_at = datetime.now(UTC)
    db.commit()
    return {"message": "API key revoked successfully"}


@router.post("/{store_id}/widget-token/rotate", response_model=StoreResponse)
def rotate_store_widget_token(
    store_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_active_user),
):
    """Rotate the public widget credential and invalidate existing embeds."""
    store = get_owned_store(db, store_id, current_user.id)
    store.widget_token = f"ss_widget_{secrets.token_urlsafe(24)}"
    db.commit()
    db.refresh(store)
    return store
