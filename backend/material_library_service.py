from __future__ import annotations

from calendar import monthrange
from datetime import date
from typing import Any

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.build_overview_read_models import (
    GROUP_CONCAT_SEPARATOR,
    PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
)
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.feature_page_utils import (
    ALL_FILTER_VALUE,
    ensure_tables_available,
    normalize_filter_value,
    normalize_optional_text,
    parse_target_month,
    serialize_value,
)
from backend.overview_query_service import build_historical_summary, derive_metric_bundle


PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE = "page_material_manual_classification"
MATERIAL_LIBRARY_READ_REQUIRED_TABLES = [
    PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
]
MATERIAL_LIBRARY_WRITE_REQUIRED_TABLES = [PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE]
MATERIAL_LIBRARY_ERROR_MESSAGE = "素材类型分析数据暂时不可用，请先检查读模型和维护表。"
UNCLASSIFIED_TYPE_LABEL = "未分类"
UNKNOWN_MODULE_LABEL = "未分模块"
MATERIAL_LIBRARY_MANUAL_TABLE_DDL = f"""
CREATE TABLE IF NOT EXISTS `{PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE}` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `canonicalMaterialName` VARCHAR(512) NOT NULL,
  `primaryMaterialName` VARCHAR(512) NULL,
  `editorName` VARCHAR(255) NULL,
  `copywriterName` VARCHAR(255) NULL,
  `manualType` VARCHAR(255) NULL,
  `remark` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_material_manual_classification_material` (`canonicalMaterialName`),
  KEY `idx_material_manual_classification_updated_at` (`updatedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""
BASE_METRIC_FIELDS = [
    "spend",
    "impressions",
    "clicks",
    "fans",
    "play3s",
    "play5s",
    "play50Percent",
    "completedPlay",
    "messageEntry",
    "messageOpen",
    "messageLead",
    "formSubmit",
    "groupBuyingLead",
    "phone400",
    "orders",
    "newLead",
    "validLead",
    "duplicateLead",
    "invalidLead",
    "profileCreate",
    "addV",
    "firstVisit",
    "repeatVisit",
    "firstDeal",
    "repeatDeal",
    "newRevenue",
    "firstRevenue",
    "repeatRevenue",
]
TREND_META_KEYS = {
    "actualOnlineDays",
    "historicalPlanCount",
    "materialIdCount",
    "overallRating",
    "overallReason",
}
MANUAL_TABLE_REQUIRED_COLUMNS_SQL = {
    "canonicalMaterialName": "`canonicalMaterialName` VARCHAR(512) NOT NULL",
    "primaryMaterialName": "`primaryMaterialName` VARCHAR(512) NULL",
    "editorName": "`editorName` VARCHAR(255) NULL",
    "copywriterName": "`copywriterName` VARCHAR(255) NULL",
    "manualType": "`manualType` VARCHAR(255) NULL",
    "remark": "`remark` TEXT NULL",
    "createdAt": "`createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP",
    "updatedAt": "`updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
}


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


def _ensure_material_library_manual_table(engine: Engine) -> None:
    try:
        with engine.begin() as conn:
            conn.execute(text(MATERIAL_LIBRARY_MANUAL_TABLE_DDL))
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            MATERIAL_LIBRARY_ERROR_MESSAGE,
            error_code="MATERIAL_LIBRARY_MANUAL_TABLE_INIT_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    existing_columns = _get_table_column_names(engine, PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE)
    missing_columns = [
        column_name
        for column_name in MANUAL_TABLE_REQUIRED_COLUMNS_SQL
        if column_name not in existing_columns
    ]
    if not missing_columns:
        return

    try:
        with engine.begin() as conn:
            for column_name in missing_columns:
                conn.execute(
                    text(
                        f"""
                        ALTER TABLE `{PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE}`
                        ADD COLUMN {MANUAL_TABLE_REQUIRED_COLUMNS_SQL[column_name]}
                        """
                    )
                )
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            MATERIAL_LIBRARY_ERROR_MESSAGE,
            error_code="MATERIAL_LIBRARY_MANUAL_TABLE_MIGRATION_FAILED",
            details={
                "databaseError": str(exc),
                "missingColumns": missing_columns,
            },
        ) from exc


def _get_table_column_names(engine: Engine, table_name: str) -> set[str]:
    try:
        return {
            str(column_spec.get("name"))
            for column_spec in inspect(engine).get_columns(table_name)
            if column_spec.get("name")
        }
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            MATERIAL_LIBRARY_ERROR_MESSAGE,
            error_code="MATERIAL_LIBRARY_SCHEMA_INSPECTION_FAILED",
            details={"databaseError": str(exc), "tableName": table_name},
        ) from exc


def _ensure_required_columns(
    *,
    table_name: str,
    available_columns: set[str],
    required_columns: list[str],
) -> None:
    missing_columns = [
        column_name for column_name in required_columns if column_name not in available_columns
    ]
    if missing_columns:
        raise FeatureDataUnavailableError(
            MATERIAL_LIBRARY_ERROR_MESSAGE,
            error_code="MATERIAL_LIBRARY_REQUIRED_COLUMNS_MISSING",
            details={
                "tableName": table_name,
                "missingColumns": missing_columns,
            },
        )


def _split_snapshot_values(value: Any) -> list[str]:
    normalized = normalize_optional_text(value)
    if not normalized:
        return []

    return [item.strip() for item in normalized.split(GROUP_CONCAT_SEPARATOR) if item.strip()]


def _month_order(month_value: str) -> int:
    year, month = month_value.split("-")
    return int(year) * 12 + int(month)


def _shift_month(month_value: str, delta: int) -> str:
    year, month = month_value.split("-")
    total_month = int(year) * 12 + (int(month) - 1) + delta
    next_year = total_month // 12
    next_month = total_month % 12 + 1
    return f"{next_year:04d}-{next_month:02d}"


def _list_months(start_month: str, end_month: str) -> list[str]:
    if _month_order(start_month) > _month_order(end_month):
        return []

    months: list[str] = []
    current = start_month
    while _month_order(current) <= _month_order(end_month):
        months.append(current)
        current = _shift_month(current, 1)
    return months


def _month_date_range(month_value: str) -> tuple[date, date]:
    normalized_month = parse_target_month(month_value, "month")
    year, month = normalized_month.split("-")
    year_value = int(year)
    month_value_int = int(month)
    return (
        date(year_value, month_value_int, 1),
        date(year_value, month_value_int, monthrange(year_value, month_value_int)[1]),
    )


def _coerce_float(value: Any) -> float:
    if value is None:
        return 0.0
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _new_base_metric_map() -> dict[str, float]:
    return {field: 0.0 for field in BASE_METRIC_FIELDS}


def _new_month_metric_map(months: list[str]) -> dict[str, dict[str, float]]:
    return {month: _new_base_metric_map() for month in months}


def _merge_base_metrics(target: dict[str, float], source: dict[str, float]) -> None:
    for field in BASE_METRIC_FIELDS:
        target[field] += source.get(field, 0.0)


def _base_metrics_from_row(row: dict[str, Any]) -> dict[str, float]:
    return {field: _coerce_float(row.get(field)) for field in BASE_METRIC_FIELDS}


def _derive_metrics(base_metrics: dict[str, float]) -> dict[str, float]:
    return derive_metric_bundle(
        spend=base_metrics["spend"],
        impressions=base_metrics["impressions"],
        clicks=base_metrics["clicks"],
        fans=base_metrics["fans"],
        play_3s=base_metrics["play3s"],
        play_5s=base_metrics["play5s"],
        play_50_percent=base_metrics["play50Percent"],
        completed_play=base_metrics["completedPlay"],
        message_entry=base_metrics["messageEntry"],
        message_open=base_metrics["messageOpen"],
        message_lead=base_metrics["messageLead"],
        form_submit=base_metrics["formSubmit"],
        group_buying_lead=base_metrics["groupBuyingLead"],
        phone_400=base_metrics["phone400"],
        orders=base_metrics["orders"],
        new_lead=base_metrics["newLead"],
        valid_lead=base_metrics["validLead"],
        duplicate_lead=base_metrics["duplicateLead"],
        invalid_lead=base_metrics["invalidLead"],
        profile_create=base_metrics["profileCreate"],
        add_v=base_metrics["addV"],
        first_visit=base_metrics["firstVisit"],
        repeat_visit=base_metrics["repeatVisit"],
        first_deal=base_metrics["firstDeal"],
        repeat_deal=base_metrics["repeatDeal"],
        new_revenue=base_metrics["newRevenue"],
        first_revenue=base_metrics["firstRevenue"],
        repeat_revenue=base_metrics["repeatRevenue"],
    )


def _serialize_metric_snapshot(metrics: dict[str, float]) -> dict[str, Any]:
    snapshot = build_historical_summary(
        metrics,
        actual_online_days=0,
        historical_plan_count=0,
        historical_material_id_count=0,
    )
    return {
        key: value
        for key, value in snapshot.items()
        if key not in TREND_META_KEYS
    }


def _serialize_metric_summary(
    base_metrics: dict[str, float],
    *,
    actual_online_days: int = 0,
    historical_plan_count: int = 0,
    historical_material_id_count: int = 0,
) -> dict[str, Any]:
    metrics = _derive_metrics(base_metrics)
    return build_historical_summary(
        metrics,
        actual_online_days=actual_online_days,
        historical_plan_count=historical_plan_count,
        historical_material_id_count=historical_material_id_count,
    )


def _build_monthly_metric_payloads(
    monthly_base_metrics: dict[str, dict[str, float]],
    months: list[str],
) -> list[dict[str, Any]]:
    payloads: list[dict[str, Any]] = []
    for month in months:
        payloads.append(
            {
                "month": month,
                "metrics": _serialize_metric_snapshot(_derive_metrics(monthly_base_metrics[month])),
            }
        )
    return payloads


def _fetch_month_bounds(
    engine: Engine,
    *,
    selected_module: str,
) -> tuple[str | None, str | None]:
    daily_fact_columns = _get_table_column_names(engine, PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE)
    _ensure_required_columns(
        table_name=PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
        available_columns=daily_fact_columns,
        required_columns=["statDay", "canonicalMaterialName"],
    )
    module_expression = (
        "COALESCE(NULLIF(moduleName, ''), :unknownModuleLabel)"
        if "moduleName" in daily_fact_columns
        else ":unknownModuleLabel"
    )
    query = f"""
        SELECT
            MIN(statDay) AS minStatDay,
            MAX(statDay) AS maxStatDay
        FROM {PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE}
        WHERE canonicalMaterialName IS NOT NULL
          AND canonicalMaterialName <> ''
    """
    params: dict[str, Any] = {"unknownModuleLabel": UNKNOWN_MODULE_LABEL}
    if selected_module != ALL_FILTER_VALUE and "moduleName" in daily_fact_columns:
        query += f" AND {module_expression} = :selectedModule"
        params["selectedModule"] = selected_module

    rows = _execute_sql_mappings(engine, query, params)
    row = rows[0] if rows else {}
    min_stat_day = row.get("minStatDay")
    max_stat_day = row.get("maxStatDay")

    min_month = serialize_value(min_stat_day)[:7] if min_stat_day else None
    max_month = serialize_value(max_stat_day)[:7] if max_stat_day else None
    return min_month, max_month


def _resolve_month_window(
    engine: Engine,
    *,
    start_month: str | None,
    end_month: str | None,
    selected_module: str,
) -> dict[str, Any]:
    available_start_month, available_end_month = _fetch_month_bounds(
        engine,
        selected_module=selected_module,
    )

    if available_end_month:
        resolved_end_month = parse_target_month(end_month or available_end_month, "endMonth")
        if _month_order(resolved_end_month) > _month_order(available_end_month):
            resolved_end_month = available_end_month

        resolved_start_month = parse_target_month(
            start_month or _shift_month(resolved_end_month, -5),
            "startMonth",
        )
        if available_start_month and _month_order(resolved_start_month) < _month_order(available_start_month):
            resolved_start_month = available_start_month
        if _month_order(resolved_start_month) > _month_order(resolved_end_month):
            resolved_start_month = _shift_month(resolved_end_month, -5)
            if available_start_month and _month_order(resolved_start_month) < _month_order(available_start_month):
                resolved_start_month = available_start_month
    else:
        fallback_month = parse_target_month(
            end_month or start_month or date.today().strftime("%Y-%m"),
            "endMonth",
        )
        resolved_end_month = fallback_month
        resolved_start_month = parse_target_month(
            start_month or _shift_month(fallback_month, -5),
            "startMonth",
        )
        if _month_order(resolved_start_month) > _month_order(resolved_end_month):
            raise FeatureQueryError("startMonth must be less than or equal to endMonth.")

    if _month_order(resolved_start_month) > _month_order(resolved_end_month):
        raise FeatureQueryError("startMonth must be less than or equal to endMonth.")

    start_date, _ = _month_date_range(resolved_start_month)
    _, end_date = _month_date_range(resolved_end_month)

    return {
        "availableStartMonth": available_start_month,
        "availableEndMonth": available_end_month,
        "startMonth": resolved_start_month,
        "endMonth": resolved_end_month,
        "months": _list_months(resolved_start_month, resolved_end_month),
        "startDate": start_date,
        "endDate": end_date,
    }


def _fetch_module_options(
    engine: Engine,
    *,
    start_date: date,
    end_date: date,
) -> list[dict[str, str]]:
    daily_fact_columns = _get_table_column_names(engine, PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE)
    _ensure_required_columns(
        table_name=PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
        available_columns=daily_fact_columns,
        required_columns=["statDay", "canonicalMaterialName"],
    )
    if "moduleName" not in daily_fact_columns:
        return [
            {"value": ALL_FILTER_VALUE, "label": "全部"},
            {"value": UNKNOWN_MODULE_LABEL, "label": UNKNOWN_MODULE_LABEL},
        ]

    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT DISTINCT
            COALESCE(NULLIF(moduleName, ''), :unknownModuleLabel) AS moduleName
        FROM {PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE}
        WHERE statDay BETWEEN :startDate AND :endDate
          AND canonicalMaterialName IS NOT NULL
          AND canonicalMaterialName <> ''
        ORDER BY moduleName ASC
        """,
        {
            "startDate": start_date,
            "endDate": end_date,
            "unknownModuleLabel": UNKNOWN_MODULE_LABEL,
        },
    )

    return [{"value": ALL_FILTER_VALUE, "label": "全部"}] + [
        {
            "value": str(row.get("moduleName") or UNKNOWN_MODULE_LABEL),
            "label": str(row.get("moduleName") or UNKNOWN_MODULE_LABEL),
        }
        for row in rows
    ]


