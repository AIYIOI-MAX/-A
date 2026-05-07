from __future__ import annotations

from datetime import date, timedelta
from statistics import median
from typing import Any

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.build_account_operation_read_model import (
    ACCOUNT_NAME_COLUMN,
    EVENT_TYPE_COLUMN,
    EVENT_TYPE_NEW_PLAN,
    EVENT_TYPE_OFFLINE_PLAN,
    PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
    UNCATEGORIZED_ACCOUNT_VALUE,
)
from backend.build_overview_read_models import (
    PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
    STABLE_PLAN_IDENTIFIER_COLUMN,
)
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.feature_page_utils import (
    ALL_FILTER_VALUE,
    ensure_tables_available,
    normalize_filter_value,
    parse_iso_date,
)


ACCOUNT_OPERATION_ERROR_MESSAGE = "跨账户投放总览数据暂时不可用，请先构建计划与素材读模型。"
PLAN_IDENTIFIER_COLUMN = "planIdentifier"
FREQUENCY_UNAVAILABLE_REASON = "当前数仓缺少 reach / frequency 原始字段，频次分析暂未开放。"
PLAN_LAUNCH_WINDOW_DAYS = 3

PLAN_METRIC_COLUMNS = [
    "spend",
    "impressions",
    "clicks",
    "messageEntry",
    "messageOpen",
    "messageLead",
    "newLead",
    "oldLead",
    "invalidLead",
    "validLead",
]

COUNT_METRIC_KEYS = {
    "impressions",
    "clicks",
    "messageEntry",
    "messageOpen",
    "messageLead",
    "newLead",
    "oldLead",
    "invalidLead",
    "validLead",
}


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


def _execute_sql_dataframe(engine: Engine, query: str, params: dict[str, Any]) -> pd.DataFrame:
    rows = _execute_sql_mappings(engine, query, params)
    if not rows:
        return pd.DataFrame()
    return pd.DataFrame(rows)


def _normalize_optional_text(value: Any) -> str | None:
    if value is None:
        return None

    try:
        if pd.isna(value):
            return None
    except TypeError:
        pass

    normalized = str(value).strip()
    return normalized or None


def _first_nonblank(series: pd.Series, fallback: str = "") -> str:
    for value in series:
        normalized = _normalize_optional_text(value)
        if normalized:
            return normalized
    return fallback


def _join_unique_text(series: pd.Series, fallback: str = "") -> str:
    values: list[str] = []
    seen: set[str] = set()
    for value in series:
        normalized = _normalize_optional_text(value)
        if not normalized or normalized in seen:
            continue
        seen.add(normalized)
        values.append(normalized)
    if not values:
        return fallback
    return " / ".join(values)


def _to_float(value: Any) -> float:
    try:
        if value is None:
            return 0.0
        if isinstance(value, float):
            return value if pd.notna(value) else 0.0
        if pd.isna(value):
            return 0.0
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _to_int(value: Any) -> int:
    try:
        if value is None:
            return 0
        if pd.isna(value):
            return 0
        return int(round(float(value)))
    except (TypeError, ValueError):
        return 0


def _safe_ratio(numerator: float, denominator: float) -> float:
    if denominator <= 0:
        return 0.0
    return numerator / denominator


def _change_ratio(current: float, previous: float) -> float:
    if previous == 0:
        if current == 0:
            return 0.0
        return 1.0
    return (current - previous) / previous


def _serialize_date(value: Any) -> str:
    if isinstance(value, pd.Timestamp):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    normalized = _normalize_optional_text(value)
    return normalized or ""


def _ensure_date_columns(frame: pd.DataFrame, columns: list[str]) -> pd.DataFrame:
    if frame.empty:
        return frame

    normalized = frame.copy()
    for column in columns:
        if column not in normalized.columns:
            continue
        normalized[column] = pd.to_datetime(normalized[column], errors="coerce").dt.date
    return normalized


def _iterate_dates(start: date, end: date) -> list[date]:
    days: list[date] = []
    cursor = start
    while cursor <= end:
        days.append(cursor)
        cursor += timedelta(days=1)
    return days


def _build_dimension_filter_sql(column_name: str, value: str | None, param_name: str) -> tuple[str, dict[str, Any]]:
    normalized = normalize_filter_value(value)
    if normalized == ALL_FILTER_VALUE:
        return "", {}
    return f"AND {column_name} = :{param_name}", {param_name: normalized}


