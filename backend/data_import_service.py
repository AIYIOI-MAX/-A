from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from typing import Any, Callable
from uuid import uuid4

import pandas as pd
from sqlalchemy import bindparam, inspect, text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.clean_ads_delivery import REQUIRED_SOURCE_COLUMNS as ADS_REQUIRED_SOURCE_COLUMNS
from backend.clean_leads import REQUIRED_SOURCE_COLUMNS as LEADS_REQUIRED_SOURCE_COLUMNS
from backend.clean_profiles import REQUIRED_SOURCE_COLUMNS as PROFILES_REQUIRED_SOURCE_COLUMNS
from backend.clean_visits import REQUIRED_SOURCE_COLUMNS as VISITS_REQUIRED_SOURCE_COLUMNS
from backend.etl_runner import get_step_names, run_all, run_from


JOB_TABLE = "page_data_import_job"
JOB_FILE_TABLE = "page_data_import_job_file"
REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_IMPORT_WORKSPACE = Path(tempfile.gettempdir()) / "dy-data-import"

STATUS_PENDING = "pending"
STATUS_IMPORTING = "importing"
STATUS_ETL_RUNNING = "etl_running"
STATUS_SUCCESS = "success"
STATUS_FAILED = "failed"

FILE_STATUS_PENDING = "pending"
FILE_STATUS_VALIDATED = "validated"
FILE_STATUS_IMPORTING = "importing"
FILE_STATUS_IMPORTED = "imported"
FILE_STATUS_FAILED = "failed"

IMPORT_MODE_APPEND = "append"
IMPORT_MODE_REPLACE = "replace"

ACTIVE_JOB_STATUSES = {
    STATUS_PENDING,
    STATUS_IMPORTING,
    STATUS_ETL_RUNNING,
}

ALLOWED_FILE_SUFFIXES = {
    ".csv",
    ".xlsx",
}

CSV_ENCODINGS = (
    "utf-8-sig",
    "utf-8",
    "gbk",
    "gb18030",
)

OPTIONAL_UPLOAD_COLUMNS = {
    "id",
}

SYNTHETIC_ID_BASE_BY_FILE_KEY = {
    "adsDeliveryFile": 100_000_000_000_000_000,
    "leadsFile": 200_000_000_000_000_000,
    "profilesFile": 300_000_000_000_000_000,
    "visitsFile": 400_000_000_000_000_000,
}

SYNTHETIC_ID_MOD = 99_999_999_999_999_999

IMPORT_FILE_SEQUENCE = [
    "leadsFile",
    "profilesFile",
    "visitsFile",
    "adsDeliveryFile",
]

