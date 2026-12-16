from unittest.mock import MagicMock, patch

import pytest
from botocore.exceptions import ClientError

from app.core.config import settings
from app.utils.storage import StorageClient, _build_endpoint_url, storage_client


def test_local_storage_rejects_path_traversal():
    with pytest.raises(ValueError, match="Invalid storage path"):
        storage_client._safe_local_path("../../outside.csv")


def test_build_endpoint_url_normalizes_scheme():
    assert _build_endpoint_url("https://abc.storage.supabase.co/storage/v1/s3/", True) == (
        "https://abc.storage.supabase.co/storage/v1/s3"
    )
    assert _build_endpoint_url("http://minio:9000", False) == "http://minio:9000"
    assert _build_endpoint_url("t3.storage.dev", True) == "https://t3.storage.dev"


def test_storage_client_uses_path_style_region_and_head_bucket(monkeypatch):
    monkeypatch.setattr(settings, "MINIO_ENDPOINT", "https://ref.storage.supabase.co/storage/v1/s3")
    monkeypatch.setattr(settings, "MINIO_USE_SSL", True)
    monkeypatch.setattr(settings, "MINIO_REGION", "us-east-1")
    monkeypatch.setattr(settings, "MINIO_BUCKET_NAME", "velt-uploads")
    monkeypatch.setattr(settings, "ALLOW_LOCAL_STORAGE_FALLBACK", False)

    mock_s3 = MagicMock()
    with patch("app.utils.storage.boto3.client", return_value=mock_s3) as mock_client:
        client = StorageClient()

    assert client.use_fallback is False
    kwargs = mock_client.call_args.kwargs
    assert kwargs["endpoint_url"] == "https://ref.storage.supabase.co/storage/v1/s3"
    assert kwargs["region_name"] == "us-east-1"
    assert kwargs["config"].s3 == {"addressing_style": "path"}
    mock_s3.head_bucket.assert_called_once_with(Bucket="velt-uploads")
    mock_s3.create_bucket.assert_not_called()


def test_storage_client_creates_bucket_only_when_missing(monkeypatch):
    monkeypatch.setattr(settings, "MINIO_ENDPOINT", "objects.internal:9000")
    monkeypatch.setattr(settings, "MINIO_USE_SSL", True)
    monkeypatch.setattr(settings, "MINIO_REGION", "")
    monkeypatch.setattr(settings, "MINIO_BUCKET_NAME", "velt-uploads")
    monkeypatch.setattr(settings, "ALLOW_LOCAL_STORAGE_FALLBACK", False)

    mock_s3 = MagicMock()
    mock_s3.head_bucket.side_effect = ClientError(
        {"Error": {"Code": "404"}, "ResponseMetadata": {"HTTPStatusCode": 404}},
        "HeadBucket",
    )
    with patch("app.utils.storage.boto3.client", return_value=mock_s3):
        StorageClient()

    mock_s3.head_bucket.assert_called_once_with(Bucket="velt-uploads")
    mock_s3.create_bucket.assert_called_once_with(Bucket="velt-uploads")
