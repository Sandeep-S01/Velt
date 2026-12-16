from typing import List, Dict, Any, Optional
import logging
import os
import requests
import time
import hashlib
import math
import re

logger = logging.getLogger(__name__)


class _InMemoryCollection:
    def __init__(self):
        self.items: dict[str, dict[str, Any]] = {}

    def add(self, embeddings, documents, metadatas, ids):
        self.upsert(embeddings=embeddings, documents=documents, metadatas=metadatas, ids=ids)

    def upsert(self, embeddings, documents, metadatas, ids):
        for item_id, embedding, document, metadata in zip(ids, embeddings, documents, metadatas):
            self.items[str(item_id)] = {
                "embedding": embedding,
                "document": document,
                "metadata": metadata,
            }

    def delete(self, ids):
        for item_id in ids:
            self.items.pop(str(item_id), None)

    def count(self):
        return len(self.items)

    def get(self, ids, include=None):
        selected = [(str(item_id), self.items[str(item_id)]) for item_id in ids if str(item_id) in self.items]
        return {
            "ids": [item_id for item_id, _ in selected],
            "documents": [item["document"] for _, item in selected],
            "metadatas": [item["metadata"] for _, item in selected],
        }

    def query(self, query_embeddings, n_results, where=None, include=None):
        query_embedding = query_embeddings[0]
        scored = []
        for item_id, item in self.items.items():
            metadata = item["metadata"]
            if where and not self._matches_where(metadata, where):
                continue
            score = self._cosine_similarity(query_embedding, item["embedding"])
            scored.append((item_id, item, score))

        scored.sort(key=lambda row: (-row[2], row[0]))
        selected = scored[:n_results]
        return {
            "ids": [[item_id for item_id, _, _ in selected]],
            "documents": [[item["document"] for _, item, _ in selected]],
            "metadatas": [[item["metadata"] for _, item, _ in selected]],
            "distances": [[1 - score for _, _, score in selected]],
        }

    def _matches_where(self, metadata, where):
        if "$and" in where:
            return all(self._matches_where(metadata, condition) for condition in where["$and"])
        return all(metadata.get(key) == value for key, value in where.items())

    def _cosine_similarity(self, left, right):
        numerator = sum(a * b for a, b in zip(left, right))
        left_norm = math.sqrt(sum(a * a for a in left))
        right_norm = math.sqrt(sum(b * b for b in right))
        if left_norm == 0 or right_norm == 0:
            return 0.0
        return numerator / (left_norm * right_norm)


class _InMemoryChromaClient:
    def __init__(self):
        self.collections: dict[str, _InMemoryCollection] = {}

    def get_or_create_collection(self, name, metadata=None):
        if name not in self.collections:
            self.collections[name] = _InMemoryCollection()
        return self.collections[name]

    def delete_collection(self, name):
        self.collections.pop(name, None)

    def heartbeat(self):
        return 1