DATA_IMPORT_JOB_TABLE_SQL = f"""
CREATE TABLE IF NOT EXISTS `{JOB_TABLE}` (
  `job_id` VARCHAR(32) NOT NULL,
  `import_mode` VARCHAR(16) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `etl_step` VARCHAR(128) NULL,
  `etl_message` TEXT NULL,
  `error_code` VARCHAR(128) NULL,
  `error_message` TEXT NULL,
  `requested_file_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL,
  `started_at` DATETIME NULL,
  `finished_at` DATETIME NULL,
  PRIMARY KEY (`job_id`),
  KEY `idx_page_data_import_job_status_created_at` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""

DATA_IMPORT_JOB_FILE_TABLE_SQL = f"""
CREATE TABLE IF NOT EXISTS `{JOB_FILE_TABLE}` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` VARCHAR(32) NOT NULL,
  `file_key` VARCHAR(64) NOT NULL,
  `source_label` VARCHAR(128) NOT NULL,
  `source_table` VARCHAR(128) NOT NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `row_count` INT NOT NULL DEFAULT 0,
  `inserted_row_count` INT NOT NULL DEFAULT 0,
  `skipped_row_count` INT NOT NULL DEFAULT 0,
  `deleted_row_count` INT NOT NULL DEFAULT 0,
  `message` TEXT NULL,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_page_data_import_job_file_job_key` (`job_id`, `file_key`),
  KEY `idx_page_data_import_job_file_job_id` (`job_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""


class DataImportQueryError(ValueError):
    pass


class DataImportDataUnavailableError(RuntimeError):
    def __init__(
        self,
        message: str,
        *,
        error_code: str,
        status_code: int = 503,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.error_code = error_code
        self.status_code = status_code
        self.details = details or {}


@dataclass(frozen=True)
class UploadPayload:
    file_key: str
    original_name: str
    content: bytes


@dataclass(frozen=True)
class ImportFileConfig:
    file_key: str
    label: str
    source_table: str
    required_columns: tuple[str, ...]
    etl_step: str
    insert_chunk_size: int = 1000


@dataclass
class ParsedImportFile:
    config: ImportFileConfig
    dataframe: pd.DataFrame
    original_name: str
    row_count: int
    file_duplicate_count: int


IMPORT_FILE_CONFIGS: dict[str, ImportFileConfig] = {
    "adsDeliveryFile": ImportFileConfig(
        file_key="adsDeliveryFile",
        label="\u6295\u653e\u539f\u8868",
        source_table="ods_ads_delivery",
        required_columns=tuple(ADS_REQUIRED_SOURCE_COLUMNS),
        etl_step="clean_ads_delivery",
        insert_chunk_size=500,
    ),
    "leadsFile": ImportFileConfig(
        file_key="leadsFile",
        label="\u7ebf\u7d22\u539f\u8868",
        source_table="ods_leads",
        required_columns=tuple(LEADS_REQUIRED_SOURCE_COLUMNS),
        etl_step="clean_leads",
        insert_chunk_size=100,
    ),
    "profilesFile": ImportFileConfig(
        file_key="profilesFile",
        label="\u5efa\u6863\u539f\u8868",
        source_table="ods_profiles",
        required_columns=tuple(PROFILES_REQUIRED_SOURCE_COLUMNS),
        etl_step="clean_profiles",
        insert_chunk_size=300,
    ),
    "visitsFile": ImportFileConfig(
        file_key="visitsFile",
        label="\u5230\u9662\u539f\u8868",
        source_table="ods_visits",
        required_columns=tuple(VISITS_REQUIRED_SOURCE_COLUMNS),
        etl_step="clean_visits",
        insert_chunk_size=300,
    ),
}

ETL_STEP_INDEX = {
    step_name: index
    for index, step_name in enumerate(get_step_names())
}


def ensure_data_import_tables(engine: Engine) -> None:
    with engine.begin() as conn:
        conn.execute(text(DATA_IMPORT_JOB_TABLE_SQL))
        conn.execute(text(DATA_IMPORT_JOB_FILE_TABLE_SQL))


def normalize_import_mode(import_mode: str) -> str:
    value = (import_mode or "").strip().lower()
    if value not in {IMPORT_MODE_APPEND, IMPORT_MODE_REPLACE}:
        raise DataImportQueryError(
            "\u5bfc\u5165\u6a21\u5f0f\u4ec5\u652f\u6301 append \u6216 replace\u3002"
        )
    return value


def normalize_uploads(
    uploads: list[UploadPayload],
) -> list[UploadPayload]:
    normalized: list[UploadPayload] = []
    seen_keys: set[str] = set()
    for upload in uploads:
        if upload.file_key not in IMPORT_FILE_CONFIGS:
            raise DataImportQueryError(
                f"Unsupported file key: {upload.file_key}"
            )
        if upload.file_key in seen_keys:
            raise DataImportQueryError(
                f"Duplicate upload for file key: {upload.file_key}"
            )

        file_name = upload.original_name.strip()
        if not file_name:
            raise DataImportQueryError(
                "\u4e0a\u4f20\u6587\u4ef6\u540d\u79f0\u4e0d\u80fd\u4e3a\u7a7a\u3002"
            )
        if not upload.content:
            raise DataImportQueryError(
                f"{file_name}: \u6587\u4ef6\u5185\u5bb9\u4e0d\u80fd\u4e3a\u7a7a\u3002"
            )

        suffix = get_lower_file_suffix(file_name)
        if suffix not in ALLOWED_FILE_SUFFIXES:
            raise DataImportQueryError(
                f"{file_name}: \u4ec5\u652f\u6301 csv \u548c xlsx \u683c\u5f0f\u3002"
            )

        normalized.append(
            UploadPayload(
                file_key=upload.file_key,
                original_name=file_name,
                content=upload.content,
            )
        )
        seen_keys.add(upload.file_key)

    if not normalized:
        raise DataImportQueryError(
            "\u8bf7\u81f3\u5c11\u4e0a\u4f20 1 \u5f20\u539f\u8868\u6587\u4ef6\u3002"
        )

    return normalized


def validate_mode_file_combination(
    import_mode: str,
    uploads: list[UploadPayload],
) -> None:
    uploaded_keys = {item.file_key for item in uploads}
    if import_mode == IMPORT_MODE_REPLACE:
        required_keys = set(IMPORT_FILE_SEQUENCE)
        missing_keys = [
            IMPORT_FILE_CONFIGS[file_key].label
            for file_key in IMPORT_FILE_SEQUENCE
            if file_key not in uploaded_keys
        ]
        if missing_keys:
            raise DataImportQueryError(
                "\u5168\u91cf\u8986\u76d6\u5fc5\u987b\u540c\u65f6\u4e0a\u4f20\u56db\u5f20\u539f\u8868\uff0c"
                f"\u7f3a\u5c11\uff1a{', '.join(missing_keys)}\u3002"
            )
        if uploaded_keys != required_keys:
            extra_keys = uploaded_keys - required_keys
            if extra_keys:
                raise DataImportQueryError(
                    f"Unsupported file set for replace mode: {sorted(extra_keys)}"
                )


def ensure_no_active_import_job(engine: Engine) -> None:
    active_rows = fetch_active_jobs(engine)
    if not active_rows:
        return

    active_job = active_rows[0]
    raise DataImportDataUnavailableError(
        "\u5f53\u524d\u5df2\u6709\u6570\u636e\u5bfc\u5165\u4efb\u52a1\u5728\u8fd0\u884c\uff0c"
        "\u8bf7\u7b49\u5f85\u73b0\u6709\u4efb\u52a1\u5b8c\u6210\u540e\u518d\u63d0\u4ea4\u3002",
        error_code="DATA_IMPORT_JOB_ACTIVE",
        status_code=409,
        details={"activeJobId": active_job["job_id"]},
    )


def create_data_import_job(
    engine: Engine,
    import_mode: str,
    uploads: list[UploadPayload],
) -> dict[str, Any]:
    ensure_data_import_tables(engine)
    normalized_mode = normalize_import_mode(import_mode)
    normalized_uploads = normalize_uploads(uploads)
    validate_mode_file_combination(normalized_mode, normalized_uploads)
    ensure_no_active_import_job(engine)

    now = utcnow()
    job_id = uuid4().hex

    with engine.begin() as conn:
        conn.execute(
            text(
                f"""
                INSERT INTO `{JOB_TABLE}` (
                  job_id,
                  import_mode,
                  status,
                  requested_file_count,
                  created_at
                )
                VALUES (
                  :job_id,
                  :import_mode,
                  :status,
                  :requested_file_count,
                  :created_at
                )
                """
            ),
            {
                "job_id": job_id,
                "import_mode": normalized_mode,
                "status": STATUS_PENDING,
                "requested_file_count": len(normalized_uploads),
                "created_at": now,
            },
        )

        for upload in normalized_uploads:
            config = IMPORT_FILE_CONFIGS[upload.file_key]
            conn.execute(
                text(
                    f"""
                    INSERT INTO `{JOB_FILE_TABLE}` (
                      job_id,
                      file_key,
                      source_label,
                      source_table,
                      original_name,
                      status,
                      created_at,
                      updated_at
                    )
                    VALUES (
                      :job_id,
                      :file_key,
                      :source_label,
                      :source_table,
                      :original_name,
                      :status,
                      :created_at,
                      :updated_at
                    )
                    """
                ),
                {
                    "job_id": job_id,
                    "file_key": config.file_key,
                    "source_label": config.label,
                    "source_table": config.source_table,
                    "original_name": upload.original_name,
                    "status": FILE_STATUS_PENDING,
                    "created_at": now,
                    "updated_at": now,
                },
            )

    try:
        _spawn_data_import_worker(
            engine=engine,
            job_id=job_id,
            import_mode=normalized_mode,
            uploads=normalized_uploads,
        )
    except Exception as exc:
        _mark_job_failed(
            engine=engine,
            job_id=job_id,
            error_code="DATA_IMPORT_WORKER_LAUNCH_FAILED",
            error_message=str(exc).strip() or exc.__class__.__name__,
        )
        cleanup_job_workspace(job_id)
        raise DataImportDataUnavailableError(
            "\u5bfc\u5165\u4efb\u52a1\u542f\u52a8\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
            error_code="DATA_IMPORT_WORKER_LAUNCH_FAILED",
            status_code=500,
            details={"jobId": job_id},
        ) from exc

    return get_data_import_job(engine, job_id)


def get_data_import_job(
    engine: Engine,
    job_id: str,
) -> dict[str, Any]:
    ensure_data_import_tables(engine)
    with engine.connect() as conn:
        job_row = conn.execute(
            text(
                f"""
                SELECT
                  job_id,
                  import_mode,
                  status,
                  etl_step,
                  etl_message,
                  error_code,
                  error_message,
                  requested_file_count,
                  created_at,
                  started_at,
                  finished_at
                FROM `{JOB_TABLE}`
                WHERE job_id = :job_id
                """
            ),
            {"job_id": job_id},
        ).mappings().first()

        if not job_row:
            raise DataImportDataUnavailableError(
                "\u672a\u627e\u5230\u6307\u5b9a\u7684\u5bfc\u5165\u4efb\u52a1\u3002",
                error_code="DATA_IMPORT_JOB_NOT_FOUND",
                status_code=404,
                details={"jobId": job_id},
            )

        file_rows = conn.execute(
            text(
                f"""
                SELECT
                  file_key,
                  source_label,
                  source_table,
                  original_name,
                  status,
                  row_count,
                  inserted_row_count,
                  skipped_row_count,
                  deleted_row_count,
                  message,
                  created_at,
                  updated_at
                FROM `{JOB_FILE_TABLE}`
                WHERE job_id = :job_id
                ORDER BY id ASC
                """
            ),
            {"job_id": job_id},
        ).mappings().all()

    files = [
        {
            "fileKey": row["file_key"],
            "sourceLabel": row["source_label"],
            "sourceTable": row["source_table"],
            "originalName": row["original_name"],
            "status": row["status"],
            "rowCount": int(row["row_count"] or 0),
            "insertedRowCount": int(row["inserted_row_count"] or 0),
            "skippedRowCount": int(row["skipped_row_count"] or 0),
            "deletedRowCount": int(row["deleted_row_count"] or 0),
            "message": row["message"],
            "createdAt": serialize_value(row["created_at"]),
            "updatedAt": serialize_value(row["updated_at"]),
        }
        for row in file_rows
    ]

    return {
        "jobId": job_row["job_id"],
        "importMode": job_row["import_mode"],
        "status": job_row["status"],
        "etlStep": job_row["etl_step"],
        "etlMessage": job_row["etl_message"],
        "errorCode": job_row["error_code"],
        "errorMessage": job_row["error_message"],
        "requestedFileCount": int(job_row["requested_file_count"] or 0),
        "createdAt": serialize_value(job_row["created_at"]),
        "startedAt": serialize_value(job_row["started_at"]),
        "finishedAt": serialize_value(job_row["finished_at"]),
        "files": files,
        "summary": {
            "rowCount": sum(item["rowCount"] for item in files),
            "insertedRowCount": sum(item["insertedRowCount"] for item in files),
            "skippedRowCount": sum(item["skippedRowCount"] for item in files),
            "deletedRowCount": sum(item["deletedRowCount"] for item in files),
        },
    }


def list_recent_data_import_jobs(
    engine: Engine,
    *,
    limit: int = 10,
) -> list[dict[str, Any]]:
    ensure_data_import_tables(engine)
    with engine.connect() as conn:
        rows = conn.execute(
            text(
                f"""
                SELECT
                  job_id,
                  import_mode,
                  status,
                  etl_step,
                  etl_message,
                  error_code,
                  error_message,
                  requested_file_count,
                  created_at,
                  started_at,
                  finished_at
                FROM `{JOB_TABLE}`
                ORDER BY created_at DESC
                LIMIT :limit
                """
            ),
            {"limit": int(limit)},
        ).mappings().all()

    return [
        {
            "jobId": row["job_id"],
            "importMode": row["import_mode"],
            "status": row["status"],
            "etlStep": row["etl_step"],
            "etlMessage": row["etl_message"],
            "errorCode": row["error_code"],
            "errorMessage": row["error_message"],
            "requestedFileCount": int(row["requested_file_count"] or 0),
            "createdAt": serialize_value(row["created_at"]),
            "startedAt": serialize_value(row["started_at"]),
            "finishedAt": serialize_value(row["finished_at"]),
        }
        for row in rows
    ]


def mark_data_import_job_failed(
    engine: Engine,
    job_id: str,
    *,
    error_code: str = "DATA_IMPORT_JOB_ABORTED",
    error_message: str = "\u5bfc\u5165\u4efb\u52a1\u5df2\u88ab\u624b\u52a8\u7ec8\u6b62\u3002",
) -> dict[str, Any]:
    ensure_data_import_tables(engine)
    with engine.connect() as conn:
        job_row = conn.execute(
            text(
                f"""
                SELECT job_id, status
                FROM `{JOB_TABLE}`
                WHERE job_id = :job_id
                """
            ),
            {"job_id": job_id},
        ).mappings().first()

    if not job_row:
        raise DataImportDataUnavailableError(
            "\u672a\u627e\u5230\u6307\u5b9a\u7684\u5bfc\u5165\u4efb\u52a1\u3002",
            error_code="DATA_IMPORT_JOB_NOT_FOUND",
            status_code=404,
            details={"jobId": job_id},
        )

    if job_row["status"] not in ACTIVE_JOB_STATUSES:
        return get_data_import_job(engine, job_id)

    _mark_job_failed(
        engine=engine,
        job_id=job_id,
        error_code=error_code,
        error_message=error_message,
    )
    cleanup_job_workspace(job_id)
    return get_data_import_job(engine, job_id)


def load_uploads_from_job_workspace(job_id: str) -> tuple[str, list[UploadPayload]]:
    manifest_path = build_job_manifest_path(job_id)
    if not manifest_path.is_file():
        raise DataImportDataUnavailableError(
            "\u672a\u627e\u5230\u5bfc\u5165\u4efb\u52a1\u9644\u4ef6\uff0c\u8bf7\u91cd\u65b0\u63d0\u4ea4\u3002",
            error_code="DATA_IMPORT_UPLOAD_MANIFEST_MISSING",
            status_code=500,
            details={"jobId": job_id},
        )

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    import_mode = normalize_import_mode(str(manifest.get("importMode") or ""))
    uploads: list[UploadPayload] = []
    for item in manifest.get("files") or []:
        file_path = Path(str(item.get("storedPath") or ""))
        if not file_path.is_file():
            raise DataImportDataUnavailableError(
                "\u5bfc\u5165\u9644\u4ef6\u6587\u4ef6\u7f3a\u5931\uff0c\u8bf7\u91cd\u65b0\u63d0\u4ea4\u3002",
                error_code="DATA_IMPORT_UPLOAD_FILE_MISSING",
                status_code=500,
                details={"jobId": job_id, "fileKey": item.get("fileKey")},
            )
        uploads.append(
            UploadPayload(
                file_key=str(item.get("fileKey") or ""),
                original_name=str(item.get("originalName") or ""),
                content=file_path.read_bytes(),
            )
        )

    return import_mode, normalize_uploads(uploads)


def fetch_active_jobs(engine: Engine) -> list[dict[str, Any]]:
    ensure_data_import_tables(engine)
    with engine.connect() as conn:
        rows = conn.execute(
            text(
                f"""
                SELECT job_id, status, created_at
                FROM `{JOB_TABLE}`
                WHERE status IN :statuses
                ORDER BY created_at DESC
                """
            ).bindparams(bindparam("statuses", expanding=True)),
            {"statuses": list(ACTIVE_JOB_STATUSES)},
        ).mappings().all()
    return [dict(row) for row in rows]


def _spawn_data_import_worker(
    engine: Engine,
    job_id: str,
    import_mode: str,
    uploads: list[UploadPayload],
) -> None:
    persist_job_uploads(job_id, import_mode, uploads)
    command = [
        sys.executable,
        "-m",
        "backend.data_import_worker",
        "--job-id",
        job_id,
    ]
    env = os.environ.copy()
    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    subprocess.Popen(
        command,
        cwd=str(REPO_ROOT),
        env=env,
        creationflags=creationflags,
    )


def build_job_workspace(job_id: str) -> Path:
    return DATA_IMPORT_WORKSPACE / job_id


def build_job_manifest_path(job_id: str) -> Path:
    return build_job_workspace(job_id) / "manifest.json"


def persist_job_uploads(
    job_id: str,
    import_mode: str,
    uploads: list[UploadPayload],
) -> Path:
    job_dir = build_job_workspace(job_id)
    if job_dir.exists():
        shutil.rmtree(job_dir, ignore_errors=True)
    job_dir.mkdir(parents=True, exist_ok=True)
    uploads_dir = job_dir / "uploads"
    uploads_dir.mkdir(parents=True, exist_ok=True)

    manifest_files: list[dict[str, str]] = []
    for upload in uploads:
        suffix = get_lower_file_suffix(upload.original_name) or ".bin"
        stored_path = uploads_dir / f"{upload.file_key}{suffix}"
        stored_path.write_bytes(upload.content)
        manifest_files.append(
            {
                "fileKey": upload.file_key,
                "originalName": upload.original_name,
                "storedPath": str(stored_path),
            }
        )

    manifest_path = build_job_manifest_path(job_id)
    manifest_path.write_text(
        json.dumps(
            {
                "jobId": job_id,
                "importMode": import_mode,
                "files": manifest_files,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    return manifest_path


def cleanup_job_workspace(job_id: str) -> None:
    shutil.rmtree(build_job_workspace(job_id), ignore_errors=True)


def execute_data_import_job(
    engine: Engine,
    job_id: str,
    import_mode: str,
    uploads: list[UploadPayload],
) -> None:
    try:
        _set_job_status(
            engine,
            job_id,
            status=STATUS_IMPORTING,
            started_at=utcnow(),
            etl_step=None,
            etl_message="\u6b63\u5728\u6821\u9a8c\u5e76\u5199\u5165 ODS \u539f\u8868\u3002",
        )

        parsed_files = [
            _parse_upload(engine, job_id, upload)
            for upload in uploads
        ]

        inserted_file_keys: list[str] = []
        if import_mode == IMPORT_MODE_REPLACE:
            _replace_source_tables(engine, job_id, parsed_files)
            inserted_file_keys = [item.config.file_key for item in parsed_files]
        else:
            inserted_file_keys = _append_source_tables(engine, job_id, parsed_files)

        if import_mode == IMPORT_MODE_APPEND and not inserted_file_keys:
            _set_job_status(
                engine,
                job_id,
                status=STATUS_SUCCESS,
                finished_at=utcnow(),
                etl_step=None,
                etl_message="\u672a\u68c0\u6d4b\u5230\u65b0\u589e\u6570\u636e\uff0c\u5df2\u8df3\u8fc7 ETL\u3002",
                error_code=None,
                error_message=None,
            )
            return

        etl_step = "all" if import_mode == IMPORT_MODE_REPLACE else resolve_etl_start_step(
            inserted_file_keys
        )
        _set_job_status(
            engine,
            job_id,
            status=STATUS_ETL_RUNNING,
            etl_step=etl_step,
            etl_message=(
                "\u6b63\u5728\u6267\u884c\u5168\u91cf ETL \u91cd\u5efa\u3002"
                if import_mode == IMPORT_MODE_REPLACE
                else f"\u6b63\u5728\u4ece {etl_step} \u5f00\u59cb\u8fd0\u884c ETL\u3002"
            ),
        )

        if import_mode == IMPORT_MODE_REPLACE:
            run_all(validate=False)
        else:
            run_from(etl_step)

        _set_job_status(
            engine,
            job_id,
            status=STATUS_SUCCESS,
            finished_at=utcnow(),
            etl_step=etl_step,
            etl_message="\u539f\u8868\u5bfc\u5165\u6210\u529f\uff0cETL \u5df2\u6267\u884c\u5b8c\u6210\u3002",
            error_code=None,
            error_message=None,
        )
    except Exception as exc:
        _mark_job_failed(
            engine=engine,
            job_id=job_id,
            error_code="DATA_IMPORT_JOB_FAILED",
            error_message=str(exc).strip() or exc.__class__.__name__,
        )
    finally:
        cleanup_job_workspace(job_id)


def _parse_upload(
    engine: Engine,
    job_id: str,
    upload: UploadPayload,
) -> ParsedImportFile:
    config = IMPORT_FILE_CONFIGS[upload.file_key]
    raw_df = read_upload_dataframe(upload.original_name, upload.content)
    raw_df = normalize_dataframe_columns(raw_df)
    raw_df = align_upload_columns(raw_df, config)
    raw_df = drop_fully_empty_rows(raw_df)
    validate_required_columns(raw_df, config)
    prepared_df = prepare_dataframe_for_source_table(
        engine=engine,
        source_table=config.source_table,
        df=raw_df,
    )
    normalized_df = normalize_id_column(prepared_df, config)
    deduped_df, file_duplicate_count = dedupe_file_rows(normalized_df)

    _update_job_file(
        engine,
        job_id,
        config.file_key,
        status=FILE_STATUS_VALIDATED,
        row_count=len(raw_df),
        skipped_row_count=file_duplicate_count,
        message="\u6587\u4ef6\u6821\u9a8c\u901a\u8fc7\u3002",
    )

    return ParsedImportFile(
        config=config,
        dataframe=deduped_df,
        original_name=upload.original_name,
        row_count=len(raw_df),
        file_duplicate_count=file_duplicate_count,
    )


def _append_source_tables(
    engine: Engine,
    job_id: str,
    parsed_files: list[ParsedImportFile],
) -> list[str]:
    inserted_file_keys: list[str] = []

    for parsed_file in parsed_files:
        dataframe = parsed_file.dataframe
        existing_ids = fetch_existing_ids(
            engine=engine,
            table_name=parsed_file.config.source_table,
            ids=dataframe["id"].astype(int).tolist(),
        )
        insert_df = dataframe[~dataframe["id"].isin(existing_ids)].copy()
        inserted_count = int(len(insert_df))
        skipped_count = parsed_file.file_duplicate_count + (len(dataframe) - inserted_count)
        inserted_progress = 0

        _set_job_status(
            engine,
            job_id,
            status=STATUS_IMPORTING,
            etl_step=None,
            etl_message=f"\u6b63\u5728\u5199\u5165 {parsed_file.config.label} \u5230 ODS \u539f\u8868\u3002",
        )
        _update_job_file(
            engine,
            job_id,
            parsed_file.config.file_key,
            status=FILE_STATUS_IMPORTING,
            row_count=parsed_file.row_count,
            skipped_row_count=skipped_count,
            deleted_row_count=0,
            message="\u6b63\u5728\u5199\u5165 ODS \u539f\u8868\u3002",
        )

        def handle_chunk_inserted(chunk_count: int) -> None:
            nonlocal inserted_progress
            inserted_progress += int(chunk_count)
            _update_job_file(
                engine,
                job_id,
                parsed_file.config.file_key,
                status=FILE_STATUS_IMPORTING,
                row_count=parsed_file.row_count,
                inserted_row_count=inserted_progress,
                skipped_row_count=skipped_count,
                deleted_row_count=0,
                message=(
                    f"\u6b63\u5728\u5199\u5165 ODS \u539f\u8868\uff1a"
                    f"{inserted_progress}/{inserted_count}"
                ),
            )

        with engine.begin() as conn:
            append_dataframe(
                conn,
                parsed_file.config.source_table,
                insert_df,
                chunk_size=parsed_file.config.insert_chunk_size,
                on_chunk_inserted=handle_chunk_inserted,
            )

        _update_job_file(
            engine,
            job_id,
            parsed_file.config.file_key,
            status=FILE_STATUS_IMPORTED,
            row_count=parsed_file.row_count,
            inserted_row_count=inserted_count,
            skipped_row_count=skipped_count,
            deleted_row_count=0,
            message=(
                "\u672a\u68c0\u6d4b\u5230\u65b0\u589e\u6570\u636e\u3002"
                if inserted_count == 0
                else "\u8ffd\u52a0\u5bfc\u5165\u5b8c\u6210\u3002"
            ),
        )

        if inserted_count > 0:
            inserted_file_keys.append(parsed_file.config.file_key)

    return inserted_file_keys


def _replace_source_tables(
    engine: Engine,
    job_id: str,
    parsed_files: list[ParsedImportFile],
) -> None:
    parsed_file_map = {
        item.config.file_key: item
        for item in parsed_files
    }
    ordered_files = [
        parsed_file_map[file_key]
        for file_key in IMPORT_FILE_SEQUENCE
    ]

    previous_counts = {
        item.config.file_key: get_table_row_count(engine, item.config.source_table)
        for item in ordered_files
    }
    table_swap_specs = [
        build_table_swap_spec(item.config.source_table, job_id)
        for item in ordered_files
    ]

    _set_job_status(
        engine,
        job_id,
        status=STATUS_IMPORTING,
        etl_step=None,
        etl_message="\u6b63\u5728\u521b\u5efa staging \u539f\u8868\u3002",
    )
    try:
        with engine.begin() as conn:
            for item, swap_spec in zip(ordered_files, table_swap_specs, strict=True):
                recreate_staging_table(
                    conn,
                    source_table=item.config.source_table,
                    staging_table=swap_spec["staging"],
                    backup_table=swap_spec["backup"],
                )

        for index, (item, swap_spec) in enumerate(zip(ordered_files, table_swap_specs, strict=True), start=1):
            inserted_progress = 0
            _set_job_status(
                engine,
                job_id,
                status=STATUS_IMPORTING,
                etl_step=None,
                etl_message=(
                    f"\u6b63\u5728\u5199\u5165 {item.config.label} "
                    f"\uff08{index}/{len(ordered_files)}\uff09\u3002"
                ),
            )
            _update_job_file(
                engine,
                job_id,
                item.config.file_key,
                status=FILE_STATUS_IMPORTING,
                row_count=item.row_count,
                skipped_row_count=item.file_duplicate_count,
                deleted_row_count=previous_counts[item.config.file_key],
                message="\u6b63\u5728\u5199\u5165 ODS \u539f\u8868\u3002",
            )

            def handle_chunk_inserted(chunk_count: int, *, current_item: ParsedImportFile = item) -> None:
                nonlocal inserted_progress
                inserted_progress += int(chunk_count)
                _update_job_file(
                    engine,
                    job_id,
                    current_item.config.file_key,
                    status=FILE_STATUS_IMPORTING,
                    row_count=current_item.row_count,
                    inserted_row_count=inserted_progress,
                    skipped_row_count=current_item.file_duplicate_count,
                    deleted_row_count=previous_counts[current_item.config.file_key],
                    message=(
                        f"\u6b63\u5728\u5199\u5165 ODS \u539f\u8868\uff1a"
                        f"{inserted_progress}/{len(current_item.dataframe)}"
                    ),
                )

            with engine.begin() as conn:
                append_dataframe(
                    conn,
                    swap_spec["staging"],
                    item.dataframe,
                    chunk_size=item.config.insert_chunk_size,
                    on_chunk_inserted=handle_chunk_inserted,
                )

        _set_job_status(
            engine,
            job_id,
            status=STATUS_IMPORTING,
            etl_step=None,
            etl_message="\u6b63\u5728\u5c06 staging \u539f\u8868\u539f\u5b50\u5207\u6362\u5230 ODS\u3002",
        )
        with engine.begin() as conn:
            swap_staging_tables(conn, table_swap_specs)

        try:
            with engine.begin() as conn:
                drop_backup_tables(conn, table_swap_specs)
        except Exception:
            pass
    finally:
        try:
            with engine.begin() as conn:
                drop_staging_tables(conn, table_swap_specs)
        except Exception:
            pass

    for item in ordered_files:
        _update_job_file(
            engine,
            job_id,
            item.config.file_key,
            status=FILE_STATUS_IMPORTED,
            row_count=item.row_count,
            inserted_row_count=len(item.dataframe),
            skipped_row_count=item.file_duplicate_count,
            deleted_row_count=previous_counts[item.config.file_key],
            message="\u5168\u91cf\u8986\u76d6\u5b8c\u6210\u3002",
        )


def resolve_etl_start_step(file_keys: list[str]) -> str:
    start_steps = [
        IMPORT_FILE_CONFIGS[file_key].etl_step
        for file_key in file_keys
        if file_key in IMPORT_FILE_CONFIGS
    ]
    if not start_steps:
        raise DataImportQueryError(
            "\u65e0\u6cd5\u6839\u636e\u4e0a\u4f20\u6587\u4ef6\u5224\u65ad ETL \u8d77\u70b9\u3002"
        )

    return min(start_steps, key=lambda item: ETL_STEP_INDEX[item])


def read_upload_dataframe(file_name: str, content: bytes) -> pd.DataFrame:
    suffix = get_lower_file_suffix(file_name)
    if suffix == ".xlsx":
        return pd.read_excel(BytesIO(content), dtype=object, engine="openpyxl")

    parse_errors: list[str] = []
    for encoding in CSV_ENCODINGS:
        try:
            return pd.read_csv(BytesIO(content), dtype=object, encoding=encoding)
        except Exception as exc:
            parse_errors.append(f"{encoding}: {exc}")

    raise DataImportQueryError(
        f"{file_name}: \u65e0\u6cd5\u89e3\u6790 CSV \u6587\u4ef6\u3002"
    )


def normalize_dataframe_columns(df: pd.DataFrame) -> pd.DataFrame:
    next_df = df.copy()
    next_df.columns = [
        str(column_name).replace("\ufeff", "").strip()
        for column_name in next_df.columns
    ]
    if len(set(next_df.columns)) != len(list(next_df.columns)):
        raise DataImportQueryError(
            "\u4e0a\u4f20\u6587\u4ef6\u5b58\u5728\u91cd\u590d\u8868\u5934\uff0c\u8bf7\u68c0\u67e5\u540e\u91cd\u8bd5\u3002"
        )
    return next_df


def align_upload_columns(
    df: pd.DataFrame,
    config: ImportFileConfig,
) -> pd.DataFrame:
    canonical_columns = {
        column_name.lower(): column_name
        for column_name in config.required_columns
    }
    rename_map: dict[str, str] = {}
    occupied_columns = set(df.columns)
    for column_name in df.columns:
        normalized_name = str(column_name).strip().lower()
        canonical_name = canonical_columns.get(normalized_name)
        if not canonical_name or canonical_name == column_name:
            continue
        if canonical_name in occupied_columns:
            continue
        rename_map[column_name] = canonical_name
        occupied_columns.add(canonical_name)

    if not rename_map:
        return df
    return df.rename(columns=rename_map)


def drop_fully_empty_rows(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df
    return df.dropna(how="all").reset_index(drop=True)


def validate_required_columns(
    df: pd.DataFrame,
    config: ImportFileConfig,
) -> None:
    missing_columns = [
        column_name
        for column_name in config.required_columns
        if column_name not in OPTIONAL_UPLOAD_COLUMNS and column_name not in df.columns
    ]
    if missing_columns:
        raise DataImportQueryError(
            f"{config.label}: \u7f3a\u5c11\u5fc5\u586b\u5217 {missing_columns}\u3002"
        )


def normalize_id_column(
    df: pd.DataFrame,
    config: ImportFileConfig,
) -> pd.DataFrame:
    next_df = df.copy()
    raw_id_series = next_df["id"] if "id" in next_df.columns else pd.Series([None] * len(next_df))
    normalized_id_text = raw_id_series.map(stringify_cell_value)
    missing_mask = normalized_id_text.eq("")

    if bool((~missing_mask).any()):
        parsed_id = pd.to_numeric(normalized_id_text.where(~missing_mask, None), errors="coerce")
        invalid_mask = (~missing_mask) & parsed_id.isna()
        if bool(invalid_mask.any()):
            invalid_count = int(invalid_mask.sum())
            raise DataImportQueryError(
                f"\u539f\u8868 id \u5217\u5b58\u5728 {invalid_count} \u884c\u65e0\u6548\u503c\uff0c"
                "\u8bf7\u4fee\u590d\u540e\u91cd\u8bd5\u3002"
            )
        next_df.loc[~missing_mask, "id"] = parsed_id.loc[~missing_mask].astype("int64")

    if bool(missing_mask.any()):
        next_df.loc[missing_mask, "id"] = build_stable_row_ids(
            next_df.loc[missing_mask].copy(),
            config=config,
        ).tolist()

    normalized_id = pd.to_numeric(next_df["id"], errors="coerce")
    invalid_mask = normalized_id.isna()
    if bool(invalid_mask.any()):
        invalid_count = int(invalid_mask.sum())
        raise DataImportQueryError(
            f"\u539f\u8868 id \u5217\u5b58\u5728 {invalid_count} \u884c\u65e0\u6548\u503c\uff0c"
            "\u8bf7\u4fee\u590d\u540e\u91cd\u8bd5\u3002"
        )

    next_df["id"] = normalized_id.astype("int64")
    return next_df


def build_stable_row_ids(
    df: pd.DataFrame,
    *,
    config: ImportFileConfig,
) -> pd.Series:
    base_value = SYNTHETIC_ID_BASE_BY_FILE_KEY[config.file_key]
    payload_columns = [column_name for column_name in df.columns if column_name != "id"]

    generated_ids: list[int] = []
    for _, row in df[payload_columns].iterrows():
        payload = "|".join(
            f"{column_name}={stringify_cell_value(row[column_name])}"
            for column_name in payload_columns
        )
        digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
        generated_ids.append(base_value + (int(digest[:16], 16) % SYNTHETIC_ID_MOD))

    return pd.Series(generated_ids, index=df.index, dtype="int64")


def stringify_cell_value(value: Any) -> str:
    if value is None or pd.isna(value):
        return ""
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    if hasattr(value, "isoformat"):
        try:
            return str(value.isoformat())
        except Exception:
            pass
    return str(value).strip()


def dedupe_file_rows(
    df: pd.DataFrame,
) -> tuple[pd.DataFrame, int]:
    if df.empty:
        return df.copy(), 0
    deduped_df = df.drop_duplicates(subset=["id"], keep="last").copy()
    skipped_count = int(len(df) - len(deduped_df))
    return deduped_df.reset_index(drop=True), skipped_count


def prepare_dataframe_for_source_table(
    engine: Engine,
    source_table: str,
    df: pd.DataFrame,
) -> pd.DataFrame:
    column_specs = get_table_column_specs(engine, source_table)
    table_columns = [column_spec["name"] for column_spec in column_specs]
    next_df = df.copy()
    for column_name in table_columns:
        if column_name not in next_df.columns:
            next_df[column_name] = None

    next_df = next_df[table_columns].copy()
    for column_spec in column_specs:
        column_name = column_spec["name"]
        next_df[column_name] = coerce_series_for_sql_type(
            next_df[column_name],
            column_spec["type"],
        )
    next_df = next_df.where(pd.notna(next_df), None)
    return next_df


def get_table_columns(engine: Engine, table_name: str) -> list[str]:
    return [
        column_spec["name"]
        for column_spec in get_table_column_specs(engine, table_name)
    ]


def get_table_column_specs(
    engine: Engine,
    table_name: str,
) -> list[dict[str, Any]]:
    inspector = inspect(engine)
    table_names = inspector.get_table_names()
    if table_name not in table_names:
        raise DataImportDataUnavailableError(
            f"Missing source table: {table_name}",
            error_code="DATA_IMPORT_SOURCE_TABLE_MISSING",
            status_code=500,
            details={"tableName": table_name},
        )
    return list(inspector.get_columns(table_name))


def coerce_series_for_sql_type(
    series: pd.Series,
    sql_type: Any,
) -> pd.Series:
    type_name = sql_type.__class__.__name__.upper()
    if any(token in type_name for token in ("DATETIME", "TIMESTAMP")):
        return series.map(lambda value: normalize_datetime_like_value(value, mode="datetime"))
    if type_name == "DATE":
        return series.map(lambda value: normalize_datetime_like_value(value, mode="date"))
    if type_name == "TIME":
        return series.map(lambda value: normalize_datetime_like_value(value, mode="time"))
    if any(token in type_name for token in ("BIGINT", "INTEGER", "SMALLINT", "TINYINT", "MEDIUMINT")):
        return series.map(lambda value: normalize_numeric_like_value(value, mode="integer"))
    if any(token in type_name for token in ("DECIMAL", "NUMERIC")):
        return series.map(lambda value: normalize_numeric_like_value(value, mode="decimal"))
    if any(token in type_name for token in ("FLOAT", "DOUBLE", "REAL")):
        return series.map(lambda value: normalize_numeric_like_value(value, mode="float"))
    return series


def normalize_datetime_like_value(
    value: Any,
    *,
    mode: str,
) -> Any:
    if value is None or pd.isna(value):
        return None

    if isinstance(value, pd.Timestamp):
        return cast_datetime_value(value.to_pydatetime(), mode=mode)

    if hasattr(value, "to_pydatetime"):
        try:
            return cast_datetime_value(value.to_pydatetime(), mode=mode)
        except Exception:
            pass

    if isinstance(value, (int, float)) and not isinstance(value, bool):
        parsed = parse_excel_serial_datetime(float(value))
        if parsed is not None:
            return cast_datetime_value(parsed, mode=mode)

    text_value = str(value).strip()
    if not text_value:
        return None

    try:
        parsed_numeric_text = parse_excel_serial_datetime(float(text_value))
    except Exception:
        parsed_numeric_text = None
    if parsed_numeric_text is not None:
        return cast_datetime_value(parsed_numeric_text, mode=mode)

    parsed_text = pd.to_datetime(text_value, errors="coerce")
    if pd.notna(parsed_text):
        return cast_datetime_value(parsed_text.to_pydatetime(), mode=mode)

    return value


def parse_excel_serial_datetime(value: float) -> datetime | None:
    if value <= 0:
        return None
    try:
        parsed = pd.to_datetime(value, unit="D", origin="1899-12-30", errors="coerce")
    except Exception:
        return None
    if pd.isna(parsed):
        return None
    return parsed.to_pydatetime()


def cast_datetime_value(
    value: Any,
    *,
    mode: str,
) -> Any:
    if mode == "datetime":
        return value
    if mode == "date":
        if hasattr(value, "date"):
            return value.date()
        return value
    if mode == "time":
        if hasattr(value, "time"):
            return value.time()
        return value
    return value


def normalize_numeric_like_value(
    value: Any,
    *,
    mode: str,
) -> Any:
    if value is None or pd.isna(value):
        return None

    numeric_value = parse_numeric_like_value(value)
    if numeric_value is None:
        return None
    return cast_numeric_value(numeric_value, mode=mode)


def parse_numeric_like_value(value: Any) -> Decimal | None:
    if isinstance(value, bool):
        return Decimal(int(value))

    if isinstance(value, int):
        return Decimal(value)

    if isinstance(value, float):
        text_value = format(value, "f")
        if text_value.lower() in {"nan", "inf", "-inf"}:
            return None
        return parse_decimal_text(text_value)

    if isinstance(value, pd.Timestamp):
        return decimal_from_number(datetime_like_value_to_excel_number(value.to_pydatetime()))

    if hasattr(value, "to_pydatetime"):
        try:
            return decimal_from_number(
                datetime_like_value_to_excel_number(value.to_pydatetime())
            )
        except Exception:
            pass

    if isinstance(value, datetime):
        return decimal_from_number(datetime_like_value_to_excel_number(value))

    if isinstance(value, date):
        return decimal_from_number(datetime_like_value_to_excel_number(value))

    if isinstance(value, time):
        return decimal_from_number(datetime_like_value_to_excel_number(value))

    text_value = str(value).strip()
    if not text_value or set(text_value) == {"#"}:
        return None

    normalized_numeric_text = normalize_numeric_text(text_value)
    parsed_numeric = parse_decimal_text(normalized_numeric_text)
    if parsed_numeric is not None:
        return parsed_numeric

    parsed_datetime_numeric = parse_datetime_like_text_as_numeric(text_value)
    if parsed_datetime_numeric is not None:
        return parsed_datetime_numeric

    return None


def normalize_numeric_text(text_value: str) -> str:
    return (
        text_value.replace(",", "")
        .replace("，", "")
        .replace("￥", "")
        .replace("¥", "")
        .replace("%", "")
        .strip()
    )


def parse_decimal_text(text_value: str) -> Decimal | None:
    if not text_value:
        return None
    try:
        return Decimal(text_value)
    except (InvalidOperation, ValueError):
        return None


def parse_datetime_like_text_as_numeric(text_value: str) -> Decimal | None:
    for fmt in ("%H:%M:%S", "%H:%M"):
        try:
            parsed_time = datetime.strptime(text_value, fmt).time()
        except ValueError:
            continue
        return decimal_from_number(datetime_like_value_to_excel_number(parsed_time))

    parsed_text = pd.to_datetime(text_value, errors="coerce")
    if pd.notna(parsed_text):
        return decimal_from_number(
            datetime_like_value_to_excel_number(parsed_text.to_pydatetime())
        )
    return None


def datetime_like_value_to_excel_number(value: Any) -> float | None:
    if isinstance(value, time):
        return (
            value.hour * 3600
            + value.minute * 60
            + value.second
            + value.microsecond / 1_000_000
        ) / 86_400

    if isinstance(value, date) and not isinstance(value, datetime):
        value = datetime.combine(value, time.min)

    if isinstance(value, datetime):
        delta = value - datetime(1899, 12, 30)
        return delta.days + (
            delta.seconds + delta.microseconds / 1_000_000
        ) / 86_400

    return None


def decimal_from_number(value: float | None) -> Decimal | None:
    if value is None:
        return None
    return Decimal(str(value))


def cast_numeric_value(
    value: Decimal,
    *,
    mode: str,
) -> Any:
    if mode == "integer":
        return int(value)
    if mode == "float":
        return float(value)
    if mode == "decimal":
        return value
    return value


def fetch_existing_ids(
    engine: Engine,
    table_name: str,
    ids: list[int],
    *,
    chunk_size: int = 2000,
) -> set[int]:
    if not ids:
        return set()

    stmt = text(
        f"SELECT id FROM `{table_name}` WHERE id IN :ids"
    ).bindparams(bindparam("ids", expanding=True))
    existing_ids: set[int] = set()
    with engine.connect() as conn:
        for start in range(0, len(ids), chunk_size):
            chunk = ids[start:start + chunk_size]
            rows = conn.execute(stmt, {"ids": chunk}).fetchall()
            existing_ids.update(int(row[0]) for row in rows)

    return existing_ids


def append_dataframe(
    conn: Connection,
    table_name: str,
    df: pd.DataFrame,
    *,
    chunk_size: int = 1000,
    on_chunk_inserted: Callable[[int], None] | None = None,
) -> None:
    if df.empty:
        return
    total_rows = len(df)
    column_names = list(df.columns)
    statement = build_insert_statement(table_name, column_names)
    for start in range(0, total_rows, chunk_size):
        chunk_df = df.iloc[start:start + chunk_size].copy()
        try:
            conn.execute(
                statement,
                dataframe_to_records(chunk_df, column_names),
            )
        except SQLAlchemyError as exc:
            error_message = str(getattr(exc, "orig", exc)).strip() or exc.__class__.__name__
            raise DataImportQueryError(
                f"{table_name}: \u7b2c {start + 1}-{start + len(chunk_df)} \u884c\u5199\u5165\u5931\u8d25\uff0c{error_message}"
            ) from exc
        if on_chunk_inserted is not None:
            on_chunk_inserted(len(chunk_df))


def build_insert_statement(table_name: str, column_names: list[str]):
    quoted_columns = ", ".join(f"`{column_name}`" for column_name in column_names)
    bind_columns = ", ".join(f":{column_name}" for column_name in column_names)
    return text(
        f"""
        INSERT INTO `{table_name}` ({quoted_columns})
        VALUES ({bind_columns})
        """
    )


def dataframe_to_records(
    df: pd.DataFrame,
    column_names: list[str],
) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for row in df[column_names].to_dict(orient="records"):
        records.append(
            {
                column_name: normalize_sql_value(row.get(column_name))
                for column_name in column_names
            }
        )
    return records


def normalize_sql_value(value: Any) -> Any:
    if value is None or pd.isna(value):
        return None
    if isinstance(value, pd.Timestamp):
        return value.to_pydatetime()
    if hasattr(value, "item"):
        try:
            return value.item()
        except Exception:
            pass
    return value


def build_table_swap_spec(source_table: str, job_id: str) -> dict[str, str]:
    job_suffix = job_id[:8]
    return {
        "source": source_table,
        "staging": f"tmp_di_{job_suffix}_{source_table}",
        "backup": f"bak_di_{job_suffix}_{source_table}",
    }


def recreate_staging_table(
    conn: Connection,
    *,
    source_table: str,
    staging_table: str,
    backup_table: str,
) -> None:
    drop_table_if_exists(conn, staging_table)
    drop_table_if_exists(conn, backup_table)
    conn.execute(
        text(
            f"""
            CREATE TABLE `{staging_table}` LIKE `{source_table}`
            """
        )
    )


def swap_staging_tables(
    conn: Connection,
    table_swap_specs: list[dict[str, str]],
) -> None:
    rename_pairs: list[str] = []
    for swap_spec in table_swap_specs:
        rename_pairs.append(
            f"`{swap_spec['source']}` TO `{swap_spec['backup']}`"
        )
        rename_pairs.append(
            f"`{swap_spec['staging']}` TO `{swap_spec['source']}`"
        )

    conn.execute(
        text(
            f"""
            RENAME TABLE {", ".join(rename_pairs)}
            """
        )
    )


def drop_staging_tables(
    conn: Connection,
    table_swap_specs: list[dict[str, str]],
) -> None:
    for swap_spec in table_swap_specs:
        drop_table_if_exists(conn, swap_spec["staging"])


def drop_backup_tables(
    conn: Connection,
    table_swap_specs: list[dict[str, str]],
) -> None:
    for swap_spec in table_swap_specs:
        drop_table_if_exists(conn, swap_spec["backup"])


def drop_table_if_exists(conn: Connection, table_name: str) -> None:
    conn.execute(
        text(
            f"""
            DROP TABLE IF EXISTS `{table_name}`
            """
        )
    )


def get_table_row_count(engine: Engine, table_name: str) -> int:
    with engine.connect() as conn:
        row = conn.execute(
            text(f"SELECT COUNT(*) AS row_count FROM `{table_name}`")
        ).mappings().one()
    return int(row["row_count"] or 0)


def _set_job_status(
    engine: Engine,
    job_id: str,
    *,
    status: str,
    started_at: datetime | None = None,
    finished_at: datetime | None = None,
    etl_step: str | None = None,
    etl_message: str | None = None,
    error_code: str | None = None,
    error_message: str | None = None,
) -> None:
    payload: dict[str, Any] = {
        "job_id": job_id,
        "status": status,
    }
    assignments = [
        "status = :status",
    ]
    if started_at is not None:
        assignments.append("started_at = :started_at")
        payload["started_at"] = started_at
    if finished_at is not None:
        assignments.append("finished_at = :finished_at")
        payload["finished_at"] = finished_at
    if etl_step is not None:
        assignments.append("etl_step = :etl_step")
        payload["etl_step"] = etl_step
    if etl_message is not None:
        assignments.append("etl_message = :etl_message")
        payload["etl_message"] = etl_message
    if error_code is None:
        assignments.append("error_code = NULL")
    else:
        assignments.append("error_code = :error_code")
        payload["error_code"] = error_code
    if error_message is None:
        assignments.append("error_message = NULL")
    else:
        assignments.append("error_message = :error_message")
        payload["error_message"] = error_message

    with engine.begin() as conn:
        conn.execute(
            text(
                f"""
                UPDATE `{JOB_TABLE}`
                SET {", ".join(assignments)}
                WHERE job_id = :job_id
                """
            ),
            payload,
        )


def _update_job_file(
    engine: Engine,
    job_id: str,
    file_key: str,
    *,
    status: str,
    row_count: int | None = None,
    inserted_row_count: int | None = None,
    skipped_row_count: int | None = None,
    deleted_row_count: int | None = None,
    message: str | None = None,
) -> None:
    payload: dict[str, Any] = {
        "job_id": job_id,
        "file_key": file_key,
        "status": status,
        "updated_at": utcnow(),
    }
    assignments = [
        "status = :status",
        "updated_at = :updated_at",
    ]
    if row_count is not None:
        assignments.append("row_count = :row_count")
        payload["row_count"] = int(row_count)
    if inserted_row_count is not None:
        assignments.append("inserted_row_count = :inserted_row_count")
        payload["inserted_row_count"] = int(inserted_row_count)
    if skipped_row_count is not None:
        assignments.append("skipped_row_count = :skipped_row_count")
        payload["skipped_row_count"] = int(skipped_row_count)
    if deleted_row_count is not None:
        assignments.append("deleted_row_count = :deleted_row_count")
        payload["deleted_row_count"] = int(deleted_row_count)
    if message is not None:
        assignments.append("message = :message")
        payload["message"] = message

    with engine.begin() as conn:
        conn.execute(
            text(
                f"""
                UPDATE `{JOB_FILE_TABLE}`
                SET {", ".join(assignments)}
                WHERE job_id = :job_id
                  AND file_key = :file_key
                """
            ),
            payload,
        )


def _mark_job_files_failed(
    engine: Engine,
    job_id: str,
    *,
    message: str,
) -> None:
    with engine.begin() as conn:
        conn.execute(
            text(
                f"""
                UPDATE `{JOB_FILE_TABLE}`
                SET
                  status = :status,
                  message = :message,
                  updated_at = :updated_at
                WHERE job_id = :job_id
                  AND status IN :statuses
                """
            ).bindparams(bindparam("statuses", expanding=True)),
            {
                "job_id": job_id,
                "status": FILE_STATUS_FAILED,
                "message": message,
                "updated_at": utcnow(),
                "statuses": [
                    FILE_STATUS_PENDING,
                    FILE_STATUS_VALIDATED,
                    FILE_STATUS_IMPORTING,
                ],
            },
        )


def _mark_job_failed(
    engine: Engine,
    job_id: str,
    *,
    error_code: str,
    error_message: str,
) -> None:
    _set_job_status(
        engine,
        job_id,
        status=STATUS_FAILED,
        finished_at=utcnow(),
        etl_message=None,
        error_code=error_code,
        error_message=error_message,
    )
    _mark_job_files_failed(
        engine,
        job_id,
        message=error_message,
    )


def get_lower_file_suffix(file_name: str) -> str:
    file_name = file_name.strip().lower()
    if "." not in file_name:
        return ""
    return file_name[file_name.rfind("."):]


def serialize_value(value: Any) -> Any:
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return value


def utcnow() -> datetime:
    return datetime.utcnow()