def _fetch_material_metadata(engine: Engine) -> dict[str, dict[str, Any]]:
    snapshot_columns = _get_table_column_names(engine, PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE)
    manual_columns = _get_table_column_names(engine, PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE)
    _ensure_required_columns(
        table_name=PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
        available_columns=snapshot_columns,
        required_columns=["canonicalMaterialName"],
    )
    select_parts = [
        "snapshot.canonicalMaterialName AS canonicalMaterialName",
        (
            "snapshot.primaryMaterialName AS primaryMaterialName"
            if "primaryMaterialName" in snapshot_columns
            else "snapshot.canonicalMaterialName AS primaryMaterialName"
        ),
        (
            "snapshot.typeNameList AS typeNameList"
            if "typeNameList" in snapshot_columns
            else "NULL AS typeNameList"
        ),
        (
            "snapshot.moduleNameList AS moduleNameList"
            if "moduleNameList" in snapshot_columns
            else "NULL AS moduleNameList"
        ),
        (
            "snapshot.firstOnlineDate AS firstOnlineDate"
            if "firstOnlineDate" in snapshot_columns
            else "NULL AS firstOnlineDate"
        ),
        (
            "snapshot.lastOnlineDate AS lastOnlineDate"
            if "lastOnlineDate" in snapshot_columns
            else "NULL AS lastOnlineDate"
        ),
        (
            "snapshot.actualOnlineDays AS actualOnlineDays"
            if "actualOnlineDays" in snapshot_columns
            else "0 AS actualOnlineDays"
        ),
        (
            "snapshot.historicalPlanCount AS historicalPlanCount"
            if "historicalPlanCount" in snapshot_columns
            else "0 AS historicalPlanCount"
        ),
        (
            "snapshot.historicalMaterialIdCount AS historicalMaterialIdCount"
            if "historicalMaterialIdCount" in snapshot_columns
            else "0 AS historicalMaterialIdCount"
        ),
        (
            "classification.editorName AS editorName"
            if "editorName" in manual_columns
            else "NULL AS editorName"
        ),
        (
            "classification.copywriterName AS copywriterName"
            if "copywriterName" in manual_columns
            else "NULL AS copywriterName"
        ),
        (
            "classification.manualType AS manualType"
            if "manualType" in manual_columns
            else "NULL AS manualType"
        ),
        (
            "classification.remark AS remark"
            if "remark" in manual_columns
            else "NULL AS remark"
        ),
        (
            "classification.updatedAt AS updatedAt"
            if "updatedAt" in manual_columns
            else "NULL AS updatedAt"
        ),
    ]
    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            {", ".join(select_parts)}
        FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE} snapshot
        LEFT JOIN {PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE} classification
          ON classification.canonicalMaterialName = snapshot.canonicalMaterialName
        """,
        {},
    )

    metadata_map: dict[str, dict[str, Any]] = {}
    for row in rows:
        canonical_material_name = normalize_optional_text(row.get("canonicalMaterialName"))
        if not canonical_material_name:
            continue

        raw_type_names = _split_snapshot_values(row.get("typeNameList"))
        raw_module_names = _split_snapshot_values(row.get("moduleNameList"))
        manual_type = normalize_optional_text(row.get("manualType")) or ""

        metadata_map[canonical_material_name] = {
            "canonicalMaterialName": canonical_material_name,
            "primaryMaterialName": row.get("primaryMaterialName") or canonical_material_name,
            "rawTypeName": " / ".join(raw_type_names),
            "rawModuleName": " / ".join(raw_module_names),
            "firstOnlineDate": serialize_value(row.get("firstOnlineDate")),
            "lastOnlineDate": serialize_value(row.get("lastOnlineDate")),
            "actualOnlineDays": int(row.get("actualOnlineDays") or 0),
            "historicalPlanCount": int(row.get("historicalPlanCount") or 0),
            "materialIdCount": int(row.get("historicalMaterialIdCount") or 0),
            "editorName": normalize_optional_text(row.get("editorName")) or "",
            "copywriterName": normalize_optional_text(row.get("copywriterName")) or "",
            "manualType": manual_type,
            "remark": normalize_optional_text(row.get("remark")) or "",
            "updatedAt": serialize_value(row.get("updatedAt")),
            "isUnclassified": not bool(manual_type),
        }

    return metadata_map


def _build_filter_option_payloads(
    values: set[str],
    *,
    selected_value: str,
) -> list[dict[str, str]]:
    normalized_values = sorted({value.strip() for value in values if value and value.strip()})
    if selected_value != ALL_FILTER_VALUE and selected_value not in normalized_values:
        normalized_values.append(selected_value)
        normalized_values.sort()

    return [{"value": ALL_FILTER_VALUE, "label": "全部"}] + [
        {"value": value, "label": value}
        for value in normalized_values
    ]


def _fetch_monthly_video_metrics(
    engine: Engine,
    *,
    start_date: date,
    end_date: date,
    selected_module: str,
) -> list[dict[str, Any]]:
    daily_fact_columns = _get_table_column_names(engine, PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE)
    _ensure_required_columns(
        table_name=PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
        available_columns=daily_fact_columns,
        required_columns=["statDay", "canonicalMaterialName"],
    )
    module_expression = (
        "COALESCE(NULLIF(moduleName, ''), :unknownModuleLabel)"
        if "moduleName" in daily_fact_columns
        else ":unknownModuleLabel"
    )
    metric_select_sql = ",\n            ".join(
        (
            f"SUM({field}) AS {field}"
            if field in daily_fact_columns
            else f"0 AS {field}"
        )
        for field in BASE_METRIC_FIELDS
    )
    query = f"""
        SELECT
            DATE_FORMAT(statDay, '%Y-%m') AS statMonth,
            {module_expression} AS moduleName,
            canonicalMaterialName,
            {(
                "MAX(primaryMaterialName) AS primaryMaterialName"
                if "primaryMaterialName" in daily_fact_columns
                else "MAX(canonicalMaterialName) AS primaryMaterialName"
            )},
            {metric_select_sql}
        FROM {PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE}
        WHERE statDay BETWEEN :startDate AND :endDate
          AND canonicalMaterialName IS NOT NULL
          AND canonicalMaterialName <> ''
    """
    params: dict[str, Any] = {
        "startDate": start_date,
        "endDate": end_date,
        "unknownModuleLabel": UNKNOWN_MODULE_LABEL,
    }
    if selected_module != ALL_FILTER_VALUE and "moduleName" in daily_fact_columns:
        query += f" AND {module_expression} = :selectedModule"
        params["selectedModule"] = selected_module

    query += """
        GROUP BY
            DATE_FORMAT(statDay, '%Y-%m'),
            {module_expression},
            canonicalMaterialName
        ORDER BY
            statMonth ASC,
            moduleName ASC,
            canonicalMaterialName ASC
    """

    return _execute_sql_mappings(engine, query.format(module_expression=module_expression), params)


def _build_fallback_metadata(row: dict[str, Any]) -> dict[str, Any]:
    canonical_material_name = str(row.get("canonicalMaterialName") or "")
    primary_material_name = str(row.get("primaryMaterialName") or canonical_material_name)
    return {
        "canonicalMaterialName": canonical_material_name,
        "primaryMaterialName": primary_material_name,
        "rawTypeName": "",
        "rawModuleName": str(row.get("moduleName") or UNKNOWN_MODULE_LABEL),
        "firstOnlineDate": None,
        "lastOnlineDate": None,
        "actualOnlineDays": 0,
        "historicalPlanCount": 0,
        "materialIdCount": 0,
        "editorName": "",
        "copywriterName": "",
        "manualType": "",
        "remark": "",
        "updatedAt": None,
        "isUnclassified": True,
    }


def get_material_library_materials(
    engine: Engine,
    *,
    start_month: str | None = None,
    end_month: str | None = None,
    selected_module: str = ALL_FILTER_VALUE,
    selected_type: str = ALL_FILTER_VALUE,
    selected_content: str = ALL_FILTER_VALUE,
    selected_editor: str = ALL_FILTER_VALUE,
) -> dict[str, Any]:
    _ensure_material_library_manual_table(engine)
    ensure_tables_available(
        engine,
        MATERIAL_LIBRARY_READ_REQUIRED_TABLES,
        message=MATERIAL_LIBRARY_ERROR_MESSAGE,
        error_code="MATERIAL_LIBRARY_TABLES_MISSING",
    )

    normalized_module = normalize_filter_value(selected_module)
    query_window = _resolve_month_window(
        engine,
        start_month=start_month,
        end_month=end_month,
        selected_module=normalized_module,
    )
    metadata_map = _fetch_material_metadata(engine)
    module_options = _fetch_module_options(
        engine,
        start_date=query_window["startDate"],
        end_date=query_window["endDate"],
    )
    monthly_rows = _fetch_monthly_video_metrics(
        engine,
        start_date=query_window["startDate"],
        end_date=query_window["endDate"],
        selected_module=normalized_module,
    )

    months = query_window["months"]
    normalized_type = normalize_filter_value(selected_type)
    normalized_content = normalize_filter_value(selected_content)
    normalized_editor = normalize_filter_value(selected_editor)
    grouped_modules: dict[str, dict[str, Any]] = {}
    available_content_values: set[str] = set()
    available_editor_values: set[str] = set()

    for row in monthly_rows:
        canonical_material_name = normalize_optional_text(row.get("canonicalMaterialName"))
        stat_month = normalize_optional_text(row.get("statMonth"))
        if not canonical_material_name or not stat_month or stat_month not in months:
            continue

        metadata = metadata_map.get(canonical_material_name) or _build_fallback_metadata(row)
        type_name = metadata["manualType"] or UNCLASSIFIED_TYPE_LABEL
        content_value = str(metadata["copywriterName"] or "").strip()
        editor_value = str(metadata["editorName"] or "").strip()

        if normalized_type != ALL_FILTER_VALUE and type_name != normalized_type:
            continue
        if content_value:
            available_content_values.add(content_value)
        if editor_value:
            available_editor_values.add(editor_value)
        if normalized_content != ALL_FILTER_VALUE and content_value != normalized_content:
            continue
        if normalized_editor != ALL_FILTER_VALUE and editor_value != normalized_editor:
            continue

        module_name = normalize_optional_text(row.get("moduleName")) or UNKNOWN_MODULE_LABEL
        module_group = grouped_modules.setdefault(module_name, {})
        video_group = module_group.setdefault(
            canonical_material_name,
            {
                "metadata": {
                    **metadata,
                    "primaryMaterialName": metadata["primaryMaterialName"] or row.get("primaryMaterialName") or canonical_material_name,
                    "moduleName": module_name,
                },
                "monthlyBaseMetrics": _new_month_metric_map(months),
            },
        )
        _merge_base_metrics(
            video_group["monthlyBaseMetrics"][stat_month],
            _base_metrics_from_row(row),
        )

    modules: list[dict[str, Any]] = []
    overall_monthly_base_metrics = _new_month_metric_map(months)
    overall_type_count = 0
    overall_video_count = 0
    overall_unclassified_video_count = 0

    for module_name, videos_by_canonical in grouped_modules.items():
        module_monthly_base_metrics = _new_month_metric_map(months)
        type_groups: dict[str, dict[str, Any]] = {}

        for canonical_material_name, payload in videos_by_canonical.items():
            metadata = payload["metadata"]
            monthly_base_metrics = payload["monthlyBaseMetrics"]
            type_name = metadata["manualType"] or UNCLASSIFIED_TYPE_LABEL
            total_base_metrics = _new_base_metric_map()
            for month in months:
                _merge_base_metrics(total_base_metrics, monthly_base_metrics[month])

            video_node = {
                "nodeType": "video",
                "key": f"video::{module_name}::{canonical_material_name}",
                "canonicalMaterialName": canonical_material_name,
                "primaryMaterialName": metadata["primaryMaterialName"],
                "moduleName": module_name,
                "rawTypeName": metadata["rawTypeName"],
                "firstOnlineDate": metadata["firstOnlineDate"],
                "lastOnlineDate": metadata["lastOnlineDate"],
                "actualOnlineDays": metadata["actualOnlineDays"],
                "historicalPlanCount": metadata["historicalPlanCount"],
                "materialIdCount": metadata["materialIdCount"],
                "editorName": metadata["editorName"],
                "copywriterName": metadata["copywriterName"],
                "manualType": metadata["manualType"],
                "remark": metadata["remark"],
                "updatedAt": metadata["updatedAt"],
                "isUnclassified": metadata["isUnclassified"],
                "summary": _serialize_metric_summary(
                    total_base_metrics,
                    actual_online_days=metadata["actualOnlineDays"],
                    historical_plan_count=metadata["historicalPlanCount"],
                    historical_material_id_count=metadata["materialIdCount"],
                ),
                "monthlyMetrics": _build_monthly_metric_payloads(monthly_base_metrics, months),
            }

            type_group = type_groups.setdefault(
                type_name,
                {
                    "monthlyBaseMetrics": _new_month_metric_map(months),
                    "videos": [],
                    "isUnclassified": metadata["isUnclassified"],
                },
            )
            type_group["videos"].append(video_node)
            for month in months:
                _merge_base_metrics(type_group["monthlyBaseMetrics"][month], monthly_base_metrics[month])
                _merge_base_metrics(module_monthly_base_metrics[month], monthly_base_metrics[month])
                _merge_base_metrics(overall_monthly_base_metrics[month], monthly_base_metrics[month])

        type_nodes: list[dict[str, Any]] = []
        for type_name, type_group in type_groups.items():
            type_total_base_metrics = _new_base_metric_map()
            for month in months:
                _merge_base_metrics(type_total_base_metrics, type_group["monthlyBaseMetrics"][month])

            videos = sorted(
                type_group["videos"],
                key=lambda item: (
                    -(item["summary"].get("spend") or 0),
                    item["primaryMaterialName"],
                    item["canonicalMaterialName"],
                ),
            )
            type_nodes.append(
                {
                    "nodeType": "type",
                    "key": f"type::{module_name}::{type_name}",
                    "typeName": type_name,
                    "isUnclassified": type_group["isUnclassified"],
                    "videoCount": len(videos),
                    "summary": _serialize_metric_summary(type_total_base_metrics),
                    "monthlyMetrics": _build_monthly_metric_payloads(
                        type_group["monthlyBaseMetrics"],
                        months,
                    ),
                    "videos": videos,
                }
            )

        type_nodes.sort(
            key=lambda item: (
                0 if item["isUnclassified"] else 1,
                -(item["summary"].get("spend") or 0),
                item["typeName"],
            )
        )

        module_total_base_metrics = _new_base_metric_map()
        for month in months:
            _merge_base_metrics(module_total_base_metrics, module_monthly_base_metrics[month])

        module_unclassified_video_count = sum(
            type_node["videoCount"] for type_node in type_nodes if type_node["isUnclassified"]
        )
        modules.append(
            {
                "nodeType": "module",
                "key": f"module::{module_name}",
                "moduleName": module_name,
                "typeCount": len(type_nodes),
                "videoCount": sum(type_node["videoCount"] for type_node in type_nodes),
                "unclassifiedVideoCount": module_unclassified_video_count,
                "summary": _serialize_metric_summary(module_total_base_metrics),
                "monthlyMetrics": _build_monthly_metric_payloads(module_monthly_base_metrics, months),
                "types": type_nodes,
            }
        )
        overall_type_count += len(type_nodes)
        overall_video_count += sum(type_node["videoCount"] for type_node in type_nodes)
        overall_unclassified_video_count += module_unclassified_video_count

    modules.sort(
        key=lambda item: (
            -(item["summary"].get("spend") or 0),
            item["moduleName"],
        )
    )

    overall_total_base_metrics = _new_base_metric_map()
    for month in months:
        _merge_base_metrics(overall_total_base_metrics, overall_monthly_base_metrics[month])

    type_options = [{"value": ALL_FILTER_VALUE, "label": "全部"}]
    type_option_values = [
        module["typeName"]
        for module_item in modules
        for module in module_item["types"]
    ]
    unique_type_values = sorted({value for value in type_option_values if value}, key=str)
    if normalized_type != ALL_FILTER_VALUE and normalized_type not in unique_type_values:
        unique_type_values.append(normalized_type)
    type_options.extend(
        {"value": value, "label": value}
        for value in unique_type_values
    )

    return {
        "window": {
            "availableStartMonth": query_window["availableStartMonth"],
            "availableEndMonth": query_window["availableEndMonth"],
            "startMonth": query_window["startMonth"],
            "endMonth": query_window["endMonth"],
            "months": months,
        },
        "filterOptions": {
            "moduleOptions": module_options,
            "typeOptions": type_options,
            "contentOptions": _build_filter_option_payloads(
                available_content_values,
                selected_value=normalized_content,
            ),
            "editorOptions": _build_filter_option_payloads(
                available_editor_values,
                selected_value=normalized_editor,
            ),
        },
        "overview": {
            "moduleCount": len(modules),
            "typeCount": overall_type_count,
            "videoCount": overall_video_count,
            "unclassifiedVideoCount": overall_unclassified_video_count,
            "summary": _serialize_metric_summary(overall_total_base_metrics),
            "monthlyMetrics": _build_monthly_metric_payloads(overall_monthly_base_metrics, months),
        },
        "modules": modules,
    }


def _get_snapshot_material(
    engine: Engine,
    canonical_material_name: str,
) -> dict[str, Any]:
    snapshot_columns = _get_table_column_names(engine, PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE)
    _ensure_required_columns(
        table_name=PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
        available_columns=snapshot_columns,
        required_columns=["canonicalMaterialName"],
    )
    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            canonicalMaterialName,
            {(
                "primaryMaterialName"
                if "primaryMaterialName" in snapshot_columns
                else "canonicalMaterialName AS primaryMaterialName"
            )}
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
    _ensure_material_library_manual_table(engine)
    ensure_tables_available(
        engine,
        MATERIAL_LIBRARY_WRITE_REQUIRED_TABLES,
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

    select_existing_statement = text(
        f"""
        SELECT id
        FROM {PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE}
        WHERE canonicalMaterialName = :canonicalMaterialName
        LIMIT 1
        """
    )
    update_statement = text(
        f"""
        UPDATE {PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE}
        SET
            primaryMaterialName = :primaryMaterialName,
            editorName = :editorName,
            copywriterName = :copywriterName,
            manualType = :manualType,
            remark = :remark,
            updatedAt = CURRENT_TIMESTAMP
        WHERE canonicalMaterialName = :canonicalMaterialName
        """
    )
    insert_statement = text(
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
        """
    )

    try:
        with engine.begin() as conn:
            existing_row = conn.execute(select_existing_statement, params).mappings().first()
            if existing_row:
                conn.execute(update_statement, params)
            else:
                conn.execute(insert_statement, params)
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            "素材类型分析保存失败，请稍后重试。",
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
