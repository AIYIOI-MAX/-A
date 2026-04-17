from __future__ import annotations

from math import ceil
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.build_overview_read_models import (
    GROUP_CONCAT_SEPARATOR,
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
)
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.feature_page_utils import (
    ALL_FILTER_VALUE,
    ensure_tables_available,
    normalize_filter_value,
    normalize_optional_text,
    serialize_value,
)


PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE = "page_material_manual_classification"
MATERIAL_LIBRARY_REQUIRED_TABLES = [
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
    PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE,
]
MATERIAL_LIBRARY_ERROR_MESSAGE = "素材分类数据暂时不可用，请先检查读模型和维护表。"
VALID_MAINTENANCE_STATUS = {ALL_FILTER_VALUE, "maintained", "unmaintained"}


def _execute_sql_mappings(
    engine: Engine,
    query: str,
    params: dict[str, Any],
) -> list[dict[str, Any]]:
    try:
        with engine.connect() as conn:
            rows = conn.execute(text(query), params).mappings().all()
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            MATERIAL_LIBRARY_ERROR_MESSAGE,
            error_code="MATERIAL_LIBRARY_SQL_QUERY_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    return [dict(row) for row in rows]


def _split_snapshot_values(value: Any) -> list[str]:
    normalized = normalize_optional_text(value)
    if not normalized:
        return []

    return [item.strip() for item in normalized.split(GROUP_CONCAT_SEPARATOR) if item.strip()]


def _normalize_maintenance_status(value: str | None) -> str:
    normalized = normalize_filter_value(value)
    if normalized not in VALID_MAINTENANCE_STATUS:
        raise FeatureQueryError(
            "maintenanceStatus must be one of: all, maintained, unmaintained."
        )
    return normalized


def _build_material_library_row(row: dict[str, Any]) -> dict[str, Any]:
    type_names = _split_snapshot_values(row.get("typeNameList"))
    module_names = _split_snapshot_values(row.get("moduleNameList"))
    manual_type = normalize_optional_text(row.get("manualType"))

    return {
        "canonicalMaterialName": row.get("canonicalMaterialName") or "",
        "primaryMaterialName": row.get("primaryMaterialName") or row.get("canonicalMaterialName") or "",
        "materialIdCount": int(row.get("historicalMaterialIdCount") or 0),
        "typeName": " / ".join(type_names),
        "moduleName": " / ".join(module_names),
        "typeNames": type_names,
        "moduleNames": module_names,
        "firstOnlineDate": serialize_value(row.get("firstOnlineDate")),
        "lastOnlineDate": serialize_value(row.get("lastOnlineDate")),
        "editorName": normalize_optional_text(row.get("editorName")) or "",
        "copywriterName": normalize_optional_text(row.get("copywriterName")) or "",
        "manualType": manual_type or "",
        "remark": normalize_optional_text(row.get("remark")) or "",
        "updatedAt": serialize_value(row.get("updatedAt")),
        "maintenanceStatus": "maintained" if manual_type else "unmaintained",
    }


def _row_matches_filters(
    row: dict[str, Any],
    *,
    selected_type: str,
    selected_module: str,
    maintenance_status: str,
) -> bool:
    if selected_type != ALL_FILTER_VALUE and selected_type not in row["typeNames"]:
        return False

    if selected_module != ALL_FILTER_VALUE and selected_module not in row["moduleNames"]:
        return False

    if maintenance_status != ALL_FILTER_VALUE and maintenance_status != row["maintenanceStatus"]:
        return False

    return True


def _build_filter_options(items: list[dict[str, Any]]) -> dict[str, list[dict[str, str]]]:
    type_values = sorted({value for item in items for value in item["typeNames"]})
    module_values = sorted({value for item in items for value in item["moduleNames"]})

    return {
        "typeOptions": [{"value": ALL_FILTER_VALUE, "label": "全部"}]
        + [{"value": value, "label": value} for value in type_values],
        "moduleOptions": [{"value": ALL_FILTER_VALUE, "label": "全部"}]
        + [{"value": value, "label": value} for value in module_values],
        "maintenanceStatusOptions": [
            {"value": ALL_FILTER_VALUE, "label": "全部"},
            {"value": "maintained", "label": "已维护"},
            {"value": "unmaintained", "label": "未维护"},
        ],
    }


