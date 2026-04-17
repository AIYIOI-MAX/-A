from __future__ import annotations

import logging
from typing import Any

import pandas as pd
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

try:
    from .build_overview_read_models import (
        ADS_TABLE,
        REQUIRED_ADS_COLUMNS,
        STABLE_PLAN_IDENTIFIER_COLUMN,
        _prepare_ads_base,
    )
    from .etl_utils import (
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        read_table,
        safe_refresh_table,
    )
except ImportError:
    from build_overview_read_models import (  # type: ignore
        ADS_TABLE,
        REQUIRED_ADS_COLUMNS,
        STABLE_PLAN_IDENTIFIER_COLUMN,
        _prepare_ads_base,
    )
    from etl_utils import (  # type: ignore
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        read_table,
        safe_refresh_table,
    )


PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE = "page_account_operation_daily_fact"
ACCOUNT_NAME_COLUMN = "accountName"
REFERENCE_STAT_DAY_COLUMN = "referenceStatDay"
EVENT_TYPE_COLUMN = "eventType"
EVENT_TYPE_NEW_PLAN = "new_plan"
EVENT_TYPE_OFFLINE_PLAN = "offline_plan"
UNCATEGORIZED_ACCOUNT_VALUE = "未分配账户"
UNCATEGORIZED_DIMENSION_VALUE = "未分类"

ACCOUNT_OPERATION_REQUIRED_ADS_COLUMNS = [
    *REQUIRED_ADS_COLUMNS,
    "ownership",
    "ownership_std",
]

ACCOUNT_OPERATION_TABLE_COLUMNS = [
    "statDay",
    REFERENCE_STAT_DAY_COLUMN,
    ACCOUNT_NAME_COLUMN,
    "typeName",
    "moduleName",
    EVENT_TYPE_COLUMN,
    STABLE_PLAN_IDENTIFIER_COLUMN,
    "planId",
    "planName",
    "materialRowCount",
    "newMaterialRowCount",
    "oldMaterialRowCount",
    "etl_source_table",
    "etl_process_name",
    "etl_loaded_at",
]

ACCOUNT_OPERATION_TABLE_SQL = f"""
CREATE TABLE `{PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}` (
  `statDay` DATE NOT NULL,
  `referenceStatDay` DATE NULL,
  `accountName` VARCHAR(255) NOT NULL,
  `typeName` VARCHAR(255) NULL,
  `moduleName` VARCHAR(255) NULL,
  `eventType` VARCHAR(64) NOT NULL,
  `stablePlanIdentifier` VARCHAR(1024) NOT NULL,
  `planId` VARCHAR(255) NULL,
  `planName` VARCHAR(512) NULL,
  `materialRowCount` BIGINT NULL,
  `newMaterialRowCount` BIGINT NULL,
  `oldMaterialRowCount` BIGINT NULL,
  `etl_source_table` VARCHAR(255) NULL,
  `etl_process_name` VARCHAR(255) NULL,
  `etl_loaded_at` DATETIME NULL,
  UNIQUE KEY `uk_account_operation_event` (`statDay`, `accountName`(191), `eventType`, `stablePlanIdentifier`(191)),
  KEY `idx_account_operation_day_account` (`statDay`, `accountName`(191)),
  KEY `idx_account_operation_account_event` (`accountName`(191), `eventType`, `statDay`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
"""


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


def _normalize_dimension_value(value: Any, fallback: str = UNCATEGORIZED_DIMENSION_VALUE) -> str:
    return _normalize_optional_text(value) or fallback


def _first_nonblank_or_none(series: pd.Series) -> str | None:
    for value in series:
        normalized = _normalize_optional_text(value)
        if normalized:
            return normalized
    return None


def _join_unique_text(series: pd.Series, fallback: str = UNCATEGORIZED_DIMENSION_VALUE) -> str:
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


def _build_account_lookup(ads: pd.DataFrame) -> pd.DataFrame:
    if ads.empty:
        return pd.DataFrame(columns=["ads_delivery_row_key", ACCOUNT_NAME_COLUMN])

    work = ensure_columns(ads.copy(), ["ads_delivery_row_key", "ownership_std", "ownership"])
    work[ACCOUNT_NAME_COLUMN] = work["ownership_std"].map(_normalize_optional_text)
    missing_mask = work[ACCOUNT_NAME_COLUMN].isna()
    work.loc[missing_mask, ACCOUNT_NAME_COLUMN] = work.loc[missing_mask, "ownership"].map(
        _normalize_optional_text
    )
    work[ACCOUNT_NAME_COLUMN] = work[ACCOUNT_NAME_COLUMN].fillna(UNCATEGORIZED_ACCOUNT_VALUE)

    return work[["ads_delivery_row_key", ACCOUNT_NAME_COLUMN]].drop_duplicates(
        subset=["ads_delivery_row_key"],
        keep="first",
    )


