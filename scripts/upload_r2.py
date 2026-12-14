#!/usr/bin/env python3
"""
Parallel uploader for site/assets/ and site/content/ to Cloudflare R2 (S3-compatible).
Usage:
  R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET=... \
    uv run --with boto3 python3 scripts/upload_r2.py
"""
import concurrent.futures
import mimetypes
import os
import sys
from pathlib import Path

import boto3
from botocore.config import Config

SITE_DIR = Path(__file__).resolve().parent.parent / "site"
UPLOAD_DIRS = ["assets", "content", "content-tikz", "data", "audio", "pdfs"]

MIME_MAP = {
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".gif": "image/gif",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".md": "text/markdown; charset=utf-8",
    ".mp3": "audio/mpeg",
    ".webm": "audio/webm",
    ".pdf": "application/pdf",
    ".json": "application/json; charset=utf-8",
}

def main():
    account_id = os.environ.get("R2_ACCOUNT_ID", "").strip()
    access_key = os.environ.get("R2_ACCESS_KEY_ID", "").strip()
    secret_key = os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
    bucket = os.environ.get("R2_BUCKET", "junfeng-lectures").strip()
    if not all([account_id, access_key, secret_key]):
        print("Missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY", file=sys.stderr)
        sys.exit(1)

    endpoint = f"https://{account_id}.r2.cloudflarestorage.com"
    s3 = boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
        config=Config(max_pool_connections=48, retries={"max_attempts": 4, "mode": "standard"}),
    )

    # Configure CORS so lectures.zhujunfeng.top & zhujunfeng.top can fetch .md and images
    allowed_origins = [
        "https://lectures.zhujunfeng.top",
        "https://zhujunfeng.top",
    ]
    if os.environ.get("R2_DEV_CORS", "").strip() == "1":
        allowed_origins.extend(["http://localhost:*", "http://127.0.0.1:*"])
    s3.put_bucket_cors(
        Bucket=bucket,
        CORSConfiguration={
            "CORSRules": [
                {
                    "AllowedOrigins": allowed_origins,
                    "AllowedMethods": ["GET", "HEAD"],
                    "AllowedHeaders": ["*", "Range"],
                    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
                    "MaxAgeSeconds": 86400,
                }
            ]
        },
    )
    print(f"Configured CORS on bucket '{bucket}'.")

    # Fetch existing object keys + sizes to skip already-uploaded files
    existing = {}
    paginator = s3.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket):
        for obj in page.get("Contents", []):
            existing[obj["Key"]] = obj["Size"]
    print(f"Existing objects in bucket: {len(existing)}")

    to_upload = []
    for sub in UPLOAD_DIRS:
        base = SITE_DIR / sub
        if not base.is_dir():
            continue
        for fp in base.rglob("*"):
            if not fp.is_file():
                continue
            key = fp.relative_to(SITE_DIR).as_posix()
            sz = fp.stat().st_size
            if existing.get(key) == sz:
                continue
            to_upload.append((fp, key, sub))

    print(f"Files to upload: {len(to_upload)} (skipped {len(existing)} unchanged)")
    if not to_upload:
        print("All files up to date!")
        return

    done = 0
    errors = 0

    def upload_one(item):
        fp, key, sub = item
        ext = fp.suffix.lower()
        ctype = MIME_MAP.get(ext) or mimetypes.guess_type(str(fp))[0] or "application/octet-stream"
        cache_ctrl = (
            "public, max-age=31536000, immutable"
            if sub == "assets"
            else (
                "public, max-age=86400"
                if sub in ("audio", "pdfs") and ext in (".mp3", ".webm", ".pdf")
                else "public, max-age=3600"
            )
        )
        s3.upload_file(
            str(fp),
            bucket,
            key,
            ExtraArgs={"ContentType": ctype, "CacheControl": cache_ctrl},
        )
        return key

    with concurrent.futures.ThreadPoolExecutor(max_workers=32) as ex:
        futs = [ex.submit(upload_one, it) for it in to_upload]
        for f in concurrent.futures.as_completed(futs):
            try:
                f.result()
                done += 1
                if done % 500 == 0 or done == len(to_upload):
                    print(f"Uploaded {done}/{len(to_upload)} ...", flush=True)
            except Exception as e:
                errors += 1
                if errors <= 10:
                    print(f"Upload error: {e}", file=sys.stderr)

    print(f"Done! Uploaded {done} files, errors={errors}")
    if errors:
        sys.exit(1)

if __name__ == "__main__":
    main()
