from __future__ import annotations

import calendar
from collections import defaultdict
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
SUPPORTED_KPI_METRICS: dict[str, dict[str, str]] = {
    "messageLead": {"label": "私信留资", "goalDirection": "higher_is_better"},
    "validLead": {"label": "有效留资", "goalDirection": "higher_is_better"},
    "profileCreate": {"label": "建档", "goalDirection": "higher_is_better"},
    "firstVisit": {"label": "初诊到诊", "goalDirection": "higher_is_better"},
    "firstDeal": {"label": "初诊成交", "goalDirection": "higher_is_better"},
    "firstRevenue": {"label": "初诊业绩", "goalDirection": "higher_is_better"},
    "roi": {"label": "ROI", "goalDirection": "higher_is_better"},
}
VALID_GOAL_DIRECTIONS = {"higher_is_better", "lower_is_better"}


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
    return {
        "id": int(row.get("id") or 0),
        "targetMonth": row.get("targetMonth") or "",
        "selectedType": row.get("selectedType") or ALL_FILTER_VALUE,
        "selectedModule": row.get("selectedModule") or ALL_FILTER_VALUE,
        "metricKey": row.get("metricKey") or "",
        "metricLabel": row.get("metricLabel") or "",
        "targetValue": _to_float(row.get("targetValue")),
        "goalDirection": row.get("goalDirection") or "higher_is_better",
        "remark": row.get("remark") or "",
        "enabled": bool(int(row.get("enabled") or 0)),
        "createdAt": serialize_value(row.get("createdAt")),
        "updatedAt": serialize_value(row.get("updatedAt")),
    }


def _calculate_completion(actual_value: float | None, target_value: float | None, goal_direction: str) -> tuple[float | None, str]:
    if target_value is None or target_value <= 0:
        return None, "目标值无效"

    if actual_value is None:
        return None, "暂无实际值"

    if goal_direction == "higher_is_better":
        completion_rate = actual_value / target_value
    else:
        if actual_value <= 0:
            return None, "暂无实际值"
        completion_rate = target_value / actual_value

    if completion_rate >= 1:
        return completion_rate, "已达成"
    if completion_rate >= 0.8:
        return completion_rate, "进行中"
    return completion_rate, "待改善"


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
        if (normalized_type == ALL_FILTER_VALUE or row["selectedType"] == normalized_type)
        and (normalized_module == ALL_FILTER_VALUE or row["selectedModule"] == normalized_module)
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

    metrics_by_dimension: dict[tuple[str, str], set[str]] = defaultdict(set)
    for row in filtered_targets:
        metrics_by_dimension[(row["selectedType"], row["selectedModule"])].add(row["metricKey"])

    actual_value_map: dict[tuple[str, str, str], float | None] = {}
    for (target_type, target_module), metric_keys in metrics_by_dimension.items():
        try:
            summary = get_dashboard_summary(
                engine=engine,
                start_date=start_date,
                end_date=end_date,
                selected_type=target_type,
                selected_module=target_module,
                metrics=",".join(sorted(metric_keys)),
            )
        except DashboardQueryError as exc:
            raise FeatureQueryError(str(exc)) from exc
        except DashboardDataUnavailableError as exc:
            raise FeatureDataUnavailableError(
                str(exc),
                error_code="KPI_PROGRESS_UNAVAILABLE",
            ) from exc

        summary_cards = summary.get("summaryCards", [])
        for card in summary_cards:
            actual_value_map[(target_type, target_module, str(card.get("metricKey")))] = _to_float(card.get("value"))

    items: list[dict[str, Any]] = []
    achieved_count = 0
    for row in filtered_targets:
        actual_value = actual_value_map.get((row["selectedType"], row["selectedModule"], row["metricKey"]))
        completion_rate, achievement_status = _calculate_completion(
            actual_value,
            row["targetValue"],
            row["goalDirection"],
        )
        if achievement_status == "已达成":
            achieved_count += 1

        items.append(
            {
                **row,
                "actualValue": actual_value,
                "completionRate": completion_rate,
                "achievementStatus": achievement_status,
            }
        )

    average_completion = None
    valid_completion_values = [item["completionRate"] for item in items if item["completionRate"] is not None]
    if valid_completion_values:
        average_completion = sum(valid_completion_values) / len(valid_completion_values)

    return {
        "targetMonth": normalized_month,
        "selectedType": normalized_type,
        "selectedModule": normalized_module,
        "summary": {
            "targetCount": len(items),
            "achievedCount": achieved_count,
            "pendingCount": max(len(items) - achieved_count, 0),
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