def _prepare_ads_base_with_account(ads: pd.DataFrame) -> pd.DataFrame:
    ads_base = _prepare_ads_base(ads)
    if ads_base.empty:
        return pd.DataFrame(
            columns=[
                "statDay",
                ACCOUNT_NAME_COLUMN,
                "typeName",
                "moduleName",
                STABLE_PLAN_IDENTIFIER_COLUMN,
                "planId",
                "planName",
                "materialId",
                "canonicalMaterialName",
                "materialIdentity",
            ]
        )

    account_lookup = _build_account_lookup(ads)
    result = ads_base.merge(account_lookup, on="ads_delivery_row_key", how="left")
    result[ACCOUNT_NAME_COLUMN] = result[ACCOUNT_NAME_COLUMN].fillna(UNCATEGORIZED_ACCOUNT_VALUE)
    result[ACCOUNT_NAME_COLUMN] = result[ACCOUNT_NAME_COLUMN].map(
        lambda value: _normalize_dimension_value(value, UNCATEGORIZED_ACCOUNT_VALUE)
    )
    result["typeName"] = result["typeName"].map(_normalize_dimension_value)
    result["moduleName"] = result["moduleName"].map(_normalize_dimension_value)
    result[STABLE_PLAN_IDENTIFIER_COLUMN] = result[STABLE_PLAN_IDENTIFIER_COLUMN].map(
        _normalize_optional_text
    )
    result["planId"] = result["planId"].map(_normalize_optional_text)
    result["planName"] = result["planName"].map(_normalize_optional_text)
    result["materialIdentity"] = result["materialId"].map(_normalize_optional_text)

    missing_material_mask = result["materialIdentity"].isna()
    result.loc[missing_material_mask, "materialIdentity"] = result.loc[
        missing_material_mask, "canonicalMaterialName"
    ].map(_normalize_optional_text)

    return result[
        result["statDay"].notna()
        & result[STABLE_PLAN_IDENTIFIER_COLUMN].notna()
        & result["materialIdentity"].notna()
    ].copy()


def _build_plan_day_snapshot(ads_base: pd.DataFrame) -> pd.DataFrame:
    columns = [
        "statDay",
        ACCOUNT_NAME_COLUMN,
        "typeName",
        "moduleName",
        STABLE_PLAN_IDENTIFIER_COLUMN,
        "planId",
        "planName",
        "materialRowCount",
        "newMaterialRowCount",
        "oldMaterialRowCount",
    ]
    if ads_base.empty:
        return pd.DataFrame(columns=columns)

    work = ads_base.copy()
    material_first_seen = work.groupby("materialIdentity", dropna=False)["statDay"].min()
    work["materialFirstSeenDay"] = work["materialIdentity"].map(material_first_seen)
    work["isNewMaterialRow"] = (work["materialFirstSeenDay"] == work["statDay"]).astype("int64")
    work["isOldMaterialRow"] = (work["materialFirstSeenDay"] < work["statDay"]).astype("int64")

    result = (
        work.groupby(
            ["statDay", ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN],
            dropna=False,
            as_index=False,
        ).agg(
            typeName=("typeName", _join_unique_text),
            moduleName=("moduleName", _join_unique_text),
            planId=("planId", _first_nonblank_or_none),
            planName=("planName", _first_nonblank_or_none),
            materialRowCount=("materialIdentity", "size"),
            newMaterialRowCount=("isNewMaterialRow", "sum"),
            oldMaterialRowCount=("isOldMaterialRow", "sum"),
        )
    )

    for column in ["materialRowCount", "newMaterialRowCount", "oldMaterialRowCount"]:
        result[column] = pd.to_numeric(result[column], errors="coerce").fillna(0).astype("int64")

    return result[columns].sort_values(
        by=["statDay", ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN],
        ascending=[True, True, True],
        kind="mergesort",
    ).reset_index(drop=True)


def _build_new_plan_events(plan_day_snapshot: pd.DataFrame) -> pd.DataFrame:
    if plan_day_snapshot.empty:
        return pd.DataFrame(columns=ACCOUNT_OPERATION_TABLE_COLUMNS[:-3])

    first_rows = (
        plan_day_snapshot.sort_values(
            by=["statDay", ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN],
            ascending=[True, True, True],
            kind="mergesort",
        )
        .drop_duplicates(subset=[ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN], keep="first")
        .copy()
    )
    first_rows[REFERENCE_STAT_DAY_COLUMN] = first_rows["statDay"]
    first_rows[EVENT_TYPE_COLUMN] = EVENT_TYPE_NEW_PLAN
    return first_rows