def get_material_library_materials(
    engine: Engine,
    *,
    keyword: str | None = None,
    selected_type: str = ALL_FILTER_VALUE,
    selected_module: str = ALL_FILTER_VALUE,
    maintenance_status: str = ALL_FILTER_VALUE,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    ensure_tables_available(
        engine,
        MATERIAL_LIBRARY_REQUIRED_TABLES,
        message=MATERIAL_LIBRARY_ERROR_MESSAGE,
        error_code="MATERIAL_LIBRARY_TABLES_MISSING",
    )

    if page < 1:
        raise FeatureQueryError("page must be greater than or equal to 1.")
    if page_size < 1 or page_size > 200:
        raise FeatureQueryError("pageSize must be between 1 and 200.")

    normalized_keyword = normalize_optional_text(keyword)
    normalized_type = normalize_filter_value(selected_type)
    normalized_module = normalize_filter_value(selected_module)
    normalized_status = _normalize_maintenance_status(maintenance_status)

    query = f"""
        SELECT
            snapshot.canonicalMaterialName,
            snapshot.primaryMaterialName,
            snapshot.rawMaterialNameList,
            snapshot.materialIdList,
            snapshot.typeNameList,
            snapshot.moduleNameList,
            snapshot.firstOnlineDate,
            snapshot.lastOnlineDate,
            snapshot.historicalMaterialIdCount,
            manual.editorName,
            manual.copywriterName,
            manual.manualType,
            manual.remark,
            manual.updatedAt
        FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE} snapshot
        LEFT JOIN {PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE} manual
          ON manual.canonicalMaterialName = snapshot.canonicalMaterialName
        WHERE 1 = 1
    """
    params: dict[str, Any] = {}

    if normalized_keyword:
        query += """
          AND (
              LOWER(COALESCE(snapshot.canonicalMaterialName, '')) LIKE :keyword
              OR LOWER(COALESCE(snapshot.primaryMaterialName, '')) LIKE :keyword
              OR LOWER(COALESCE(snapshot.rawMaterialNameList, '')) LIKE :keyword
              OR LOWER(COALESCE(snapshot.materialIdList, '')) LIKE :keyword
          )
        """
        params["keyword"] = f"%{normalized_keyword.lower()}%"

    query += """
        ORDER BY
            snapshot.lastOnlineDate DESC,
            snapshot.firstOnlineDate DESC,
            snapshot.canonicalMaterialName ASC
    """

    all_rows = [_build_material_library_row(row) for row in _execute_sql_mappings(engine, query, params)]
    filtered_rows = [
        row
        for row in all_rows
        if _row_matches_filters(
            row,
            selected_type=normalized_type,
            selected_module=normalized_module,
            maintenance_status=normalized_status,
        )
    ]

    total = len(filtered_rows)
    page_count = max(1, ceil(total / page_size)) if total else 1
    current_page = min(page, page_count)
    start_index = (current_page - 1) * page_size
    page_items = filtered_rows[start_index : start_index + page_size]

    return {
        "items": page_items,
        "pagination": {
            "page": current_page,
            "pageSize": page_size,
            "total": total,
            "pageCount": page_count,
        },
        "filterOptions": _build_filter_options(all_rows),
    }


def _get_snapshot_material(
    engine: Engine,
    canonical_material_name: str,
) -> dict[str, Any]:
    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT canonicalMaterialName, primaryMaterialName
        FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE}
        WHERE canonicalMaterialName = :canonicalMaterialName
        """,
        {"canonicalMaterialName": canonical_material_name},
    )
    if not rows:
        raise FeatureQueryError("canonicalMaterialName does not exist in material snapshot.")
    return rows[0]


def upsert_material_classification(
    engine: Engine,
    payload: dict[str, Any],
) -> dict[str, Any]:
    ensure_tables_available(
        engine,
        MATERIAL_LIBRARY_REQUIRED_TABLES,
        message=MATERIAL_LIBRARY_ERROR_MESSAGE,
        error_code="MATERIAL_LIBRARY_TABLES_MISSING",
    )

    canonical_material_name = normalize_optional_text(payload.get("canonicalMaterialName"))
    if not canonical_material_name:
        raise FeatureQueryError("canonicalMaterialName is required.")

    snapshot_row = _get_snapshot_material(engine, canonical_material_name)
    primary_material_name = normalize_optional_text(payload.get("primaryMaterialName")) or (
        snapshot_row.get("primaryMaterialName") or canonical_material_name
    )

    params = {
        "canonicalMaterialName": canonical_material_name,
        "primaryMaterialName": primary_material_name,
        "editorName": normalize_optional_text(payload.get("editorName")),
        "copywriterName": normalize_optional_text(payload.get("copywriterName")),
        "manualType": normalize_optional_text(payload.get("manualType")),
        "remark": normalize_optional_text(payload.get("remark")),
    }

    statement = text(
        f"""
        INSERT INTO {PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE} (
            canonicalMaterialName,
            primaryMaterialName,
            editorName,
            copywriterName,
            manualType,
            remark
        ) VALUES (
            :canonicalMaterialName,
            :primaryMaterialName,
            :editorName,
            :copywriterName,
            :manualType,
            :remark
        )
        ON DUPLICATE KEY UPDATE
            primaryMaterialName = VALUES(primaryMaterialName),
            editorName = VALUES(editorName),
            copywriterName = VALUES(copywriterName),
            manualType = VALUES(manualType),
            remark = VALUES(remark),
            updatedAt = CURRENT_TIMESTAMP
        """
    )

    try:
        with engine.begin() as conn:
            conn.execute(statement, params)
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            "素材分类保存失败，请稍后重试。",
            error_code="MATERIAL_LIBRARY_UPSERT_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    return {
        "canonicalMaterialName": canonical_material_name,
        "saved": True,
    }


def batch_upsert_material_classification(
    engine: Engine,
    items: list[dict[str, Any]],
) -> dict[str, Any]:
    if not isinstance(items, list) or not items:
        raise FeatureQueryError("items must be a non-empty array.")

    results = [upsert_material_classification(engine, item) for item in items]
    return {
        "count": len(results),
        "items": results,
    }
