from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.build_account_operation_read_model import (
    ACCOUNT_NAME_COLUMN,
    EVENT_TYPE_COLUMN,
    EVENT_TYPE_NEW_PLAN,
    EVENT_TYPE_OFFLINE_PLAN,
    PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
    REFERENCE_STAT_DAY_COLUMN,
)
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.feature_page_utils import (
    ALL_FILTER_VALUE,
    ensure_tables_available,
    normalize_filter_value,
    parse_iso_date,
)


ACCOUNT_OPERATION_ERROR_MESSAGE = "账户操作监控数据暂时不可用，请先构建计划事件读模型。"


def _execute_sql_mappings(engine: Engine, query: str, params: dict[str, Any]) -> list[dict[str, Any]]:
    try:
        with engine.connect() as conn:
            rows = conn.execute(text(query), params).mappings().all()
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            ACCOUNT_OPERATION_ERROR_MESSAGE,
            error_code="ACCOUNT_OPERATION_SQL_QUERY_FAILED",
            details={"databaseError": str(exc)},
        ) from exc

    return [dict(row) for row in rows]


def _build_account_filter_sql(selected_account: str) -> tuple[str, dict[str, Any]]:
    if selected_account == ALL_FILTER_VALUE:
        return "", {}

    return f"AND {ACCOUNT_NAME_COLUMN} = :selectedAccount", {"selectedAccount": selected_account}


def _to_int(value: Any) -> int:
    try:
        if value is None:
            return 0
        return int(value)
    except (TypeError, ValueError):
        return 0


