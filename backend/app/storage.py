"""Server-side access to LATTICE's private Neon Object Storage bucket."""

from functools import lru_cache

import boto3
from botocore.client import BaseClient
from botocore.config import Config
from botocore.exceptions import ClientError

from .config import get_settings


@lru_cache(maxsize=1)
def get_storage_client() -> BaseClient:
    settings = get_settings()
    if not settings.object_storage_enabled:
        raise RuntimeError("Neon Object Storage is not configured")
    return boto3.client(
        "s3",
        endpoint_url=settings.aws_endpoint_url_s3,
        aws_access_key_id=settings.aws_access_key_id.get_secret_value(),
        aws_secret_access_key=settings.aws_secret_access_key.get_secret_value(),
        region_name=settings.aws_region,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            retries={"mode": "standard", "max_attempts": 3},
        ),
    )


def upload_private_object(path: str, contents: bytes) -> None:
    settings = get_settings()
    get_storage_client().put_object(
        Bucket=settings.storage_bucket,
        Key=path,
        Body=contents,
        ContentType="image/jpeg",
    )


def download_private_object(path: str) -> bytes:
    settings = get_settings()
    try:
        response = get_storage_client().get_object(Bucket=settings.storage_bucket, Key=path)
    except ClientError as exc:
        code = str(exc.response.get("Error", {}).get("Code", ""))
        if code in {"NoSuchKey", "NotFound", "404"}:
            raise FileNotFoundError(path) from exc
        raise
    return response["Body"].read()
