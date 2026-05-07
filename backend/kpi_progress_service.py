from __future__ import annotations

import calendar
from datetime import date
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.dashboard_query_service import (
    DashboardDataUnavailableError,
    DashboardQueryError,
    get_dashboard_meta,
    get_dashboard_summary,
)
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.feature_page_utils import (
    ALL_FILTER_VALUE,
    flatten_type_options,
    normalize_filter_value,
    normalize_optional_text,
    parse_target_month,
    serialize_value,
)


PAGE_KPI_TARGET_CONFIG_TABLE = "page_kpi_target_config"
KPI_ERROR_MESSAGE = "KPI 数据暂时不可用，请先检查目标配置表和统计底表。"
VALID_GOAL_DIRECTIONS = {"higher_is_better", "lower_is_better"}
SUPPORTED_KPI_METRICS: dict[str, dict[str, str]] = {
    "adCost": {"label": "消费", "goalDirection": "higher_is_better"},
    "messageLead": {"label": "留资", "goalDirection": "higher_is_better"},
    "costPerLead": {"label": "留资成本", "goalDirection": "lower_is_better"},
    "profileCreate": {"label": "建档", "goalDirection": "higher_is_better"},
    "profileCost": {"label": "建档成本", "goalDirection": "lower_is_better"},
    "firstVisit": {"label": "上门", "goalDirection": "higher_is_better"},
    "newRevenue": {"label": "业绩", "goalDirection": "higher_is_better"},
    "roi": {"label": "投产比", "goalDirection": "higher_is_better"},
}
LEGACY_METRIC_KEY_ALIASES = {
    "firstRevenue": "newRevenue",
}


def _execute_sql_mappings(engine: Engine, query: str, params: dict[str, Any]) -> list[dict[str, Any]]:
    try:
        with engine.connect() as conn:
            rows = conn.execute(text(query), params).mappings().all()
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            KPI_ERROR_MESSAGE,
            error_code="KPI_SQL_QUERY_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    return [dict(row) for row in rows]


def _month_date_window(target_month: str) -> tuple[str, str]:
    normalized_month = parse_target_month(target_month)
    year = int(normalized_month[:4])
    month = int(normalized_month[5:7])
    month_start = date(year, month, 1)
    month_end = date(year, month, calendar.monthrange(year, month)[1])
    today = date.today()
    effective_end = today if today.year == year and today.month == month and today < month_end else month_end
    return month_start.isoformat(), effective_end.isoformat()


def _normalize_metric_key(metric_key: str | None) -> str:
    normalized = normalize_optional_text(metric_key)
    if not normalized:
        raise FeatureQueryError("metricKey is required.")
    normalized = LEGACY_METRIC_KEY_ALIASES.get(normalized, normalized)
    if normalized not in SUPPORTED_KPI_METRICS:
        raise FeatureQueryError(f"Unsupported metricKey: {normalized}")
    return normalized


def _normalize_goal_direction(goal_direction: str | None, metric_key: str) -> str:
    normalized = normalize_optional_text(goal_direction) or SUPPORTED_KPI_METRICS[metric_key]["goalDirection"]
    if normalized not in VALID_GOAL_DIRECTIONS:
        raise FeatureQueryError("goalDirection must be higher_is_better or lower_is_better.")
    return normalized


def _to_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _serialize_target_row(row: dict[str, Any]) -> dict[str, Any]:
    metric_key = _normalize_metric_key(row.get("metricKey"))
    metric_config = SUPPORTED_KPI_METRICS[metric_key]

    return {
        "id": int(row.get("id") or 0),
        "targetMonth": row.get("targetMonth") or "",
        "selectedType": row.get("selectedType") or ALL_FILTER_VALUE,
        "selectedModule": row.get("selectedModule") or ALL_FILTER_VALUE,
        "metricKey": metric_key,
        "metricLabel": normalize_optional_text(row.get("metricLabel")) or metric_config["label"],
        "targetValue": _to_float(row.get("targetValue")),
        "goalDirection": row.get("goalDirection") or metric_config["goalDirection"],
        "remark": row.get("remark") or "",
        "enabled": bool(int(row.get("enabled") or 0)),
        "createdAt": serialize_value(row.get("createdAt")),
        "updatedAt": serialize_value(row.get("updatedAt")),
    }


def _build_progress_row(
    *,
    target_row: dict[str, Any] | None,
    target_month: str,
    selected_type: str,
    selected_module: str,
    metric_key: str,
    metric_label: str,
    goal_direction: str,
) -> dict[str, Any]:
    if target_row is not None:
        return target_row

    return {
        "id": 0,
        "targetMonth": target_month,
        "selectedType": selected_type,
        "selectedModule": selected_module,
        "metricKey": metric_key,
        "metricLabel": metric_label,
        "targetValue": None,
        "goalDirection": goal_direction,
        "remark": "",
        "enabled": False,
        "createdAt": None,
        "updatedAt": None,
    }