def _fill_trend_rows(
    start: date,
    end: date,
    trend_rows: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    row_map = {str(row.get("statDay") or ""): row for row in trend_rows}
    filled_rows: list[dict[str, Any]] = []
    cursor = start
    while cursor <= end:
        day_key = cursor.isoformat()
        row = row_map.get(day_key, {})
        filled_rows.append(
            {
                "date": day_key,
                "newPlanCount": _to_int(row.get("newPlanCount")),
                "offlinePlanCount": _to_int(row.get("offlinePlanCount")),
                "newMaterialRowCount": _to_int(row.get("newMaterialRowCount")),
                "oldMaterialRowCount": _to_int(row.get("oldMaterialRowCount")),
            }
        )
        cursor += timedelta(days=1)
    return filled_rows


def get_account_operations(
    engine: Engine,
    *,
    start_date: str,
    end_date: str,
    selected_account: str = ALL_FILTER_VALUE,
) -> dict[str, Any]:
    ensure_tables_available(
        engine,
        [PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE],
        message=ACCOUNT_OPERATION_ERROR_MESSAGE,
        error_code="ACCOUNT_OPERATION_TABLE_MISSING",
    )

    start = parse_iso_date(start_date, "startDate")
    end = parse_iso_date(end_date, "endDate")
    if start > end:
        raise FeatureQueryError("startDate cannot be after endDate.")

    normalized_account = normalize_filter_value(selected_account)
    account_filter_sql, account_filter_params = _build_account_filter_sql(normalized_account)

    trend_rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            statDay,
            SUM(CASE WHEN {EVENT_TYPE_COLUMN} = :newPlanEventType THEN 1 ELSE 0 END) AS newPlanCount,
            SUM(CASE WHEN {EVENT_TYPE_COLUMN} = :offlinePlanEventType THEN 1 ELSE 0 END) AS offlinePlanCount,
            SUM(COALESCE(newMaterialRowCount, 0)) AS newMaterialRowCount,
            SUM(COALESCE(oldMaterialRowCount, 0)) AS oldMaterialRowCount
        FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
        WHERE statDay >= :startDate
          AND statDay <= :endDate
          {account_filter_sql}
        GROUP BY statDay
        ORDER BY statDay ASC
        """,
        {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "newPlanEventType": EVENT_TYPE_NEW_PLAN,
            "offlinePlanEventType": EVENT_TYPE_OFFLINE_PLAN,
            **account_filter_params,
        },
    )
    trend = _fill_trend_rows(start, end, trend_rows)

    daily_account_rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            statDay,
            {ACCOUNT_NAME_COLUMN} AS accountName,
            SUM(CASE WHEN {EVENT_TYPE_COLUMN} = :newPlanEventType THEN 1 ELSE 0 END) AS newPlanCount,
            SUM(CASE WHEN {EVENT_TYPE_COLUMN} = :offlinePlanEventType THEN 1 ELSE 0 END) AS offlinePlanCount,
            COUNT(*) AS planEventCount,
            SUM(COALESCE(materialRowCount, 0)) AS materialRowCount,
            SUM(COALESCE(newMaterialRowCount, 0)) AS newMaterialRowCount,
            SUM(COALESCE(oldMaterialRowCount, 0)) AS oldMaterialRowCount
        FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
        WHERE statDay >= :startDate
          AND statDay <= :endDate
          {account_filter_sql}
        GROUP BY statDay, {ACCOUNT_NAME_COLUMN}
        ORDER BY statDay DESC, {ACCOUNT_NAME_COLUMN} ASC
        """,
        {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "newPlanEventType": EVENT_TYPE_NEW_PLAN,
            "offlinePlanEventType": EVENT_TYPE_OFFLINE_PLAN,
            **account_filter_params,
        },
    )

    plan_detail_rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT
            statDay,
            {REFERENCE_STAT_DAY_COLUMN} AS referenceStatDay,
            {ACCOUNT_NAME_COLUMN} AS accountName,
            typeName,
            moduleName,
            {EVENT_TYPE_COLUMN} AS eventType,
            {EVENT_TYPE_COLUMN} AS rawEventType,
            planId,
            planName,
            materialRowCount,
            newMaterialRowCount,
            oldMaterialRowCount
        FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
        WHERE statDay >= :startDate
          AND statDay <= :endDate
          {account_filter_sql}
        ORDER BY
            statDay DESC,
            {ACCOUNT_NAME_COLUMN} ASC,
            CASE WHEN {EVENT_TYPE_COLUMN} = :newPlanEventType THEN 0 ELSE 1 END ASC,
            COALESCE(planName, planId, '') ASC
        """,
        {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "newPlanEventType": EVENT_TYPE_NEW_PLAN,
            **account_filter_params,
        },
    )

    account_option_rows = _execute_sql_mappings(
        engine,
        f"""
        SELECT DISTINCT {ACCOUNT_NAME_COLUMN} AS accountName
        FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
        WHERE {ACCOUNT_NAME_COLUMN} IS NOT NULL
          AND {ACCOUNT_NAME_COLUMN} <> ''
        ORDER BY {ACCOUNT_NAME_COLUMN} ASC
        """,
        {},
    )

    latest_trend_row = trend[-1] if trend else None
    latest_date = latest_trend_row["date"] if latest_trend_row else end.isoformat()
    latest_new_plan_count = latest_trend_row["newPlanCount"] if latest_trend_row else 0
    latest_offline_plan_count = latest_trend_row["offlinePlanCount"] if latest_trend_row else 0
    range_plan_event_count = sum(item["newPlanCount"] + item["offlinePlanCount"] for item in trend)
    range_new_material_row_count = sum(item["newMaterialRowCount"] for item in trend)
    range_old_material_row_count = sum(item["oldMaterialRowCount"] for item in trend)

    return {
        "summary": {
            "latestDate": latest_date,
            "latestNewPlanCount": latest_new_plan_count,
            "latestOfflinePlanCount": latest_offline_plan_count,
            "rangePlanEventCount": range_plan_event_count,
            "rangeNewMaterialRowCount": range_new_material_row_count,
            "rangeOldMaterialRowCount": range_old_material_row_count,
        },
        "trend": trend,
        "dailyAccounts": [
            {
                "date": str(row.get("statDay") or ""),
                "accountName": str(row.get("accountName") or ""),
                "newPlanCount": _to_int(row.get("newPlanCount")),
                "offlinePlanCount": _to_int(row.get("offlinePlanCount")),
                "planEventCount": _to_int(row.get("planEventCount")),
                "materialRowCount": _to_int(row.get("materialRowCount")),
                "newMaterialRowCount": _to_int(row.get("newMaterialRowCount")),
                "oldMaterialRowCount": _to_int(row.get("oldMaterialRowCount")),
            }
            for row in daily_account_rows
        ],
        "planDetails": [
            {
                "date": str(row.get("statDay") or ""),
                "referenceStatDay": str(row.get("referenceStatDay") or ""),
                "accountName": str(row.get("accountName") or ""),
                "typeName": str(row.get("typeName") or ""),
                "moduleName": str(row.get("moduleName") or ""),
                "eventType": str(row.get("eventType") or ""),
                "eventLabel": "新增计划"
                if str(row.get("rawEventType") or "") == EVENT_TYPE_NEW_PLAN
                else "下线计划",
                "planId": str(row.get("planId") or ""),
                "planName": str(row.get("planName") or ""),
                "materialRowCount": _to_int(row.get("materialRowCount")),
                "newMaterialRowCount": _to_int(row.get("newMaterialRowCount")),
                "oldMaterialRowCount": _to_int(row.get("oldMaterialRowCount")),
            }
            for row in plan_detail_rows
        ],
        "filterOptions": {
            "accountOptions": [{"value": ALL_FILTER_VALUE, "label": "全部账户"}]
            + [
                {
                    "value": str(row.get("accountName") or ""),
                    "label": str(row.get("accountName") or ""),
                }
                for row in account_option_rows
                if row.get("accountName")
            ],
        },
        "methodology": {
            "title": "口径说明",
            "description": (
                "账户名取投放明细中的 ownership_std，缺失时回退到 ownership。"
                "新增计划按该账户下计划首次出现在投放数据的日期计算；"
                "下线计划按前一天仍在投放、当天开始消失的计划计算。"
                "素材条数按计划快照中的素材行数统计，不跨计划去重；"
                "新素材按素材首次出现日等于事件日计算，老素材按首次出现日早于事件日计算。"
                "下线计划的素材条数取下线前最后一个投放日的计划快照。"
            ),
        },
    }