class SemanticSearchEngine:
    def __init__(self,
                 model_name: str = 'all-MiniLM-L6-v2',
                 db_path: str = './chroma_db',
                 collection_name: str = 'products'):
        """
        Initialize the semantic search engine.

        Args:
            model_name: The sentence-transformers model to use for embeddings.
            db_path: Path to persist ChromaDB.
            collection_name: Name of the ChromaDB collection.
        """
        self.model_name = model_name
        self.embedding_provider = os.getenv("EMBEDDING_PROVIDER", "auto").strip().lower() or "auto"
        self.use_hf_inference = os.getenv("USE_HF_INFERENCE", "false").lower() == "true"
        self.use_test_embeddings = os.getenv("TEST_EMBEDDINGS", "false").lower() == "true"
        gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_api_key = gemini_key or None
        hf_token = os.getenv("HF_TOKEN", "").strip()
        self.hf_token = hf_token or None
        self.model = None

        if self.use_test_embeddings:
            self.active_provider = "test"
            self.hf_token = None
        elif self.embedding_provider == "gemini" or (
            self.embedding_provider == "auto" and self.gemini_api_key is not None
        ):
            self.active_provider = "gemini"
        elif self.embedding_provider == "huggingface" or (
            self.embedding_provider == "auto" and self.use_hf_inference
        ):
            self.active_provider = "huggingface"
        else:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer(model_name)
            self.active_provider = "local"
            
        self.db_path = db_path
        self.collection_name = collection_name

        # Initialize ChromaDB client with persistent storage
        if self.use_test_embeddings:
            self.client = _InMemoryChromaClient()
        else:
            import chromadb
            self.client = chromadb.PersistentClient(path=self.db_path)

        # Get or create collection
        self.collection = self.client.get_or_create_collection(name=self.collection_name)

    def _get_huggingface_embeddings(self, texts: List[str]) -> List[List[float]]:
        model_id = (
            self.model_name
            if "/" in self.model_name
            else f"sentence-transformers/{self.model_name}"
        )
        api_url = (
            os.getenv("HF_INFERENCE_API_URL")
            or f"https://router.huggingface.co/hf-inference/models/{model_id}/pipeline/feature-extraction"
        ).strip()

        headers = {}
        if self.hf_token:
            headers["Authorization"] = f"Bearer {self.hf_token}"

        payload = {"inputs": texts}
        permanent_client_errors = {400, 401, 402, 403, 404, 410, 422}
        max_retries = 3

        for attempt in range(max_retries):
            try:
                response = requests.post(api_url, headers=headers, json=payload, timeout=10)
                if response.status_code == 200:
                    result = response.json()
                    if isinstance(result, list):
                        if len(result) > 0 and not isinstance(result[0], list):
                            return [result]
                        return result
                    raise ValueError(f"Unexpected response format from Hugging Face API: {result}")

                if response.status_code in permanent_client_errors:
                    response.raise_for_status()

                is_last_attempt = attempt == max_retries - 1
                if response.status_code == 503 and not is_last_attempt:
                    try:
                        err_data = response.json()
                    except ValueError:
                        err_data = {}
                    raw_wait = err_data.get("estimated_time", 1.0) if isinstance(err_data, dict) else 1.0
                    try:
                        wait_time = max(0.25, min(float(raw_wait), 2.0))
                    except (TypeError, ValueError):
                        wait_time = 1.0
                    logger.warning(
                        "Hugging Face model loading; retrying in %.2fs (attempt %d/%d)",
                        wait_time,
                        attempt + 1,
                        max_retries,
                    )
                    time.sleep(wait_time)
                    continue

                response.raise_for_status()
            except requests.HTTPError as exc:
                status_code = exc.response.status_code if exc.response is not None else None
                if status_code in permanent_client_errors or attempt == max_retries - 1:
                    raise
                wait_time = float(attempt + 1)
                logger.warning(
                    "Hugging Face API HTTP error (attempt %d/%d): %s; retrying in %.1fs",
                    attempt + 1,
                    max_retries,
                    exc,
                    wait_time,
                )
                time.sleep(wait_time)
            except requests.RequestException as exc:
                if attempt == max_retries - 1:
                    raise
                wait_time = float(attempt + 1)
                logger.warning(
                    "Hugging Face API request error (attempt %d/%d): %s; retrying in %.1fs",
                    attempt + 1,
                    max_retries,
                    exc,
                    wait_time,
                )
                time.sleep(wait_time)

        raise RuntimeError("Failed to generate embeddings from Hugging Face Inference API after retries.")

    @staticmethod
    def _l2_normalize(vector: List[float]) -> List[float]:
        norm = math.sqrt(sum(val * val for val in vector))
        if norm == 0:
            return vector
        return [float(val) / norm for val in vector]

    def _get_gemini_embeddings(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        if not self.gemini_api_key:
            raise RuntimeError("GEMINI_API_KEY is required when using Gemini embeddings")

        raw_model = (os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001") or "gemini-embedding-001").strip()
        model_id = raw_model[len("models/"):] if raw_model.startswith("models/") else raw_model
        api_url = (
            os.getenv("GEMINI_EMBEDDING_URL")
            or f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:batchEmbedContents"
        ).strip()
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.gemini_api_key,
        }
        permanent_client_errors = {400, 401, 402, 403, 404, 422}
        max_retries = 3
        all_vectors: List[List[float]] = []

        for start in range(0, len(texts), 100):
            chunk = texts[start:start + 100]
            payload = {
                "requests": [
                    {
                        "model": f"models/{model_id}",
                        "content": {"parts": [{"text": text}]},
                        "outputDimensionality": 384,
                    }
                    for text in chunk
                ]
            }
            chunk_vectors: Optional[List[List[float]]] = None
            for attempt in range(max_retries):
                try:
                    response = requests.post(api_url, headers=headers, json=payload, timeout=15)
                    if response.status_code == 200:
                        data = response.json()
                        embeddings = data.get("embeddings") if isinstance(data, dict) else None
                        if not isinstance(embeddings, list) or len(embeddings) != len(chunk):
                            raise ValueError(f"Unexpected Gemini embedding response: {data}")
                        chunk_vectors = [
                            self._l2_normalize([float(x) for x in item["values"]])
                            for item in embeddings
                        ]
                        break

                    if response.status_code in permanent_client_errors:
                        response.raise_for_status()

                    if attempt == max_retries - 1:
                        response.raise_for_status()

                    wait_time = float(attempt + 1)
                    logger.warning(
                        "Gemini embedding API HTTP %s (attempt %d/%d); retrying in %.1fs",
                        response.status_code,
                        attempt + 1,
                        max_retries,
                        wait_time,
                    )
                    time.sleep(wait_time)
                except requests.HTTPError as exc:
                    status_code = exc.response.status_code if exc.response is not None else None
                    if status_code in permanent_client_errors or attempt == max_retries - 1:
                        raise
                    time.sleep(float(attempt + 1))
                except requests.RequestException as exc:
                    if attempt == max_retries - 1:
                        raise
                    logger.warning(
                        "Gemini embedding API request error (attempt %d/%d): %s; retrying",
                        attempt + 1,
                        max_retries,
                        exc,
                    )
                    time.sleep(float(attempt + 1))

            if chunk_vectors is None:
                raise RuntimeError("Failed to generate embeddings from Gemini API after retries.")
            all_vectors.extend(chunk_vectors)

        return all_vectors

    def get_embeddings(self, texts: List[str]) -> List[List[float]]:
        if self.use_test_embeddings or getattr(self, "active_provider", None) == "test":
            return [self._get_test_embedding(text) for text in texts]
        provider = getattr(self, "active_provider", "huggingface" if self.use_hf_inference else "local")
        if provider == "gemini":
            return self._get_gemini_embeddings(texts)
        if provider == "huggingface":
            return self._get_huggingface_embeddings(texts)
        embeddings = self.model.encode(texts, show_progress_bar=False)
        if hasattr(embeddings, "tolist"):
            return embeddings.tolist()
        return embeddings

    def _get_test_embedding(self, text: str) -> List[float]:
        """Deterministic lightweight embeddings for CI and tests."""
        synonym_groups = {
            "chair": {"chair", "seat", "seating", "lumbar", "ergonomic", "office", "work", "comfort"},
            "tea": {"tea", "matcha", "green", "antioxidant", "antioxidants", "beverage", "hot"},
            "headphones": {
                "headset",
                "headphones",
                "bluetooth",
                "wireless",
                "music",
                "listening",
                "cables",
                "cable",
                "noise-canceling",
            },
            "shoes": {"shoe", "shoes", "footwear", "running", "sneakers", "shiny"},
        }
        synonym_lookup = {
            synonym: canonical
            for canonical, synonyms in synonym_groups.items()
            for synonym in synonyms
        }
        tokens = [
            synonym_lookup.get(token.strip(".,:;!?()[]{}\"'"), token.strip(".,:;!?()[]{}\"'"))
            for token in text.lower().split()
        ]
        vector = [0.0] * 384
        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            index = int.from_bytes(digest[:2], "big") % len(vector)
            vector[index] += 1.0
        norm = sum(value * value for value in vector) ** 0.5
        if norm == 0:
            return vector
        return [value / norm for value in vector]

    def load_products_from_csv(self, csv_path: str,
                               description_column: str = 'description',
                               id_column: Optional[str] = None,
                               metadata_columns: Optional[List[str]] = None) -> None:
        """
        Load products from a CSV file, embed descriptions, and store in ChromaDB.

        Args:
            csv_path: Path to the CSV file.
            description_column: Column name containing product descriptions.
            id_column: Column name for unique IDs. If None, uses index.
            metadata_columns: List of column names to store as metadata.
        """
        import pandas as pd
        df = pd.read_csv(csv_path)

        # Prepare data
        if id_column is None:
            ids = [str(i) for i in df.index]
        else:
            ids = df[id_column].astype(str).tolist()

        documents = df[description_column].fillna("").tolist()

        # Prepare metadata
        metadatas = []
        if metadata_columns:
            for _, row in df.iterrows():
                metadata = {col: row[col] for col in metadata_columns if col in row}
                metadatas.append(metadata)
        else:
            metadatas = [{} for _ in range(len(df))]

        # Generate embeddings
        print(f"Generating embeddings for {len(documents)} products...")
        embeddings = self.get_embeddings(documents)

        # Store in ChromaDB
        self.collection.add(
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
            ids=ids
        )
        print(f"Stored {len(documents)} products in ChromaDB collection '{self.collection_name}'.")

    def search(self, query: str, n_results: int = 5) -> List[Dict[str, Any]]:
        """
        Search for products similar to the query.

        Args:
            query: Natural language query string.
            n_results: Number of results to return.

        Returns:
            List of dictionaries containing id, document (description), metadata, and distance score.
        """
        # Embed the query
        query_embedding = self.get_embeddings([query])

        # Search in ChromaDB
        results = self.collection.query(
            query_embeddings=query_embedding,
            n_results=n_results,
            include=['documents', 'metadatas', 'distances']
        )

        # Format results
        formatted_results = []
        for i in range(len(results['ids'][0])):
            formatted_results.append({
                'id': results['ids'][0][i],
                'description': results['documents'][0][i],
                'metadata': results['metadatas'][0][i],
                'distance': results['distances'][0][i],
                'score': 1 - results['distances'][0][i]  # Convert distance to similarity score (0-1)
            })

        return formatted_results

    def _get_store_collection(self, store_id: str):
        """Get or create a store-specific ChromaDB collection with specifications from 05_Backend_Schema.md."""
        collection_name = f"products_store_{store_id}"
        metadata = {
            "store_id": store_id,
            "hnsw:space": "cosine",
            "hnsw:construction_ef": 128,
            "hnsw:search_ef": 64,
            "hnsw:M": 16,
            "embedding_model": "all-MiniLM-L6-v2",
            "embedding_dimension": 384,
            "chunk_size": 500,
            "chunk_overlap": 100,
            "version": "1.0"
        }
        return self.client.get_or_create_collection(name=collection_name, metadata=metadata)

    def index_store_products(
        self,
        store_id: str,
        products: List[Dict[str, Any]],
        batch_size: int = 100,
    ) -> None:
        """
        Index a list of products into a store-specific ChromaDB collection in bounded batches.
        Each product should be a dictionary with id, title, description, and other optional metadata.
        """
        if not products:
            return
        if batch_size <= 0:
            raise ValueError("batch_size must be positive")

        collection = self._get_store_collection(store_id)

        for start in range(0, len(products), batch_size):
            batch = products[start : start + batch_size]
            ids = []
            documents = []
            metadatas = []

            for prod in batch:
                prod_id = str(prod.get("id"))
                ids.append(prod_id)

                # Keep the embedding input stable so index versions can be compared.
                title = prod.get("title", "")
                desc = prod.get("description", "")
                category = prod.get("category", "") or ""
                brand = prod.get("brand", "") or ""
                doc_text = ". ".join(part for part in (title, brand, category, desc) if part)
                documents.append(doc_text)

                inventory_count = prod.get("inventory_count")
                availability = prod.get("availability")
                if not availability:
                    availability = (
                        "in_stock"
                        if inventory_count is None or int(inventory_count) > 0
                        else "out_of_stock"
                    )

                # Prepare metadata according to 05_Backend_Schema.md
                price_value = prod.get("price")
                metadata = {
                    "product_id": prod_id,
                    "external_id": str(prod.get("external_id", "")) or prod_id,
                    "store_id": store_id,
                    "title": title,
                    "price": float(price_value) if price_value is not None else 0.0,
                    "category": category,
                    "brand": brand,
                    "image_url": prod.get("image_url", "") or "",
                    "product_url": prod.get("product_url", "") or "",
                    "is_active": bool(prod.get("is_active", True)),
                    "is_searchable": bool(prod.get("is_searchable", True)),
                    "availability": availability,
                }
                metadatas.append(metadata)

            # Generate embeddings in bounded batches and upsert into ChromaDB
            embeddings = self.get_embeddings(documents)
            collection.upsert(
                embeddings=embeddings,
                documents=documents,
                metadatas=metadatas,
                ids=ids,
            )

    def delete_store_products(self, store_id: str, ids: List[str]) -> None:
        """Delete products by ID from the store-specific collection."""
        if not ids:
            return
        collection = self._get_store_collection(store_id)
        collection.delete(ids=ids)

    def delete_store_index(self, store_id: str) -> None:
        """Remove every vector and document associated with a deleted store."""
        collection_name = f"products_store_{store_id}"
        try:
            self.client.delete_collection(name=collection_name)
        except Exception as exc:
            if "does not exist" not in str(exc).casefold() and "not found" not in str(exc).casefold():
                raise

    def search_store(
        self,
        store_id: str,
        query: str,
        n_results: int = 5,
        min_score: float = 0.0,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """Search for products in a store-specific collection."""
        collection = self._get_store_collection(store_id)
        
        # Check if collection is empty
        total_count = collection.count()
        if total_count == 0:
            return []

        # Embed the query
        query_embedding = self.get_embeddings([query])

        # Ensure n_results does not exceed total items in collection
        actual_n = min(max(n_results * 10, 50), total_count)
        if actual_n <= 0:
            return []

        # Search in ChromaDB
        results = collection.query(
            query_embeddings=query_embedding,
            n_results=actual_n,
            where={"$and": [{"is_active": True}, {"is_searchable": True}]},
            include=['documents', 'metadatas', 'distances']
        )

        # Format results
        formatted_results = []
        seen_ids = set()

        exact_id = query.strip()
        if exact_id:
            exact = collection.get(ids=[exact_id], include=['documents', 'metadatas'])
            if exact.get('ids'):
                metadata = exact['metadatas'][0]
                if (
                    metadata.get('is_active') is True
                    and metadata.get('is_searchable') is True
                    and self._matches_search_filters(metadata, filters)
                ):
                    formatted_results.append({
                        'id': exact['ids'][0],
                        'description': exact['documents'][0],
                        'metadata': metadata,
                        'distance': 0.0,
                        'score': 1.0,
                    })
                    seen_ids.add(exact['ids'][0])

        if results['ids'] and len(results['ids'][0]) > 0:
            for i in range(len(results['ids'][0])):
                result_id = results['ids'][0][i]
                if result_id in seen_ids:
                    continue
                distance = results['distances'][0][i]
                semantic_score = float(1 - distance)
                metadata = results['metadatas'][0][i]
                if not self._matches_search_filters(metadata, filters):
                    continue
                lexical_score = self._lexical_score(
                    query,
                    results['documents'][0][i],
                    metadata,
                )
                score = max(semantic_score, (semantic_score * 0.75) + (lexical_score * 0.25))
                if score < min_score:
                    continue
                formatted_results.append({
                    'id': result_id,
                    'description': results['documents'][0][i],
                    'metadata': metadata,
                    'distance': distance,
                    'score': score
                })

        return sorted(formatted_results, key=lambda item: (-item["score"], item["id"]))[:n_results]

    def _matches_search_filters(
        self,
        metadata: Dict[str, Any],
        filters: Optional[Dict[str, Any]],
    ) -> bool:
        if not filters:
            return True
        price = float(metadata.get("price") or 0.0)
        if filters.get("price_min") is not None and price < float(filters["price_min"]):
            return False
        if filters.get("price_max") is not None and price > float(filters["price_max"]):
            return False
        category = filters.get("category")
        if category and str(metadata.get("category") or "").casefold() != str(category).casefold():
            return False
        if filters.get("in_stock") is True and metadata.get("availability") != "in_stock":
            return False
        return True

    def _lexical_score(self, query: str, document: str, metadata: Dict[str, Any]) -> float:
        query_terms = set(re.findall(r"[a-z0-9]+", query.casefold()))
        if not query_terms:
            return 0.0
        searchable = " ".join(
            str(value or "")
            for value in (
                metadata.get("title"),
                metadata.get("brand"),
                metadata.get("category"),
                document,
            )
        ).casefold()
        searchable_terms = set(re.findall(r"[a-z0-9]+", searchable))
        overlap = len(query_terms & searchable_terms) / len(query_terms)
        title = str(metadata.get("title") or "").casefold()
        if query.casefold().strip() == title:
            return 1.0
        return overlap

# Example usage (for testing)
if __name__ == "__main__":
    # This block runs only when the script is executed directly
    engine = SemanticSearchEngine()
    # Example: load products from a CSV (you need to provide the path)
    # engine.load_products_from_csv('data/products.csv')
    # results = engine.search("example query")
    # print(results)
    pass