def _calculate_completion(
    actual_value: float | None,
    target_value: float | None,
    goal_direction: str,
) -> tuple[float | None, str]:
    if target_value is None or target_value <= 0:
        return None, "未配置"

    if actual_value is None:
        return None, "暂无数据"

    if goal_direction == "higher_is_better":
        completion_rate = actual_value / target_value
    else:
        if actual_value <= 0:
            return None, "暂无数据"
        completion_rate = target_value / actual_value

    if completion_rate >= 1:
        return completion_rate, "已达成"
    if completion_rate >= 0.8:
        return completion_rate, "进行中"
    return completion_rate, "待改进"


def get_kpi_targets(engine: Engine, *, target_month: str) -> dict[str, Any]:
    normalized_month = parse_target_month(target_month)
    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            id,
            targetMonth,
            selectedType,
            selectedModule,
            metricKey,
            metricLabel,
            targetValue,
            goalDirection,
            remark,
            enabled,
            createdAt,
            updatedAt
        FROM {PAGE_KPI_TARGET_CONFIG_TABLE}
        WHERE targetMonth = :targetMonth
        ORDER BY selectedType, selectedModule, metricKey, id
        """,
        {"targetMonth": normalized_month},
    )

    start_date, end_date = _month_date_window(normalized_month)
    try:
        meta = get_dashboard_meta(engine=engine, start_date=start_date, end_date=end_date)
    except DashboardQueryError as exc:
        raise FeatureQueryError(str(exc)) from exc
    except DashboardDataUnavailableError as exc:
        raise FeatureDataUnavailableError(
            str(exc),
            error_code="KPI_META_UNAVAILABLE",
        ) from exc

    return {
        "targetMonth": normalized_month,
        "items": [_serialize_target_row(row) for row in rows],
        "filterOptions": flatten_type_options(meta.get("typeOptions", [])),
        "metricOptions": [
            {
                "value": key,
                "label": config["label"],
                "goalDirection": config["goalDirection"],
            }
            for key, config in SUPPORTED_KPI_METRICS.items()
        ],
    }


def upsert_kpi_target(engine: Engine, payload: dict[str, Any]) -> dict[str, Any]:
    target_month = parse_target_month(str(payload.get("targetMonth") or ""))
    selected_type = normalize_filter_value(payload.get("selectedType"))
    selected_module = normalize_filter_value(payload.get("selectedModule"))
    metric_key = _normalize_metric_key(payload.get("metricKey"))
    goal_direction = _normalize_goal_direction(payload.get("goalDirection"), metric_key)
    metric_label = normalize_optional_text(payload.get("metricLabel")) or SUPPORTED_KPI_METRICS[metric_key]["label"]
    target_value = _to_float(payload.get("targetValue"))

    if target_value is None:
        raise FeatureQueryError("targetValue is required and must be numeric.")

    params = {
        "targetMonth": target_month,
        "selectedType": selected_type,
        "selectedModule": selected_module,
        "metricKey": metric_key,
        "metricLabel": metric_label,
        "targetValue": target_value,
        "goalDirection": goal_direction,
        "remark": normalize_optional_text(payload.get("remark")),
        "enabled": 1 if payload.get("enabled", True) else 0,
    }

    statement = text(
        f"""
        INSERT INTO {PAGE_KPI_TARGET_CONFIG_TABLE} (
            targetMonth,
            selectedType,
            selectedModule,
            metricKey,
            metricLabel,
            targetValue,
            goalDirection,
            remark,
            enabled
        ) VALUES (
            :targetMonth,
            :selectedType,
            :selectedModule,
            :metricKey,
            :metricLabel,
            :targetValue,
            :goalDirection,
            :remark,
            :enabled
        )
        ON DUPLICATE KEY UPDATE
            metricLabel = VALUES(metricLabel),
            targetValue = VALUES(targetValue),
            goalDirection = VALUES(goalDirection),
            remark = VALUES(remark),
            enabled = VALUES(enabled),
            updatedAt = CURRENT_TIMESTAMP
        """
    )

    try:
        with engine.begin() as conn:
            if metric_key == "newRevenue":
                conn.execute(
                    text(
                        f"""
                        DELETE FROM {PAGE_KPI_TARGET_CONFIG_TABLE}
                        WHERE targetMonth = :targetMonth
                          AND selectedType = :selectedType
                          AND selectedModule = :selectedModule
                          AND metricKey = 'firstRevenue'
                        """
                    ),
                    {
                        "targetMonth": target_month,
                        "selectedType": selected_type,
                        "selectedModule": selected_module,
                    },
                )
            conn.execute(statement, params)
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            "KPI 目标保存失败，请稍后重试。",
            error_code="KPI_UPSERT_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    return {
        "saved": True,
        "targetMonth": target_month,
        "selectedType": selected_type,
        "selectedModule": selected_module,
        "metricKey": metric_key,
    }


def delete_kpi_target(engine: Engine, *, target_id: int) -> dict[str, Any]:
    if target_id <= 0:
        raise FeatureQueryError("id must be greater than 0.")

    try:
        with engine.begin() as conn:
            result = conn.execute(
                text(f"DELETE FROM {PAGE_KPI_TARGET_CONFIG_TABLE} WHERE id = :id"),
                {"id": target_id},
            )
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            "KPI 目标删除失败，请稍后重试。",
            error_code="KPI_DELETE_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    if result.rowcount == 0:
        raise FeatureQueryError("KPI target id does not exist.")

    return {"deleted": True, "id": target_id}


def get_kpi_progress(
    engine: Engine,
    *,
    target_month: str,
    selected_type: str = ALL_FILTER_VALUE,
    selected_module: str = ALL_FILTER_VALUE,
) -> dict[str, Any]:
    normalized_month = parse_target_month(target_month)
    normalized_type = normalize_filter_value(selected_type)
    normalized_module = normalize_filter_value(selected_module)

    rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            id,
            targetMonth,
            selectedType,
            selectedModule,
            metricKey,
            metricLabel,
            targetValue,
            goalDirection,
            remark,
            enabled,
            createdAt,
            updatedAt
        FROM {PAGE_KPI_TARGET_CONFIG_TABLE}
        WHERE targetMonth = :targetMonth
          AND enabled = 1
        ORDER BY selectedType, selectedModule, metricKey, id
        """,
        {"targetMonth": normalized_month},
    )

    serialized_rows = [_serialize_target_row(row) for row in rows]
    filtered_targets = [
        row
        for row in serialized_rows
        if row["selectedType"] == normalized_type
        and row["selectedModule"] == normalized_module
    ]

    start_date, end_date = _month_date_window(normalized_month)

    try:
        meta = get_dashboard_meta(engine=engine, start_date=start_date, end_date=end_date)
    except DashboardQueryError as exc:
        raise FeatureQueryError(str(exc)) from exc
    except DashboardDataUnavailableError as exc:
        raise FeatureDataUnavailableError(
            str(exc),
            error_code="KPI_META_UNAVAILABLE",
        ) from exc

    metric_order = list(SUPPORTED_KPI_METRICS.items())

    try:
        summary = get_dashboard_summary(
            engine=engine,
            start_date=start_date,
            end_date=end_date,
            selected_type=normalized_type,
            selected_module=normalized_module,
            metrics=",".join(metric_key for metric_key, _ in metric_order),
        )
    except DashboardQueryError as exc:
        raise FeatureQueryError(str(exc)) from exc
    except DashboardDataUnavailableError as exc:
        raise FeatureDataUnavailableError(
            str(exc),
            error_code="KPI_PROGRESS_UNAVAILABLE",
        ) from exc

    actual_value_map = {
        str(card.get("metricKey")): _to_float(card.get("value"))
        for card in summary.get("summaryCards", [])
    }
    targets_by_metric_key = {row["metricKey"]: row for row in filtered_targets}

    items: list[dict[str, Any]] = []
    achieved_count = 0
    configured_count = 0
    valid_completion_values: list[float] = []

    for metric_key, metric_config in metric_order:
        base_row = _build_progress_row(
            target_row=targets_by_metric_key.get(metric_key),
            target_month=normalized_month,
            selected_type=normalized_type,
            selected_module=normalized_module,
            metric_key=metric_key,
            metric_label=metric_config["label"],
            goal_direction=metric_config["goalDirection"],
        )
        actual_value = actual_value_map.get(metric_key)
        completion_rate, achievement_status = _calculate_completion(
            actual_value,
            base_row["targetValue"],
            base_row["goalDirection"],
        )

        if base_row["targetValue"] is not None and base_row["targetValue"] > 0:
            configured_count += 1
            if achievement_status == "已达成":
                achieved_count += 1
            if completion_rate is not None:
                valid_completion_values.append(completion_rate)

        items.append(
            {
                **base_row,
                "actualValue": actual_value,
                "completionRate": completion_rate,
                "achievementStatus": achievement_status,
            }
        )

    average_completion = None
    if valid_completion_values:
        average_completion = sum(valid_completion_values) / len(valid_completion_values)

    return {
        "targetMonth": normalized_month,
        "selectedType": normalized_type,
        "selectedModule": normalized_module,
        "summary": {
            "targetCount": configured_count,
            "achievedCount": achieved_count,
            "pendingCount": max(configured_count - achieved_count, 0),
            "averageCompletionRate": average_completion,
        },
        "items": items,
        "filterOptions": flatten_type_options(meta.get("typeOptions", [])),
        "metricOptions": [
            {
                "value": key,
                "label": config["label"],
                "goalDirection": config["goalDirection"],
            }
            for key, config in SUPPORTED_KPI_METRICS.items()
        ],
        "actualDateRange": {
            "startDate": start_date,
            "endDate": end_date,
        },
    }