def _build_offline_plan_events(plan_day_snapshot: pd.DataFrame) -> pd.DataFrame:
    if plan_day_snapshot.empty:
        return pd.DataFrame(columns=ACCOUNT_OPERATION_TABLE_COLUMNS[:-3])

    ordered = plan_day_snapshot.sort_values(
        by=[ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN, "statDay"],
        ascending=[True, True, True],
        kind="mergesort",
    ).copy()
    ordered["nextStatDay"] = ordered.groupby(
        [ACCOUNT_NAME_COLUMN, STABLE_PLAN_IDENTIFIER_COLUMN],
        dropna=False,
    )["statDay"].shift(-1)
    ordered["offlineEventDay"] = ordered["statDay"] + pd.to_timedelta(1, unit="D")
    max_stat_day = ordered["statDay"].max()

    has_gap_after = ordered["nextStatDay"].isna() | (
        ordered["nextStatDay"] > ordered["offlineEventDay"]
    )
    can_emit_offline_event = ordered["nextStatDay"].notna() | (ordered["offlineEventDay"] <= max_stat_day)

    offline_rows = ordered[has_gap_after & can_emit_offline_event].copy()
    if offline_rows.empty:
        return pd.DataFrame(columns=ACCOUNT_OPERATION_TABLE_COLUMNS[:-3])

    offline_rows[REFERENCE_STAT_DAY_COLUMN] = offline_rows["statDay"]
    offline_rows["statDay"] = offline_rows["offlineEventDay"]
    offline_rows[EVENT_TYPE_COLUMN] = EVENT_TYPE_OFFLINE_PLAN
    offline_rows["newMaterialRowCount"] = 0
    offline_rows["oldMaterialRowCount"] = offline_rows["materialRowCount"]

    return offline_rows[
        [
            "statDay",
            REFERENCE_STAT_DAY_COLUMN,
            ACCOUNT_NAME_COLUMN,
            "typeName",
            "moduleName",
            EVENT_TYPE_COLUMN,
            STABLE_PLAN_IDENTIFIER_COLUMN,
            "planId",
            "planName",
            "materialRowCount",
            "newMaterialRowCount",
            "oldMaterialRowCount",
        ]
    ].copy()


def _build_account_operation_daily_fact(ads_base: pd.DataFrame) -> pd.DataFrame:
    base_columns = ACCOUNT_OPERATION_TABLE_COLUMNS[:-3]
    if ads_base.empty:
        return pd.DataFrame(columns=base_columns)

    plan_day_snapshot = _build_plan_day_snapshot(ads_base)
    new_plan_events = _build_new_plan_events(plan_day_snapshot)
    offline_plan_events = _build_offline_plan_events(plan_day_snapshot)

    result = pd.concat([new_plan_events, offline_plan_events], ignore_index=True)
    if result.empty:
        return pd.DataFrame(columns=base_columns)

    for column in ["materialRowCount", "newMaterialRowCount", "oldMaterialRowCount"]:
        result[column] = pd.to_numeric(result[column], errors="coerce").fillna(0).astype("int64")

    return result[base_columns].sort_values(
        by=["statDay", ACCOUNT_NAME_COLUMN, EVENT_TYPE_COLUMN, "planName", "planId"],
        ascending=[True, True, True, True, True],
        kind="mergesort",
    ).reset_index(drop=True)


def _recreate_account_operation_table(engine: Engine, logger: logging.Logger) -> None:
    with engine.begin() as conn:
        conn.execute(text(f"DROP TABLE IF EXISTS `{PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE}`"))
        conn.execute(text(ACCOUNT_OPERATION_TABLE_SQL))
    logger.info("Recreated table: %s", PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE)


def _ensure_account_operation_table(engine: Engine, logger: logging.Logger) -> None:
    inspector = inspect(engine)
    if not inspector.has_table(PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE):
        with engine.begin() as conn:
            conn.execute(text(ACCOUNT_OPERATION_TABLE_SQL))
        logger.info("Created table: %s", PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE)
        return

    existing_columns = [
        column["name"]
        for column in inspector.get_columns(PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE)
    ]
    if existing_columns != ACCOUNT_OPERATION_TABLE_COLUMNS:
        logger.info(
            "Detected schema drift for %s. expected_columns=%s existing_columns=%s",
            PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
            ACCOUNT_OPERATION_TABLE_COLUMNS,
            existing_columns,
        )
        _recreate_account_operation_table(engine, logger)


def build_account_operation_read_model(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_account_operation_read_model")

    ads = ensure_columns(
        read_table(engine=engine, table_name=ADS_TABLE),
        ACCOUNT_OPERATION_REQUIRED_ADS_COLUMNS,
    )
    log_dataframe_summary(logger, ads, ADS_TABLE, {"stage": "input_loaded"})

    ads_base = _prepare_ads_base_with_account(ads)
    log_dataframe_summary(logger, ads_base, "account_operation_ads_base", {"stage": "prepared"})

    result = _build_account_operation_daily_fact(ads_base)
    log_dataframe_summary(
        logger,
        result,
        PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
        {"stage": "build_done"},
    )
    return result


def save_account_operation_daily_fact(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_account_operation_read_model")
    _ensure_account_operation_table(engine, logger)

    read_model = add_audit_columns(
        build_account_operation_read_model(engine),
        source_table=ADS_TABLE,
        process_name="build_account_operation_read_model",
    )
    safe_refresh_table(
        df=read_model,
        engine=engine,
        table_name=PAGE_ACCOUNT_OPERATION_DAILY_FACT_TABLE,
        logger=logger,
        validate_schema=True,
        strict_schema=True,
    )
    return read_model


def main() -> None:
    engine = get_engine_from_env()
    save_account_operation_daily_fact(engine=engine)


if __name__ == "__main__":
    main()