def _prepare_plan_meta_df(frame: pd.DataFrame) -> pd.DataFrame:
    columns = [
        PLAN_IDENTIFIER_COLUMN,
        STABLE_PLAN_IDENTIFIER_COLUMN,
        "accountName",
        "planCreatedAt",
        "latestOfflineDate",
        "planId",
        "planName",
        "typeName",
        "moduleName",
    ]
    if frame.empty:
        return pd.DataFrame(columns=columns)

    normalized = _ensure_date_columns(frame, ["planCreatedAt", "latestOfflineDate"])
    normalized[STABLE_PLAN_IDENTIFIER_COLUMN] = normalized.get(
        STABLE_PLAN_IDENTIFIER_COLUMN,
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized[PLAN_IDENTIFIER_COLUMN] = normalized[STABLE_PLAN_IDENTIFIER_COLUMN]
    normalized["accountName"] = normalized.get(
        "accountName",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized["accountName"] = normalized["accountName"].fillna(UNCATEGORIZED_ACCOUNT_VALUE)
    for column in ["planId", "planName", "typeName", "moduleName"]:
        normalized[column] = normalized.get(
            column,
            pd.Series(index=normalized.index, dtype="object"),
        ).map(_normalize_optional_text)
        normalized[column] = normalized[column].fillna("")
    normalized = normalized[normalized[PLAN_IDENTIFIER_COLUMN].notna()].copy()
    return normalized[columns].drop_duplicates(subset=[PLAN_IDENTIFIER_COLUMN], keep="first")


def _prepare_event_df(frame: pd.DataFrame) -> pd.DataFrame:
    columns = [
        "statDay",
        "accountName",
        "eventType",
        PLAN_IDENTIFIER_COLUMN,
        STABLE_PLAN_IDENTIFIER_COLUMN,
        "planId",
        "planName",
        "typeName",
        "moduleName",
        "materialRowCount",
        "newMaterialRowCount",
        "oldMaterialRowCount",
    ]
    if frame.empty:
        return pd.DataFrame(columns=columns)

    normalized = _ensure_date_columns(frame, ["statDay"])
    normalized[STABLE_PLAN_IDENTIFIER_COLUMN] = normalized.get(
        STABLE_PLAN_IDENTIFIER_COLUMN,
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    fallback_plan = normalized.get("planId", pd.Series(index=normalized.index, dtype="object")).map(
        _normalize_optional_text
    )
    normalized[PLAN_IDENTIFIER_COLUMN] = normalized[STABLE_PLAN_IDENTIFIER_COLUMN].where(
        normalized[STABLE_PLAN_IDENTIFIER_COLUMN].notna(),
        fallback_plan,
    )
    normalized["accountName"] = normalized.get(
        "accountName",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized["accountName"] = normalized["accountName"].fillna(UNCATEGORIZED_ACCOUNT_VALUE)
    for column in ["planId", "planName", "typeName", "moduleName", "eventType"]:
        normalized[column] = normalized.get(
            column,
            pd.Series(index=normalized.index, dtype="object"),
        ).map(_normalize_optional_text)
        normalized[column] = normalized[column].fillna("")
    for column in ["materialRowCount", "newMaterialRowCount", "oldMaterialRowCount"]:
        normalized[column] = pd.to_numeric(
            normalized.get(column, pd.Series(index=normalized.index, dtype="float64")),
            errors="coerce",
        ).fillna(0)
    normalized = normalized[normalized[PLAN_IDENTIFIER_COLUMN].notna()].copy()
    return normalized[columns]


def _prepare_snapshot_df(frame: pd.DataFrame) -> pd.DataFrame:
    columns = [
        "canonicalMaterialName",
        "primaryMaterialName",
        "firstOnlineDate",
        "lastOnlineDate",
        "actualOnlineDays",
        "historicalPlanCount",
    ]
    if frame.empty:
        return pd.DataFrame(columns=columns)

    normalized = _ensure_date_columns(frame, ["firstOnlineDate", "lastOnlineDate"])
    normalized["canonicalMaterialName"] = normalized.get(
        "canonicalMaterialName",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized["primaryMaterialName"] = normalized.get(
        "primaryMaterialName",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    for column in ["actualOnlineDays", "historicalPlanCount"]:
        normalized[column] = pd.to_numeric(
            normalized.get(column, pd.Series(index=normalized.index, dtype="float64")),
            errors="coerce",
        ).fillna(0)
    normalized = normalized[normalized["canonicalMaterialName"].notna()].copy()
    return normalized[columns].drop_duplicates(subset=["canonicalMaterialName"], keep="first")


def _prepare_plan_fact_df(
    frame: pd.DataFrame,
    snapshot_df: pd.DataFrame,
    *,
    end_date: date,
) -> pd.DataFrame:
    columns = [
        "statDay",
        "accountName",
        "canonicalMaterialName",
        "primaryMaterialName",
        "typeName",
        "moduleName",
        "planKey",
        STABLE_PLAN_IDENTIFIER_COLUMN,
        PLAN_IDENTIFIER_COLUMN,
        "planId",
        "planName",
        "planCreatedAt",
        "materialFirstOnlineDate",
        "materialAgeDays",
        "isMaterialLaunchDay",
        "hasAdsActivity",
        *PLAN_METRIC_COLUMNS,
    ]
    if frame.empty:
        return pd.DataFrame(columns=columns)

    normalized = _ensure_date_columns(frame, ["statDay", "planCreatedAt"])
    normalized[STABLE_PLAN_IDENTIFIER_COLUMN] = normalized.get(
        STABLE_PLAN_IDENTIFIER_COLUMN,
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized["planKey"] = normalized.get(
        "planKey",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized[PLAN_IDENTIFIER_COLUMN] = normalized[STABLE_PLAN_IDENTIFIER_COLUMN].where(
        normalized[STABLE_PLAN_IDENTIFIER_COLUMN].notna(),
        normalized["planKey"],
    )
    normalized["accountName"] = normalized.get(
        "accountName",
        pd.Series(index=normalized.index, dtype="object"),
    ).map(_normalize_optional_text)
    normalized["accountName"] = normalized["accountName"].fillna(UNCATEGORIZED_ACCOUNT_VALUE)
    for column in [
        "canonicalMaterialName",
        "primaryMaterialName",
        "typeName",
        "moduleName",
        "planId",
        "planName",
    ]:
        normalized[column] = normalized.get(
            column,
            pd.Series(index=normalized.index, dtype="object"),
        ).map(_normalize_optional_text)
        normalized[column] = normalized[column].fillna("")
    for column in PLAN_METRIC_COLUMNS:
        normalized[column] = pd.to_numeric(
            normalized.get(column, pd.Series(index=normalized.index, dtype="float64")),
            errors="coerce",
        ).fillna(0.0)

    normalized = normalized[
        normalized[PLAN_IDENTIFIER_COLUMN].notna() & normalized["canonicalMaterialName"].ne("")
    ].copy()
    if normalized.empty:
        return pd.DataFrame(columns=columns)

    snapshot_first_map = snapshot_df.set_index("canonicalMaterialName")["firstOnlineDate"].to_dict()
    fallback_first_map = (
        normalized.groupby("canonicalMaterialName", dropna=False)["statDay"].min().to_dict()
    )
    normalized["materialFirstOnlineDate"] = normalized["canonicalMaterialName"].map(snapshot_first_map)
    normalized["materialFirstOnlineDate"] = normalized["materialFirstOnlineDate"].where(
        normalized["materialFirstOnlineDate"].notna(),
        normalized["canonicalMaterialName"].map(fallback_first_map),
    )
    normalized["materialAgeDays"] = normalized["materialFirstOnlineDate"].map(
        lambda value: (end_date - value).days if isinstance(value, date) else None
    )
    normalized["hasAdsActivity"] = (
        (normalized["spend"] > 0)
        | (normalized["impressions"] > 0)
        | (normalized["clicks"] > 0)
        | (normalized.get("adsRowCount", pd.Series(index=normalized.index, dtype="float64")) > 0)
    )
    normalized["isMaterialLaunchDay"] = (
        normalized["materialFirstOnlineDate"].notna()
        & (normalized["materialFirstOnlineDate"] == normalized["statDay"])
        & normalized["hasAdsActivity"]
    )
    return normalized[columns]


def _fetch_plan_meta_df(
    engine: Engine,
    *,
    selected_type: str | None,
    selected_module: str | None,
) -> pd.DataFrame:
    type_filter_sql, type_filter_params = _build_dimension_filter_sql("typeName", selected_type, "selectedType")
    module_filter_sql, module_filter_params = _build_dimension_filter_sql(
        "moduleName",
        selected_module,
        "selectedModule",
    )
    query = f"""
    SELECT
        {STABLE_PLAN_IDENTIFIER_COLUMN} AS {STABLE_PLAN_IDENTIFIER_COLUMN},
        {ACCOUNT_NAME_COLUMN} AS accountName,
        MIN(CASE WHEN {EVENT_TYPE_COLUMN} = :newPlanEventType THEN statDay END) AS planCreatedAt,
        MAX(CASE WHEN {EVENT_TYPE_COLUMN} = :offlinePlanEventType THEN statDay END) AS latestOfflineDate,
        MIN(NULLIF(TRIM(planId), '')) AS planId,
        GROUP_CONCAT(DISTINCT NULLIF(TRIM(planName), '') ORDER BY planName SEPARATOR ' / ') AS planName,
        GROUP_CONCAT(DISTINCT NULLIF(TRIM(typeName), '') ORDER BY typeName SEPARATOR ' / ') AS typeName,
        GROUP_CONCAT(DISTINCT NULLIF(TRIM(moduleName), '') ORDER BY moduleName SEPARATOR ' / ') AS moduleName
    FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
    WHERE {STABLE_PLAN_IDENTIFIER_COLUMN} IS NOT NULL
      AND {STABLE_PLAN_IDENTIFIER_COLUMN} <> ''
      {type_filter_sql}
      {module_filter_sql}
    GROUP BY {STABLE_PLAN_IDENTIFIER_COLUMN}, {ACCOUNT_NAME_COLUMN}
    """
    frame = _execute_sql_dataframe(
        engine,
        query,
        {
            "newPlanEventType": EVENT_TYPE_NEW_PLAN,
            "offlinePlanEventType": EVENT_TYPE_OFFLINE_PLAN,
            **type_filter_params,
            **module_filter_params,
        },
    )
    return _prepare_plan_meta_df(frame)


def _fetch_event_df(
    engine: Engine,
    *,
    start_date: date,
    end_date: date,
    selected_type: str | None,
    selected_module: str | None,
) -> pd.DataFrame:
    type_filter_sql, type_filter_params = _build_dimension_filter_sql("typeName", selected_type, "selectedType")
    module_filter_sql, module_filter_params = _build_dimension_filter_sql(
        "moduleName",
        selected_module,
        "selectedModule",
    )
    query = f"""
    SELECT
        statDay,
        {ACCOUNT_NAME_COLUMN} AS accountName,
        {EVENT_TYPE_COLUMN} AS eventType,
        {STABLE_PLAN_IDENTIFIER_COLUMN} AS {STABLE_PLAN_IDENTIFIER_COLUMN},
        planId,
        planName,
        typeName,
        moduleName,
        materialRowCount,
        newMaterialRowCount,
        oldMaterialRowCount
    FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
    WHERE statDay >= :startDate
      AND statDay <= :endDate
      {type_filter_sql}
      {module_filter_sql}
    ORDER BY statDay ASC
    """
    frame = _execute_sql_dataframe(
        engine,
        query,
        {
            "startDate": start_date.isoformat(),
            "endDate": end_date.isoformat(),
            **type_filter_params,
            **module_filter_params,
        },
    )
    return _prepare_event_df(frame)


def _fetch_plan_fact_df(
    engine: Engine,
    *,
    start_date: date,
    end_date: date,
    selected_type: str | None,
    selected_module: str | None,
    snapshot_df: pd.DataFrame,
) -> pd.DataFrame:
    type_filter_sql, type_filter_params = _build_dimension_filter_sql("p.typeName", selected_type, "selectedType")
    module_filter_sql, module_filter_params = _build_dimension_filter_sql(
        "p.moduleName",
        selected_module,
        "selectedModule",
    )
    query = f"""
    WITH plan_account_map AS (
        SELECT
            {STABLE_PLAN_IDENTIFIER_COLUMN} AS {STABLE_PLAN_IDENTIFIER_COLUMN},
            MIN({ACCOUNT_NAME_COLUMN}) AS accountName,
            MIN(CASE WHEN {EVENT_TYPE_COLUMN} = :newPlanEventType THEN statDay END) AS planCreatedAt
        FROM {PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}
        WHERE {STABLE_PLAN_IDENTIFIER_COLUMN} IS NOT NULL
          AND {STABLE_PLAN_IDENTIFIER_COLUMN} <> ''
        GROUP BY {STABLE_PLAN_IDENTIFIER_COLUMN}
    )
    SELECT
        p.statDay,
        p.canonicalMaterialName,
        p.primaryMaterialName,
        p.typeName,
        p.moduleName,
        p.planKey,
        p.{STABLE_PLAN_IDENTIFIER_COLUMN} AS {STABLE_PLAN_IDENTIFIER_COLUMN},
        p.planId,
        p.planName,
        p.spend,
        p.impressions,
        p.clicks,
        p.messageEntry,
        p.messageOpen,
        p.messageLead,
        p.newLead,
        p.oldLead,
        p.invalidLead,
        p.validLead,
        m.accountName,
        m.planCreatedAt
    FROM {PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE} p
    LEFT JOIN plan_account_map m
      ON p.{STABLE_PLAN_IDENTIFIER_COLUMN} = m.{STABLE_PLAN_IDENTIFIER_COLUMN}
    WHERE p.statDay >= :startDate
      AND p.statDay <= :endDate
      {type_filter_sql}
      {module_filter_sql}
    ORDER BY p.statDay ASC
    """
    frame = _execute_sql_dataframe(
        engine,
        query,
        {
            "startDate": start_date.isoformat(),
            "endDate": end_date.isoformat(),
            "newPlanEventType": EVENT_TYPE_NEW_PLAN,
            **type_filter_params,
            **module_filter_params,
        },
    )
    return _prepare_plan_fact_df(frame, snapshot_df, end_date=end_date)


def _fetch_snapshot_df(engine: Engine) -> pd.DataFrame:
    query = f"""
    SELECT
        canonicalMaterialName,
        primaryMaterialName,
        firstOnlineDate,
        lastOnlineDate,
        actualOnlineDays,
        historicalPlanCount
    FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE}
    """
    frame = _execute_sql_dataframe(engine, query, {})
    return _prepare_snapshot_df(frame)


def _summarize_metric_frame(frame: pd.DataFrame) -> dict[str, Any]:
    metrics = {column: 0.0 for column in PLAN_METRIC_COLUMNS}
    if not frame.empty:
        for column in PLAN_METRIC_COLUMNS:
            if column in frame.columns:
                metrics[column] = _to_float(frame[column].sum())

    metrics["ctr"] = _safe_ratio(metrics["clicks"], metrics["impressions"])
    metrics["cpm"] = _safe_ratio(metrics["spend"] * 1000, metrics["impressions"])
    metrics["conversionRate"] = _safe_ratio(metrics["messageLead"], metrics["clicks"])
    metrics["costPerMessageLead"] = _safe_ratio(metrics["spend"], metrics["messageLead"])
    metrics["costPerValidLead"] = _safe_ratio(metrics["spend"], metrics["validLead"])
    metrics["frequency"] = None
    return metrics


def _serialize_metric_bundle(metrics: dict[str, Any]) -> dict[str, Any]:
    payload: dict[str, Any] = {}
    for key, value in metrics.items():
        if key == "frequency":
            payload[key] = None
            continue
        if key in COUNT_METRIC_KEYS:
            payload[key] = _to_int(value)
            continue
        payload[key] = round(_to_float(value), 6 if key in {"ctr", "cpm", "conversionRate", "costPerMessageLead", "costPerValidLead"} else 2)
    return payload


def _date_window_set(days: list[date], *, from_start: bool) -> set[date]:
    if not days:
        return set()
    if from_start:
        return set(days[:PLAN_LAUNCH_WINDOW_DAYS])
    return set(days[-PLAN_LAUNCH_WINDOW_DAYS:])


def _material_age_bucket(age_days: int | None) -> str:
    if age_days is None:
        return "未知"
    if age_days <= 3:
        return "0-3天"
    if age_days <= 7:
        return "4-7天"
    if age_days <= 14:
        return "8-14天"
    if age_days <= 30:
        return "15-30天"
    return "30天+"


def _build_age_distribution(age_values: list[int | None]) -> list[dict[str, Any]]:
    buckets = {
        "0-3天": 0,
        "4-7天": 0,
        "8-14天": 0,
        "15-30天": 0,
        "30天+": 0,
        "未知": 0,
    }
    for age_value in age_values:
        buckets[_material_age_bucket(age_value)] += 1
    ordered_labels = ["0-3天", "4-7天", "8-14天", "15-30天", "30天+", "未知"]
    return [{"bucket": label, "count": buckets[label]} for label in ordered_labels]


def _plan_survival_bucket(active_days: int | None) -> str:
    if active_days is None or active_days <= 0:
        return "未知"
    if active_days <= 3:
        return "1-3天"
    if active_days <= 7:
        return "4-7天"
    if active_days <= 14:
        return "8-14天"
    if active_days <= 30:
        return "15-30天"
    return "31天+"


def _build_plan_survival_distribution(
    plan_daily_df: pd.DataFrame,
    *,
    end_date: date,
) -> list[dict[str, Any]]:
    ordered_labels = ["1-3天", "4-7天", "8-14天", "15-30天", "31天+", "未知"]
    buckets = {label: 0 for label in ordered_labels}
    if plan_daily_df.empty:
        return [{"bucket": label, "count": 0} for label in ordered_labels]

    end_active_plan_ids = (
        plan_daily_df[
            (plan_daily_df["statDay"] == end_date) & plan_daily_df["hasDeliverySignal"]
        ][PLAN_IDENTIFIER_COLUMN]
        .dropna()
        .astype(str)
        .unique()
        .tolist()
    )
    if not end_active_plan_ids:
        return [{"bucket": label, "count": 0} for label in ordered_labels]

    active_day_counts = (
        plan_daily_df[
            plan_daily_df["hasDeliverySignal"]
            & plan_daily_df[PLAN_IDENTIFIER_COLUMN].isin(end_active_plan_ids)
        ]
        .groupby(PLAN_IDENTIFIER_COLUMN, dropna=False)["statDay"]
        .nunique()
        .tolist()
    )
    for active_days in active_day_counts:
        buckets[_plan_survival_bucket(_to_int(active_days))] += 1
    return [{"bucket": label, "count": buckets[label]} for label in ordered_labels]


def _build_scope_summary(
    *,
    plan_daily_df: pd.DataFrame,
    event_df: pd.DataFrame,
    active_material_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> dict[str, Any]:
    end_plan_rows = plan_daily_df[
        (plan_daily_df["statDay"] == end_date) & plan_daily_df["hasDeliverySignal"]
    ]
    new_plan_count = _to_int((event_df["eventType"] == EVENT_TYPE_NEW_PLAN).sum()) if not event_df.empty else 0
    offline_plan_count = (
        _to_int((event_df["eventType"] == EVENT_TYPE_OFFLINE_PLAN).sum()) if not event_df.empty else 0
    )
    online_material_count = 0
    new_material_count = 0
    old_material_count = 0
    age_values: list[int | None] = []
    if not active_material_df.empty:
        material_scope_df = active_material_df.drop_duplicates(subset=["canonicalMaterialName"]).copy()
        online_material_count = len(material_scope_df)
        new_material_count = _to_int(
            (
                material_scope_df["materialFirstOnlineDate"].notna()
                & (material_scope_df["materialFirstOnlineDate"] >= start_date)
                & (material_scope_df["materialFirstOnlineDate"] <= end_date)
            ).sum()
        )
        old_material_count = max(online_material_count - new_material_count, 0)
        age_values = material_scope_df["materialAgeDays"].tolist()

    valid_age_values = [value for value in age_values if isinstance(value, int)]
    plan_active_day_values: list[int] = []
    if not end_plan_rows.empty:
        active_day_counts = (
            plan_daily_df[
                plan_daily_df["hasDeliverySignal"]
                & plan_daily_df[PLAN_IDENTIFIER_COLUMN].isin(
                    end_plan_rows[PLAN_IDENTIFIER_COLUMN].dropna().astype(str).tolist()
                )
            ]
            .groupby(PLAN_IDENTIFIER_COLUMN, dropna=False)["statDay"]
            .nunique()
            .tolist()
        )
        plan_active_day_values = [_to_int(value) for value in active_day_counts if _to_int(value) > 0]
    range_metrics = _summarize_metric_frame(plan_daily_df)
    return {
        "accountCount": int(plan_daily_df["accountName"].nunique()) if not plan_daily_df.empty else 0,
        "activePlanCount": int(end_plan_rows[PLAN_IDENTIFIER_COLUMN].nunique()) if not end_plan_rows.empty else 0,
        "recentNewPlanCount": new_plan_count,
        "recentOfflinePlanCount": offline_plan_count,
        "planNetChange": new_plan_count - offline_plan_count,
        "onlineMaterialCount": online_material_count,
        "newMaterialCount": new_material_count,
        "oldMaterialCount": old_material_count,
        "averageMaterialAgeDays": round(sum(valid_age_values) / len(valid_age_values), 1) if valid_age_values else None,
        "medianMaterialAgeDays": median(valid_age_values) if valid_age_values else None,
        "averagePlanActiveDays": round(sum(plan_active_day_values) / len(plan_active_day_values), 1)
        if plan_active_day_values
        else None,
        "medianPlanActiveDays": median(plan_active_day_values) if plan_active_day_values else None,
        "rangeMetrics": _serialize_metric_bundle(range_metrics),
        "frequency": None,
    }


def _assess_recent_plan(
    *,
    is_recent_new_plan: bool,
    is_active: bool,
    launch_metrics: dict[str, Any],
    current_metrics: dict[str, Any],
    latest_offline_date: date | None,
    range_end: date,
) -> tuple[str, str]:
    if not is_recent_new_plan:
        if is_active:
            return "运行中", "该计划不是本期新建计划，当前仍在持续投放。"
        if isinstance(latest_offline_date, date) and latest_offline_date <= range_end:
            return "本期下线", "该计划在当前观察区间内已经停止投放。"
        return "区间观察", "该计划在当前区间存在数据，但不属于近期新建计划。"

    current_spend = _to_float(current_metrics.get("spend"))
    launch_spend = _to_float(launch_metrics.get("spend"))
    current_lead = _to_float(current_metrics.get("messageLead"))
    launch_lead = _to_float(launch_metrics.get("messageLead"))
    current_valid = _to_float(current_metrics.get("validLead"))
    launch_ctr = _to_float(launch_metrics.get("ctr"))
    current_ctr = _to_float(current_metrics.get("ctr"))
    launch_cpl = _to_float(launch_metrics.get("costPerMessageLead"))
    current_cpl = _to_float(current_metrics.get("costPerMessageLead"))

    if current_spend <= 0 and current_lead <= 0:
        return "尚未起量", "近三日仍未形成有效消耗或留资，暂时看不到起量信号。"
    if current_lead > launch_lead and (current_cpl == 0 or launch_cpl == 0 or current_cpl <= launch_cpl * 1.2):
        return "值得继续放量", "近三日留资优于启动窗口，且成本没有明显走坏。"
    if current_valid > 0 or current_lead > 0:
        return "有效改善", "计划已经形成留资或有效线索，建议继续跟踪放量质量。"
    if current_ctr >= launch_ctr and current_spend >= launch_spend:
        return "起量观察", "近三日消耗和点击率均有承接，仍处于继续验证阶段。"
    return "待继续观察", "样本已经开始积累，但还不能确认是否值得持续放量。"


def _build_plan_overview_row(
    *,
    plan_identifier: str,
    plan_history_df: pd.DataFrame,
    plan_meta_row: dict[str, Any] | None,
    plan_active_material_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> dict[str, Any]:
    ordered_history = plan_history_df.sort_values("statDay", ascending=True).copy()
    active_history = ordered_history[ordered_history["hasDeliverySignal"]].copy()
    active_days = list(active_history["statDay"].dropna().drop_duplicates())
    launch_days = _date_window_set(active_days, from_start=True)
    current_days = _date_window_set(active_days, from_start=False)
    launch_metrics = _summarize_metric_frame(active_history[active_history["statDay"].isin(launch_days)])
    current_metrics = _summarize_metric_frame(active_history[active_history["statDay"].isin(current_days)])
    range_metrics = _summarize_metric_frame(ordered_history)
    current_snapshot = ordered_history[ordered_history["statDay"] == end_date].tail(1)
    if current_snapshot.empty:
        current_snapshot = ordered_history.tail(1)
    current_snapshot_date = current_snapshot["statDay"].iloc[0] if not current_snapshot.empty else None
    created_at = None
    latest_offline_date = None
    if plan_meta_row:
        created_at = plan_meta_row.get("planCreatedAt")
        latest_offline_date = plan_meta_row.get("latestOfflineDate")
    if not isinstance(created_at, date) and active_days:
        created_at = active_days[0]

    current_material_scope = plan_active_material_df.drop_duplicates(
        subset=["canonicalMaterialName"],
        keep="first",
    )
    age_values = current_material_scope["materialAgeDays"].tolist() if not current_material_scope.empty else []
    valid_age_values = [value for value in age_values if isinstance(value, int)]
    new_material_count = 0
    if isinstance(created_at, date) and not current_material_scope.empty:
        new_material_count = _to_int(
            (
                current_material_scope["materialFirstOnlineDate"].notna()
                & (current_material_scope["materialFirstOnlineDate"] >= created_at)
            ).sum()
        )
    old_material_count = max(len(current_material_scope) - new_material_count, 0)
    is_recent_new_plan = isinstance(created_at, date) and start_date <= created_at <= end_date
    status_label, status_note = _assess_recent_plan(
        is_recent_new_plan=is_recent_new_plan,
        is_active=bool(
            not current_snapshot.empty and bool(current_snapshot["hasDeliverySignal"].iloc[0])
        ),
        launch_metrics=launch_metrics,
        current_metrics=current_metrics,
        latest_offline_date=latest_offline_date if isinstance(latest_offline_date, date) else None,
        range_end=end_date,
    )

    return {
        "planIdentifier": plan_identifier,
        "accountName": _first_nonblank(ordered_history["accountName"]) if not ordered_history.empty else "",
        "planId": _first_nonblank(ordered_history["planId"]) if not ordered_history.empty else "",
        "planName": _first_nonblank(ordered_history["planName"]) if not ordered_history.empty else "",
        "typeName": _join_unique_text(ordered_history["typeName"]) if not ordered_history.empty else "",
        "moduleName": _join_unique_text(ordered_history["moduleName"]) if not ordered_history.empty else "",
        "createdAt": _serialize_date(created_at),
        "latestActiveDate": _serialize_date(active_days[-1]) if active_days else "",
        "currentSnapshotDate": _serialize_date(current_snapshot_date),
        "isActive": bool(
            not current_snapshot.empty and bool(current_snapshot["hasDeliverySignal"].iloc[0])
        ),
        "activeDays": len(active_days),
        "onlineMaterialCount": len(current_material_scope),
        "newMaterialCount": new_material_count,
        "oldMaterialCount": old_material_count,
        "averageMaterialAgeDays": round(sum(valid_age_values) / len(valid_age_values), 1) if valid_age_values else None,
        "medianMaterialAgeDays": median(valid_age_values) if valid_age_values else None,
        "rangeMetrics": _serialize_metric_bundle(range_metrics),
        "launchWindow": _serialize_metric_bundle(launch_metrics),
        "recentWindow": _serialize_metric_bundle(current_metrics),
        "statusLabel": status_label,
        "statusNote": status_note,
        "isRecentNewPlan": is_recent_new_plan,
        "frequency": None,
    }


def _build_scope_trend(
    *,
    start_date: date,
    end_date: date,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    event_df: pd.DataFrame,
) -> list[dict[str, Any]]:
    if plan_daily_df.empty and plan_fact_df.empty and event_df.empty:
        return [
            {
                "date": day.isoformat(),
                "newPlanCount": 0,
                "offlinePlanCount": 0,
                "activePlanCount": 0,
                "onlineMaterialCount": 0,
                "newMaterialCount": 0,
                "oldMaterialCount": 0,
                "metrics": _serialize_metric_bundle(_summarize_metric_frame(pd.DataFrame())),
                "frequency": None,
            }
            for day in _iterate_dates(start_date, end_date)
        ]

    plan_day_map: dict[date, dict[str, Any]] = {}
    if not plan_daily_df.empty:
        grouped = (
            plan_daily_df.groupby("statDay", dropna=False)
            .agg(
                spend=("spend", "sum"),
                impressions=("impressions", "sum"),
                clicks=("clicks", "sum"),
                messageEntry=("messageEntry", "sum"),
                messageOpen=("messageOpen", "sum"),
                messageLead=("messageLead", "sum"),
                newLead=("newLead", "sum"),
                oldLead=("oldLead", "sum"),
                invalidLead=("invalidLead", "sum"),
                validLead=("validLead", "sum"),
                activePlanCount=(PLAN_IDENTIFIER_COLUMN, lambda value: value.nunique()),
            )
            .reset_index()
        )
        for row in grouped.to_dict("records"):
            plan_day_map[row["statDay"]] = row

    material_day_map: dict[date, dict[str, Any]] = {}
    if not plan_fact_df.empty:
        active_df = plan_fact_df[plan_fact_df["hasAdsActivity"]].copy()
        if not active_df.empty:
            material_grouped = (
                active_df.groupby("statDay", dropna=False)
                .agg(onlineMaterialCount=("canonicalMaterialName", "nunique"))
                .reset_index()
            )
            launch_grouped = (
                active_df[active_df["isMaterialLaunchDay"]]
                .groupby("statDay", dropna=False)
                .agg(newMaterialCount=("canonicalMaterialName", "nunique"))
                .reset_index()
            )
            launch_map = {
                row["statDay"]: _to_int(row["newMaterialCount"])
                for row in launch_grouped.to_dict("records")
            }
            for row in material_grouped.to_dict("records"):
                stat_day = row["statDay"]
                online_count = _to_int(row["onlineMaterialCount"])
                new_count = launch_map.get(stat_day, 0)
                material_day_map[stat_day] = {
                    "onlineMaterialCount": online_count,
                    "newMaterialCount": new_count,
                    "oldMaterialCount": max(online_count - new_count, 0),
                }

    event_day_map: dict[date, dict[str, Any]] = {}
    if not event_df.empty:
        grouped = (
            event_df.groupby("statDay", dropna=False)
            .agg(
                newPlanCount=(
                    "eventType",
                    lambda values: _to_int((values == EVENT_TYPE_NEW_PLAN).sum()),
                ),
                offlinePlanCount=(
                    "eventType",
                    lambda values: _to_int((values == EVENT_TYPE_OFFLINE_PLAN).sum()),
                ),
            )
            .reset_index()
        )
        for row in grouped.to_dict("records"):
            event_day_map[row["statDay"]] = row

    trend_rows: list[dict[str, Any]] = []
    for day in _iterate_dates(start_date, end_date):
        plan_day = plan_day_map.get(day, {})
        material_day = material_day_map.get(day, {})
        event_day = event_day_map.get(day, {})
        metrics = _serialize_metric_bundle(
            _summarize_metric_frame(pd.DataFrame([plan_day])) if plan_day else _summarize_metric_frame(pd.DataFrame())
        )
        trend_rows.append(
            {
                "date": day.isoformat(),
                "newPlanCount": _to_int(event_day.get("newPlanCount")),
                "offlinePlanCount": _to_int(event_day.get("offlinePlanCount")),
                "activePlanCount": _to_int(plan_day.get("activePlanCount")),
                "onlineMaterialCount": _to_int(material_day.get("onlineMaterialCount")),
                "newMaterialCount": _to_int(material_day.get("newMaterialCount")),
                "oldMaterialCount": _to_int(material_day.get("oldMaterialCount")),
                "metrics": metrics,
                "frequency": None,
            }
        )
    return trend_rows


def _build_account_rows(
    *,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    event_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> list[dict[str, Any]]:
    account_names = sorted(
        {
            *_to_nonempty_account_names(plan_daily_df),
            *_to_nonempty_account_names(plan_fact_df),
            *_to_nonempty_account_names(event_df),
        }
    )
    rows: list[dict[str, Any]] = []
    end_active_fact = plan_fact_df[
        plan_fact_df["hasAdsActivity"] & (plan_fact_df["statDay"] == end_date)
    ].copy()

    for account_name in account_names:
        account_plan_daily = plan_daily_df[plan_daily_df["accountName"] == account_name].copy()
        account_event_df = event_df[event_df["accountName"] == account_name].copy()
        account_active_material_df = end_active_fact[end_active_fact["accountName"] == account_name].copy()
        summary = _build_scope_summary(
            plan_daily_df=account_plan_daily,
            event_df=account_event_df,
            active_material_df=account_active_material_df,
            start_date=start_date,
            end_date=end_date,
        )
        rows.append(
            {
                "accountName": account_name,
                "activePlanCount": summary["activePlanCount"],
                "recentNewPlanCount": summary["recentNewPlanCount"],
                "recentOfflinePlanCount": summary["recentOfflinePlanCount"],
                "planNetChange": summary["planNetChange"],
                "onlineMaterialCount": summary["onlineMaterialCount"],
                "newMaterialCount": summary["newMaterialCount"],
                "oldMaterialCount": summary["oldMaterialCount"],
                "averageMaterialAgeDays": summary["averageMaterialAgeDays"],
                "medianMaterialAgeDays": summary["medianMaterialAgeDays"],
                "averagePlanActiveDays": summary["averagePlanActiveDays"],
                "medianPlanActiveDays": summary["medianPlanActiveDays"],
                "metrics": summary["rangeMetrics"],
                "frequency": None,
            }
        )

    rows.sort(
        key=lambda row: (
            -_to_int(row["activePlanCount"]),
            -_to_float((row.get("metrics") or {}).get("spend")),
            row["accountName"],
        )
    )
    return rows


def _to_nonempty_account_names(frame: pd.DataFrame) -> list[str]:
    if frame.empty or "accountName" not in frame.columns:
        return []
    return [value for value in frame["accountName"].dropna().astype(str).unique().tolist() if value]


def _split_filter_values(value: Any) -> list[str]:
    normalized = _normalize_optional_text(value)
    if not normalized:
        return []

    return [item.strip() for item in normalized.split(" / ") if item.strip()]


def _build_filter_option_payload(values: list[str], all_label: str) -> list[dict[str, str]]:
    options = [{"value": ALL_FILTER_VALUE, "label": all_label}]
    options.extend({"value": value, "label": value} for value in sorted({value for value in values if value}))
    return options


def _build_filter_options(
    all_plan_meta_df: pd.DataFrame,
    scoped_plan_meta_df: pd.DataFrame,
) -> dict[str, list[dict[str, str]]]:
    type_values: list[str] = []
    module_values: list[str] = []

    if not all_plan_meta_df.empty:
        for value in all_plan_meta_df.get("typeName", pd.Series(dtype="object")).tolist():
            type_values.extend(_split_filter_values(value))
        for value in all_plan_meta_df.get("moduleName", pd.Series(dtype="object")).tolist():
            module_values.extend(_split_filter_values(value))

    return {
        "typeOptions": _build_filter_option_payload(type_values, "全部类型"),
        "moduleOptions": _build_filter_option_payload(module_values, "全部模块"),
        "accountOptions": _build_filter_option_payload(
            _to_nonempty_account_names(scoped_plan_meta_df),
            "全部账户",
        ),
    }
def _filter_frame_by_selected_account(
    frame: pd.DataFrame,
    selected_account: str,
) -> pd.DataFrame:
    if frame.empty or "accountName" not in frame.columns or selected_account == ALL_FILTER_VALUE:
        return frame

    return frame[frame["accountName"] == selected_account].copy()


def _build_recent_new_plan_rows(
    *,
    plan_meta_df: pd.DataFrame,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> list[dict[str, Any]]:
    if plan_meta_df.empty or plan_daily_df.empty:
        return []

    end_active_materials = plan_fact_df[
        plan_fact_df["hasAdsActivity"] & (plan_fact_df["statDay"] == end_date)
    ].copy()
    plan_meta_map = {
        str(row[PLAN_IDENTIFIER_COLUMN]): row
        for row in plan_meta_df.to_dict("records")
        if row.get(PLAN_IDENTIFIER_COLUMN)
    }
    rows: list[dict[str, Any]] = []
    recent_plan_meta = plan_meta_df[
        plan_meta_df["planCreatedAt"].notna()
        & (plan_meta_df["planCreatedAt"] >= start_date)
        & (plan_meta_df["planCreatedAt"] <= end_date)
    ].copy()
    for plan_identifier in recent_plan_meta[PLAN_IDENTIFIER_COLUMN].tolist():
        plan_history_df = plan_daily_df[plan_daily_df[PLAN_IDENTIFIER_COLUMN] == plan_identifier].copy()
        if plan_history_df.empty:
            continue
        plan_active_material_df = end_active_materials[
            end_active_materials[PLAN_IDENTIFIER_COLUMN] == plan_identifier
        ].copy()
        rows.append(
            _build_plan_overview_row(
                plan_identifier=str(plan_identifier),
                plan_history_df=plan_history_df,
                plan_meta_row=plan_meta_map.get(str(plan_identifier)),
                plan_active_material_df=plan_active_material_df,
                start_date=start_date,
                end_date=end_date,
            )
        )

    rows.sort(
        key=lambda row: (
            0 if row["statusLabel"] == "值得继续放量" else 1 if row["statusLabel"] == "有效改善" else 2,
            -_to_float((row.get("recentWindow") or {}).get("spend")),
            row["planName"] or row["planId"],
        )
    )
    return rows[:12]


def _build_recent_event_rows(event_df: pd.DataFrame) -> list[dict[str, Any]]:
    if event_df.empty:
        return []
    ordered = event_df.sort_values(["statDay", "accountName", "planName"], ascending=[False, True, True])
    rows: list[dict[str, Any]] = []
    for row in ordered.head(16).to_dict("records"):
        rows.append(
            {
                "date": _serialize_date(row.get("statDay")),
                "accountName": row.get("accountName") or "",
                "eventType": row.get("eventType") or "",
                "eventLabel": "新增计划" if row.get("eventType") == EVENT_TYPE_NEW_PLAN else "下线计划",
                "planId": row.get("planId") or "",
                "planName": row.get("planName") or "",
                "materialRowCount": _to_int(row.get("materialRowCount")),
                "newMaterialRowCount": _to_int(row.get("newMaterialRowCount")),
                "oldMaterialRowCount": _to_int(row.get("oldMaterialRowCount")),
            }
        )
    return rows


def _build_account_detail(
    *,
    focus_account: str,
    plan_meta_df: pd.DataFrame,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    event_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> dict[str, Any] | None:
    if focus_account == ALL_FILTER_VALUE:
        return None

    account_plan_daily = plan_daily_df[plan_daily_df["accountName"] == focus_account].copy()
    account_event_df = event_df[event_df["accountName"] == focus_account].copy()
    account_end_active_materials = plan_fact_df[
        plan_fact_df["hasAdsActivity"]
        & (plan_fact_df["statDay"] == end_date)
        & (plan_fact_df["accountName"] == focus_account)
    ].copy()
    if account_plan_daily.empty and account_event_df.empty:
        return None

    summary = _build_scope_summary(
        plan_daily_df=account_plan_daily,
        event_df=account_event_df,
        active_material_df=account_end_active_materials,
        start_date=start_date,
        end_date=end_date,
    )
    trend = _build_scope_trend(
        start_date=start_date,
        end_date=end_date,
        plan_daily_df=account_plan_daily,
        plan_fact_df=plan_fact_df[plan_fact_df["accountName"] == focus_account].copy(),
        event_df=account_event_df,
    )
    plan_meta_map = {
        str(row[PLAN_IDENTIFIER_COLUMN]): row
        for row in plan_meta_df[plan_meta_df["accountName"] == focus_account].to_dict("records")
        if row.get(PLAN_IDENTIFIER_COLUMN)
    }
    plan_rows: list[dict[str, Any]] = []
    account_active_materials = plan_fact_df[
        plan_fact_df["hasAdsActivity"]
        & (plan_fact_df["statDay"] == end_date)
        & (plan_fact_df["accountName"] == focus_account)
    ].copy()
    for plan_identifier in account_plan_daily[PLAN_IDENTIFIER_COLUMN].dropna().astype(str).unique().tolist():
        plan_history_df = account_plan_daily[
            account_plan_daily[PLAN_IDENTIFIER_COLUMN] == plan_identifier
        ].copy()
        plan_active_material_df = account_active_materials[
            account_active_materials[PLAN_IDENTIFIER_COLUMN] == plan_identifier
        ].copy()
        plan_rows.append(
            _build_plan_overview_row(
                plan_identifier=plan_identifier,
                plan_history_df=plan_history_df,
                plan_meta_row=plan_meta_map.get(plan_identifier),
                plan_active_material_df=plan_active_material_df,
                start_date=start_date,
                end_date=end_date,
            )
        )
    plan_rows.sort(
        key=lambda row: (
            0 if row["isActive"] else 1,
            -_to_float((row.get("rangeMetrics") or {}).get("spend")),
            row["planName"] or row["planId"],
        )
    )
    return {
        "accountName": focus_account,
        "summary": summary,
        "trend": trend,
        "plans": plan_rows,
        "recentEvents": _build_recent_event_rows(account_event_df),
    }


def _build_plan_trend(
    *,
    start_date: date,
    end_date: date,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
) -> list[dict[str, Any]]:
    plan_day_map = {
        row["statDay"]: row
        for row in plan_daily_df.to_dict("records")
    }
    material_day_map: dict[date, dict[str, Any]] = {}
    active_df = plan_fact_df[plan_fact_df["hasAdsActivity"]].copy()
    if not active_df.empty:
        grouped = (
            active_df.groupby("statDay", dropna=False)
            .agg(
                onlineMaterialCount=("canonicalMaterialName", "nunique"),
                newMaterialCount=(
                    "isMaterialLaunchDay",
                    lambda values: _to_int(pd.Series(values).sum()),
                ),
            )
            .reset_index()
        )
        for row in grouped.to_dict("records"):
            online_count = _to_int(row.get("onlineMaterialCount"))
            new_count = _to_int(row.get("newMaterialCount"))
            material_day_map[row["statDay"]] = {
                "onlineMaterialCount": online_count,
                "newMaterialCount": new_count,
                "oldMaterialCount": max(online_count - new_count, 0),
            }
    rows: list[dict[str, Any]] = []
    for day in _iterate_dates(start_date, end_date):
        plan_row = plan_day_map.get(day, {})
        material_row = material_day_map.get(day, {})
        rows.append(
            {
                "date": day.isoformat(),
                "onlineMaterialCount": _to_int(material_row.get("onlineMaterialCount")),
                "newMaterialCount": _to_int(material_row.get("newMaterialCount")),
                "oldMaterialCount": _to_int(material_row.get("oldMaterialCount")),
                "metrics": _serialize_metric_bundle(
                    _summarize_metric_frame(pd.DataFrame([plan_row])) if plan_row else _summarize_metric_frame(pd.DataFrame())
                ),
                "frequency": None,
            }
        )
    return rows


def _build_material_rows(
    *,
    plan_fact_df: pd.DataFrame,
    plan_identifier: str,
    plan_created_at: date | None,
    end_date: date,
    plan_total_metrics: dict[str, Any],
) -> list[dict[str, Any]]:
    target_df = plan_fact_df[
        (plan_fact_df[PLAN_IDENTIFIER_COLUMN] == plan_identifier) & plan_fact_df["hasAdsActivity"]
    ].copy()
    if target_df.empty:
        return []

    grouped = (
        target_df.groupby("canonicalMaterialName", dropna=False)
        .agg(
            primaryMaterialName=("primaryMaterialName", _first_nonblank),
            firstPlanOnlineDate=("statDay", "min"),
            lastPlanOnlineDate=("statDay", "max"),
            activeDays=("statDay", pd.Series.nunique),
            materialFirstOnlineDate=("materialFirstOnlineDate", "min"),
            materialAgeDays=("materialAgeDays", "min"),
            spend=("spend", "sum"),
            impressions=("impressions", "sum"),
            clicks=("clicks", "sum"),
            messageEntry=("messageEntry", "sum"),
            messageOpen=("messageOpen", "sum"),
            messageLead=("messageLead", "sum"),
            validLead=("validLead", "sum"),
            currentOnline=(
                "statDay",
                lambda values: bool((pd.Series(values) == end_date).any()),
            ),
        )
        .reset_index()
    )
    material_rows: list[dict[str, Any]] = []
    total_spend = _to_float(plan_total_metrics.get("spend"))
    total_message_lead = _to_float(plan_total_metrics.get("messageLead"))
    for row in grouped.to_dict("records"):
        metrics = _serialize_metric_bundle(
            _summarize_metric_frame(pd.DataFrame([row]))
        )
        is_new_relative_to_plan = False
        material_first_online = row.get("materialFirstOnlineDate")
        if isinstance(plan_created_at, date) and isinstance(material_first_online, date):
            is_new_relative_to_plan = material_first_online >= plan_created_at
        material_rows.append(
            {
                "canonicalMaterialName": row.get("canonicalMaterialName") or "",
                "primaryMaterialName": row.get("primaryMaterialName") or "",
                "firstPlanOnlineDate": _serialize_date(row.get("firstPlanOnlineDate")),
                "lastPlanOnlineDate": _serialize_date(row.get("lastPlanOnlineDate")),
                "firstOnlineDate": _serialize_date(material_first_online),
                "activeDays": _to_int(row.get("activeDays")),
                "ageDays": row.get("materialAgeDays") if isinstance(row.get("materialAgeDays"), int) else None,
                "ageBucket": _material_age_bucket(row.get("materialAgeDays") if isinstance(row.get("materialAgeDays"), int) else None),
                "isCurrentOnline": bool(row.get("currentOnline")),
                "isNewRelativeToPlan": is_new_relative_to_plan,
                "metrics": metrics,
                "spendShare": round(_safe_ratio(_to_float(row.get("spend")), total_spend), 6),
                "messageLeadShare": round(
                    _safe_ratio(_to_float(row.get("messageLead")), total_message_lead),
                    6,
                ),
                "frequency": None,
            }
        )
    material_rows.sort(
        key=lambda row: (
            0 if row["isCurrentOnline"] else 1,
            -_to_float((row.get("metrics") or {}).get("spend")),
            -_to_float((row.get("metrics") or {}).get("messageLead")),
            row["canonicalMaterialName"],
        )
    )
    return material_rows


def _build_material_launch_impacts(
    *,
    plan_daily_df: pd.DataFrame,
    material_rows: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    impacts: list[dict[str, Any]] = []
    if plan_daily_df.empty:
        return impacts

    trend_df = plan_daily_df.sort_values("statDay", ascending=True).copy()
    for material_row in material_rows[:12]:
        launch_date_text = material_row.get("firstPlanOnlineDate") or ""
        if not launch_date_text:
            continue
        launch_date = parse_iso_date(launch_date_text, "launchDate")
        pre_start = launch_date - timedelta(days=PLAN_LAUNCH_WINDOW_DAYS)
        pre_df = trend_df[
            (trend_df["statDay"] >= pre_start) & (trend_df["statDay"] < launch_date)
        ].copy()
        post_end = launch_date + timedelta(days=PLAN_LAUNCH_WINDOW_DAYS - 1)
        post_df = trend_df[
            (trend_df["statDay"] >= launch_date) & (trend_df["statDay"] <= post_end)
        ].copy()
        pre_metrics = _summarize_metric_frame(pre_df)
        post_metrics = _summarize_metric_frame(post_df)
        ctr_delta = _change_ratio(_to_float(post_metrics.get("ctr")), _to_float(pre_metrics.get("ctr")))
        lead_delta = _change_ratio(
            _to_float(post_metrics.get("messageLead")),
            _to_float(pre_metrics.get("messageLead")),
        )
        cpl_delta = _change_ratio(
            _to_float(post_metrics.get("costPerMessageLead")),
            _to_float(pre_metrics.get("costPerMessageLead")),
        )
        if pre_df.empty:
            impact_label = "样本不足"
            impact_note = "素材上线前没有足够的计划窗口，暂时只能观察上线后表现。"
        elif lead_delta > 0 and ctr_delta >= -0.05:
            impact_label = "效果改善"
            impact_note = "素材上线后，计划留资表现较上线前更好。"
        elif cpl_delta > 0.15 and lead_delta <= 0:
            impact_label = "成本承压"
            impact_note = "素材上线后成本走高，且留资没有同步改善。"
        else:
            impact_label = "继续观察"
            impact_note = "素材已经开始影响计划表现，但仍需要更多样本确认。"

        impacts.append(
            {
                "canonicalMaterialName": material_row["canonicalMaterialName"],
                "primaryMaterialName": material_row["primaryMaterialName"],
                "firstPlanOnlineDate": launch_date_text,
                "preWindow": _serialize_metric_bundle(pre_metrics),
                "postWindow": _serialize_metric_bundle(post_metrics),
                "ctrChangeRate": round(ctr_delta, 6),
                "messageLeadChangeRate": round(lead_delta, 6),
                "costPerMessageLeadChangeRate": round(cpl_delta, 6),
                "impactLabel": impact_label,
                "impactNote": impact_note,
                "frequency": None,
            }
        )
    impacts.sort(
        key=lambda row: (
            0 if row["impactLabel"] == "效果改善" else 1 if row["impactLabel"] == "继续观察" else 2,
            row["firstPlanOnlineDate"],
        ),
        reverse=True,
    )
    return impacts[:8]


def _build_plan_detail(
    *,
    focus_plan_identifier: str | None,
    plan_meta_df: pd.DataFrame,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> dict[str, Any] | None:
    normalized_plan_identifier = _normalize_optional_text(focus_plan_identifier)
    if not normalized_plan_identifier:
        return None

    target_plan_daily = plan_daily_df[
        plan_daily_df[PLAN_IDENTIFIER_COLUMN] == normalized_plan_identifier
    ].copy()
    target_plan_fact = plan_fact_df[
        plan_fact_df[PLAN_IDENTIFIER_COLUMN] == normalized_plan_identifier
    ].copy()
    if target_plan_daily.empty and target_plan_fact.empty:
        return None

    plan_meta_row = None
    target_meta_df = plan_meta_df[
        plan_meta_df[PLAN_IDENTIFIER_COLUMN] == normalized_plan_identifier
    ].copy()
    if not target_meta_df.empty:
        plan_meta_row = target_meta_df.iloc[0].to_dict()

    created_at = plan_meta_row.get("planCreatedAt") if plan_meta_row else None
    range_metrics = _summarize_metric_frame(target_plan_daily)
    current_snapshot_df = target_plan_daily[target_plan_daily["statDay"] == end_date].tail(1)
    if current_snapshot_df.empty:
        current_snapshot_df = target_plan_daily.sort_values("statDay").tail(1)
    current_metrics = _summarize_metric_frame(current_snapshot_df)
    material_rows = _build_material_rows(
        plan_fact_df=target_plan_fact,
        plan_identifier=normalized_plan_identifier,
        plan_created_at=created_at if isinstance(created_at, date) else None,
        end_date=end_date,
        plan_total_metrics=range_metrics,
    )
    age_values = [row["ageDays"] for row in material_rows]
    valid_age_values = [value for value in age_values if isinstance(value, int)]
    active_history_days = list(
        target_plan_daily[target_plan_daily["hasDeliverySignal"]]["statDay"].dropna().drop_duplicates()
    )
    launch_days = _date_window_set(active_history_days, from_start=True)
    recent_days = _date_window_set(active_history_days, from_start=False)
    launch_metrics = _summarize_metric_frame(
        target_plan_daily[target_plan_daily["statDay"].isin(launch_days)]
    )
    recent_metrics = _summarize_metric_frame(
        target_plan_daily[target_plan_daily["statDay"].isin(recent_days)]
    )
    comparison = {
        "spendChangeRate": round(
            _change_ratio(_to_float(recent_metrics.get("spend")), _to_float(launch_metrics.get("spend"))),
            6,
        ),
        "ctrChangeRate": round(
            _change_ratio(_to_float(recent_metrics.get("ctr")), _to_float(launch_metrics.get("ctr"))),
            6,
        ),
        "messageLeadChangeRate": round(
            _change_ratio(
                _to_float(recent_metrics.get("messageLead")),
                _to_float(launch_metrics.get("messageLead")),
            ),
            6,
        ),
        "costPerMessageLeadChangeRate": round(
            _change_ratio(
                _to_float(recent_metrics.get("costPerMessageLead")),
                _to_float(launch_metrics.get("costPerMessageLead")),
            ),
            6,
        ),
        "frequency": None,
    }
    status_label, status_note = _assess_recent_plan(
        is_recent_new_plan=bool(
            isinstance(created_at, date) and start_date <= created_at <= end_date
        ),
        is_active=bool(
            not current_snapshot_df.empty and bool(current_snapshot_df["hasDeliverySignal"].iloc[0])
        ),
        launch_metrics=launch_metrics,
        current_metrics=recent_metrics,
        latest_offline_date=plan_meta_row.get("latestOfflineDate") if plan_meta_row else None,
        range_end=end_date,
    )
    return {
        "planIdentifier": normalized_plan_identifier,
        "accountName": _first_nonblank(target_plan_daily["accountName"]) if not target_plan_daily.empty else "",
        "planId": _first_nonblank(target_plan_daily["planId"]) if not target_plan_daily.empty else "",
        "planName": _first_nonblank(target_plan_daily["planName"]) if not target_plan_daily.empty else "",
        "typeName": _join_unique_text(target_plan_daily["typeName"]) if not target_plan_daily.empty else "",
        "moduleName": _join_unique_text(target_plan_daily["moduleName"]) if not target_plan_daily.empty else "",
        "createdAt": _serialize_date(created_at),
        "latestActiveDate": _serialize_date(active_history_days[-1]) if active_history_days else "",
        "activeDays": len(active_history_days),
        "statusLabel": status_label,
        "statusNote": status_note,
        "currentMetrics": _serialize_metric_bundle(current_metrics),
        "rangeMetrics": _serialize_metric_bundle(range_metrics),
        "launchWindow": _serialize_metric_bundle(launch_metrics),
        "recentWindow": _serialize_metric_bundle(recent_metrics),
        "windowComparison": comparison,
        "materialComposition": {
            "onlineMaterialCount": len(material_rows),
            "newMaterialCount": _to_int(sum(1 for row in material_rows if row["isNewRelativeToPlan"])),
            "oldMaterialCount": _to_int(sum(1 for row in material_rows if not row["isNewRelativeToPlan"])),
            "averageMaterialAgeDays": round(sum(valid_age_values) / len(valid_age_values), 1) if valid_age_values else None,
            "medianMaterialAgeDays": median(valid_age_values) if valid_age_values else None,
            "ageDistribution": _build_age_distribution(age_values),
        },
        "trend": _build_plan_trend(
            start_date=start_date,
            end_date=end_date,
            plan_daily_df=target_plan_daily,
            plan_fact_df=target_plan_fact,
        ),
        "materials": material_rows,
        "materialLaunchImpacts": _build_material_launch_impacts(
            plan_daily_df=target_plan_daily,
            material_rows=material_rows,
        ),
        "frequency": None,
    }


def _build_material_detail(
    *,
    focus_plan_identifier: str | None,
    focus_material_name: str | None,
    plan_daily_df: pd.DataFrame,
    plan_fact_df: pd.DataFrame,
    start_date: date,
    end_date: date,
) -> dict[str, Any] | None:
    normalized_plan_identifier = _normalize_optional_text(focus_plan_identifier)
    normalized_material_name = _normalize_optional_text(focus_material_name)
    if not normalized_plan_identifier or not normalized_material_name:
        return None

    target_material_df = plan_fact_df[
        (plan_fact_df[PLAN_IDENTIFIER_COLUMN] == normalized_plan_identifier)
        & (plan_fact_df["canonicalMaterialName"] == normalized_material_name)
        & plan_fact_df["hasAdsActivity"]
    ].copy()
    if target_material_df.empty:
        return None

    daily_df = (
        target_material_df.groupby("statDay", dropna=False)
        .agg(
            spend=("spend", "sum"),
            impressions=("impressions", "sum"),
            clicks=("clicks", "sum"),
            messageEntry=("messageEntry", "sum"),
            messageOpen=("messageOpen", "sum"),
            messageLead=("messageLead", "sum"),
            newLead=("newLead", "sum"),
            oldLead=("oldLead", "sum"),
            invalidLead=("invalidLead", "sum"),
            validLead=("validLead", "sum"),
        )
        .reset_index()
    )
    range_metrics = _summarize_metric_frame(daily_df)
    current_snapshot_df = daily_df[daily_df["statDay"] == end_date].tail(1)
    if current_snapshot_df.empty:
        current_snapshot_df = daily_df.sort_values("statDay").tail(1)
    current_metrics = _summarize_metric_frame(current_snapshot_df)
    first_plan_online_date = target_material_df["statDay"].min()
    pre_start = first_plan_online_date - timedelta(days=PLAN_LAUNCH_WINDOW_DAYS)
    post_end = first_plan_online_date + timedelta(days=PLAN_LAUNCH_WINDOW_DAYS - 1)
    plan_history_df = plan_daily_df[
        plan_daily_df[PLAN_IDENTIFIER_COLUMN] == normalized_plan_identifier
    ].copy()
    pre_window = plan_history_df[
        (plan_history_df["statDay"] >= pre_start) & (plan_history_df["statDay"] < first_plan_online_date)
    ].copy()
    post_window = plan_history_df[
        (plan_history_df["statDay"] >= first_plan_online_date)
        & (plan_history_df["statDay"] <= post_end)
    ].copy()
    pre_metrics = _summarize_metric_frame(pre_window)
    post_metrics = _summarize_metric_frame(post_window)
    return {
        "planIdentifier": normalized_plan_identifier,
        "canonicalMaterialName": normalized_material_name,
        "primaryMaterialName": _first_nonblank(target_material_df["primaryMaterialName"]),
        "accountName": _first_nonblank(target_material_df["accountName"]),
        "planId": _first_nonblank(target_material_df["planId"]),
        "planName": _first_nonblank(target_material_df["planName"]),
        "firstPlanOnlineDate": _serialize_date(first_plan_online_date),
        "firstOnlineDate": _serialize_date(target_material_df["materialFirstOnlineDate"].min()),
        "lastPlanOnlineDate": _serialize_date(target_material_df["statDay"].max()),
        "activeDays": int(target_material_df["statDay"].nunique()),
        "ageDays": target_material_df["materialAgeDays"].min()
        if pd.notna(target_material_df["materialAgeDays"].min())
        else None,
        "rangeMetrics": _serialize_metric_bundle(range_metrics),
        "currentMetrics": _serialize_metric_bundle(current_metrics),
        "trend": [
            {
                "date": day.isoformat(),
                "metrics": _serialize_metric_bundle(
                    _summarize_metric_frame(daily_df[daily_df["statDay"] == day])
                ),
                "frequency": None,
            }
            for day in _iterate_dates(start_date, end_date)
        ],
        "planImpact": {
            "preWindow": _serialize_metric_bundle(pre_metrics),
            "postWindow": _serialize_metric_bundle(post_metrics),
            "ctrChangeRate": round(
                _change_ratio(_to_float(post_metrics.get("ctr")), _to_float(pre_metrics.get("ctr"))),
                6,
            ),
            "messageLeadChangeRate": round(
                _change_ratio(
                    _to_float(post_metrics.get("messageLead")),
                    _to_float(pre_metrics.get("messageLead")),
                ),
                6,
            ),
            "costPerMessageLeadChangeRate": round(
                _change_ratio(
                    _to_float(post_metrics.get("costPerMessageLead")),
                    _to_float(pre_metrics.get("costPerMessageLead")),
                ),
                6,
            ),
            "frequency": None,
        },
        "frequency": None,
    }


def _build_plan_daily_df(plan_fact_df: pd.DataFrame) -> pd.DataFrame:
    columns = [
        "statDay",
        "accountName",
        PLAN_IDENTIFIER_COLUMN,
        "planId",
        "planName",
        "typeName",
        "moduleName",
        "planCreatedAt",
        "onlineMaterialCount",
        "hasDeliverySignal",
        *PLAN_METRIC_COLUMNS,
    ]
    if plan_fact_df.empty:
        return pd.DataFrame(columns=columns)

    grouped = (
        plan_fact_df.groupby(["statDay", "accountName", PLAN_IDENTIFIER_COLUMN], dropna=False)
        .agg(
            planId=("planId", _first_nonblank),
            planName=("planName", _join_unique_text),
            typeName=("typeName", _join_unique_text),
            moduleName=("moduleName", _join_unique_text),
            planCreatedAt=("planCreatedAt", "min"),
            spend=("spend", "sum"),
            impressions=("impressions", "sum"),
            clicks=("clicks", "sum"),
            messageEntry=("messageEntry", "sum"),
            messageOpen=("messageOpen", "sum"),
            messageLead=("messageLead", "sum"),
            newLead=("newLead", "sum"),
            oldLead=("oldLead", "sum"),
            invalidLead=("invalidLead", "sum"),
            validLead=("validLead", "sum"),
        )
        .reset_index()
    )
    active_counts = (
        plan_fact_df[plan_fact_df["hasAdsActivity"]]
        .groupby(["statDay", "accountName", PLAN_IDENTIFIER_COLUMN], dropna=False)["canonicalMaterialName"]
        .nunique()
        .reset_index(name="onlineMaterialCount")
    )
    grouped = grouped.merge(
        active_counts,
        on=["statDay", "accountName", PLAN_IDENTIFIER_COLUMN],
        how="left",
    )
    grouped["onlineMaterialCount"] = grouped["onlineMaterialCount"].fillna(0).astype(int)
    grouped["hasDeliverySignal"] = (
        (grouped["onlineMaterialCount"] > 0)
        | (grouped["spend"] > 0)
        | (grouped["impressions"] > 0)
        | (grouped["clicks"] > 0)
    )
    return grouped[columns]


def _build_methodology_payload_legacy() -> dict[str, Any]:
    return {
        "title": "指标口径",
        "notes": [
            "最近新建计划：计划首次出现在投放事实中的日期落在所选区间内。",
            "最近下线计划：前一投放日仍在线、次日消失的计划，下线事件日落在所选区间内。",
            "活跃计划数：观察期结束日仍有投放信号的去重计划数。",
            "在线素材数：观察期结束日仍挂在计划上的去重素材数。",
            "新素材数：当前在线素材中，首次上线日期落在当前观察区间内的素材数。",
            "老素材数：当前在线素材中，首次上线日期早于观察区间起始日的素材数。",
            "素材年龄：观察结束日减去素材首次上线日期得到的天数。",
            "最近新建计划判断：对比计划启动窗口与最近窗口的消耗、点击率、留资和成本变化。",
            FREQUENCY_UNAVAILABLE_REASON,
        ],
    }


def _build_methodology_payload() -> dict[str, Any]:
    return {
        "title": "指标口径",
        "notes": [
            "最近新建计划：计划首次出现在投放事件中的日期落在当前观察窗口内。",
            "最近下线计划：计划在观察窗口内出现下线事件，且结束日不再处于投放状态。",
            "活跃计划数：结束日仍有投放信号的去重计划数。",
            "计划存活天数：计划在当前观察窗口内出现投放信号的去重天数，结束日存活分布只统计结束日仍在线的计划。",
            "在线素材数：结束日仍挂在计划上的去重素材数，仅作为库存参考，不作为首页判断主轴。",
            "区间消耗、留资、留资成本：按所选开始日到结束日整段窗口累计。",
            "最近新建计划判断：对比计划启动窗口与最近窗口的消耗、CTR、留资和留资成本变化。",
            FREQUENCY_UNAVAILABLE_REASON,
        ],
    }


def get_account_operations(
    engine: Engine,
    *,
    start_date: str,
    end_date: str,
    selected_account: str = ALL_FILTER_VALUE,
    focus_account: str = ALL_FILTER_VALUE,
    focus_plan_identifier: str | None = None,
    focus_material_name: str | None = None,
    selected_type: str | None = None,
    selected_module: str | None = None,
) -> dict[str, Any]:
    ensure_tables_available(
        engine,
        [
            PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
            PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE,
            PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
        ],
        message=ACCOUNT_OPERATION_ERROR_MESSAGE,
        error_code="ACCOUNT_OPERATION_TABLE_MISSING",
    )

    start = parse_iso_date(start_date, "startDate")
    end = parse_iso_date(end_date, "endDate")
    if start > end:
        raise FeatureQueryError("startDate cannot be after endDate.")

    normalized_selected_account = normalize_filter_value(selected_account)
    normalized_focus_account = normalize_filter_value(focus_account)
    snapshot_df = _fetch_snapshot_df(engine)
    all_plan_meta_df = _fetch_plan_meta_df(
        engine,
        selected_type=None,
        selected_module=None,
    )
    plan_meta_df = _fetch_plan_meta_df(
        engine,
        selected_type=selected_type,
        selected_module=selected_module,
    )
    filter_options = _build_filter_options(all_plan_meta_df, plan_meta_df)
    event_df = _fetch_event_df(
        engine,
        start_date=start,
        end_date=end,
        selected_type=selected_type,
        selected_module=selected_module,
    )
    plan_fact_df = _fetch_plan_fact_df(
        engine,
        start_date=start,
        end_date=end,
        selected_type=selected_type,
        selected_module=selected_module,
        snapshot_df=snapshot_df,
    )
    scoped_plan_meta_df = _filter_frame_by_selected_account(plan_meta_df, normalized_selected_account)
    scoped_event_df = _filter_frame_by_selected_account(event_df, normalized_selected_account)
    scoped_plan_fact_df = _filter_frame_by_selected_account(plan_fact_df, normalized_selected_account)
    plan_daily_df = _build_plan_daily_df(scoped_plan_fact_df)
    end_active_materials = scoped_plan_fact_df[
        scoped_plan_fact_df["hasAdsActivity"] & (scoped_plan_fact_df["statDay"] == end)
    ].copy()

    dashboard_summary = _build_scope_summary(
        plan_daily_df=plan_daily_df,
        event_df=scoped_event_df,
        active_material_df=end_active_materials,
        start_date=start,
        end_date=end,
    )
    dashboard = {
        "summary": dashboard_summary,
        "planSurvivalDistribution": _build_plan_survival_distribution(plan_daily_df, end_date=end),
        "trend": _build_scope_trend(
            start_date=start,
            end_date=end,
            plan_daily_df=plan_daily_df,
            plan_fact_df=scoped_plan_fact_df,
            event_df=scoped_event_df,
        ),
        "accounts": _build_account_rows(
            plan_daily_df=plan_daily_df,
            plan_fact_df=scoped_plan_fact_df,
            event_df=scoped_event_df,
            start_date=start,
            end_date=end,
        ),
        "recentNewPlans": _build_recent_new_plan_rows(
            plan_meta_df=scoped_plan_meta_df,
            plan_daily_df=plan_daily_df,
            plan_fact_df=scoped_plan_fact_df,
            start_date=start,
            end_date=end,
        ),
    }

    account_detail = _build_account_detail(
        focus_account=normalized_focus_account,
        plan_meta_df=scoped_plan_meta_df,
        plan_daily_df=plan_daily_df,
        plan_fact_df=scoped_plan_fact_df,
        event_df=scoped_event_df,
        start_date=start,
        end_date=end,
    )
    plan_detail = _build_plan_detail(
        focus_plan_identifier=focus_plan_identifier,
        plan_meta_df=scoped_plan_meta_df,
        plan_daily_df=plan_daily_df,
        plan_fact_df=scoped_plan_fact_df,
        start_date=start,
        end_date=end,
    )
    material_detail = _build_material_detail(
        focus_plan_identifier=focus_plan_identifier,
        focus_material_name=focus_material_name,
        plan_daily_df=plan_daily_df,
        plan_fact_df=scoped_plan_fact_df,
        start_date=start,
        end_date=end,
    )

    return {
        "dashboard": dashboard,
        "focus": {
            "account": account_detail,
            "plan": plan_detail,
            "material": material_detail,
        },
        "filterOptions": filter_options,
        "meta": {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "selectedType": normalize_filter_value(selected_type),
            "selectedModule": normalize_filter_value(selected_module),
            "selectedAccount": normalized_selected_account,
            "focusAccount": normalized_focus_account,
            "focusPlanIdentifier": _normalize_optional_text(focus_plan_identifier) or "",
            "focusMaterialName": _normalize_optional_text(focus_material_name) or "",
            "frequencyUnavailableReason": FREQUENCY_UNAVAILABLE_REASON,
        },
        "methodology": _build_methodology_payload(),
    }
