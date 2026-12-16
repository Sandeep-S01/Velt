"""
Storage client utility.
Handles file uploads/downloads using MinIO/S3 with a local filesystem fallback for offline testing.
"""

import os
import logging
from pathlib import Path
import boto3
from botocore.client import Config
from botocore.exceptions import ClientError
from app.core.config import settings

logger = logging.getLogger(__name__)

def _build_endpoint_url(endpoint: str, use_ssl: bool) -> str:
    """Normalize host/path S3 endpoints even if a scheme was pasted into MINIO_ENDPOINT."""
    cleaned = endpoint.strip()
    for prefix in ("https://", "http://"):
        if cleaned.lower().startswith(prefix):
            cleaned = cleaned[len(prefix):]
            break
    scheme = "https" if use_ssl else "http"
    return f"{scheme}://{cleaned.rstrip('/')}"


class StorageClient:
    def __init__(self):
        self.bucket_name = settings.MINIO_BUCKET_NAME
        self.local_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "uploads"))
        self.use_fallback = False
        self.s3 = None

        # Try to initialize boto3 S3 client
        try:
            # Configure S3-compatible object storage (MinIO, R2, Supabase S3, or AWS S3)
            client_kwargs = {
                "endpoint_url": _build_endpoint_url(settings.MINIO_ENDPOINT, settings.MINIO_USE_SSL),
                "aws_access_key_id": settings.MINIO_ACCESS_KEY,
                "aws_secret_access_key": settings.MINIO_SECRET_KEY,
                "config": Config(signature_version="s3v4", s3={"addressing_style": "path"}),
                "verify": True,
            }
            region = (getattr(settings, "MINIO_REGION", "") or "").strip()
            if region:
                client_kwargs["region_name"] = region

            self.s3 = boto3.client("s3", **client_kwargs)
            logger.info("MinIO/S3 client initialized successfully.")

            # Verify bucket access first; only create if missing
            try:
                self.s3.head_bucket(Bucket=self.bucket_name)
            except ClientError as head_err:
                code = str(head_err.response.get("Error", {}).get("Code", ""))
                http_status = head_err.response.get("ResponseMetadata", {}).get("HTTPStatusCode")
                if code not in ("404", "NoSuchBucket", "NotFound") and http_status != 404:
                    raise head_err
                try:
                    self.s3.create_bucket(Bucket=self.bucket_name)
                    logger.info(f"Created MinIO bucket: '{self.bucket_name}'")
                except ClientError as create_err:
                    create_code = create_err.response.get("Error", {}).get("Code")
                    if create_code not in ("BucketAlreadyExists", "BucketAlreadyOwnedByYou"):
                        raise create_err
        except Exception as e:
            if not settings.ALLOW_LOCAL_STORAGE_FALLBACK:
                raise RuntimeError("Object storage is required but unavailable") from e
            logger.warning(f"Could not connect to MinIO ({e}). Falling back to local filesystem storage.")
            self.use_fallback = True
            os.makedirs(self.local_dir, exist_ok=True)

    def upload_file(self, file_data: bytes, file_name: str) -> str:
        """
        Upload file data and return the file_key/path.
        """
        # Generate a unique directory/prefix structure or use direct name
        normalized_name = file_name.replace("\\", "/").lstrip("/")
        file_key = f"uploads/{normalized_name}"
        
        if self.use_fallback:
            local_path = self._safe_local_path(file_name)
            os.makedirs(os.path.dirname(local_path), exist_ok=True)
            with open(local_path, "wb") as f:
                f.write(file_data)
            logger.info(f"Stored file locally at: {local_path}")
            return file_key

        try:
            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=file_key,
                Body=file_data
            )
            logger.info(f"Uploaded file '{file_key}' to MinIO bucket '{self.bucket_name}'.")
            return file_key
        except Exception as e:
            if not settings.ALLOW_LOCAL_STORAGE_FALLBACK:
                raise
            logger.error(f"Error uploading file to MinIO: {e}. Attempting local write...")
            # Emergency fallback write
            local_path = self._safe_local_path(file_name)
            os.makedirs(os.path.dirname(local_path), exist_ok=True)
            with open(local_path, "wb") as f:
                f.write(file_data)
            return f"fallback://{file_name}"

    def download_file(self, file_key: str) -> bytes:
        """
        Download file content by file_key.
        """
        # If it was saved via fallback or is a fallback URL
        if self.use_fallback or file_key.startswith("fallback://"):
            file_name = file_key.replace("fallback://", "").replace("uploads/", "")
            local_path = self._safe_local_path(file_name)
            if not os.path.exists(local_path):
                raise FileNotFoundError(f"File not found on local storage: {local_path}")
            with open(local_path, "rb") as f:
                return f.read()

        try:
            response = self.s3.get_object(Bucket=self.bucket_name, Key=file_key)
            return response["Body"].read()
        except Exception as e:
            logger.error(f"Error downloading file '{file_key}' from MinIO: {e}")
            # Try to read local fallback as emergency
            file_name = file_key.replace("uploads/", "")
            local_path = self._safe_local_path(file_name)
            if os.path.exists(local_path):
                with open(local_path, "rb") as f:
                    return f.read()
            raise e

    def _safe_local_path(self, file_name: str) -> str:
        root = Path(self.local_dir).resolve()
        candidate = (root / file_name.replace("\\", "/")).resolve()
        if root not in candidate.parents:
            raise ValueError("Invalid storage path")
        return str(candidate)

# Global storage client singleton
storage_client = StorageClient()
