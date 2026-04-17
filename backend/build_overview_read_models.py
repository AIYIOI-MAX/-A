from __future__ import annotations

import logging
from typing import Any
from time import perf_counter
from uuid import uuid4

import pandas as pd
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

try:
    from .build_creative_attribution import (
        _attach_creative_attribution_by_id,
        _build_creative_id_lookup,
        _build_creative_name_lookup,
        _build_lead_creative_attribution,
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
    from build_creative_attribution import (  # type: ignore
        _attach_creative_attribution_by_id,
        _build_creative_id_lookup,
        _build_creative_name_lookup,
        _build_lead_creative_attribution,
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


ADS_TABLE = "ads_delivery_clean_detail"
LEADS_TABLE = "leads_clean_detail"
PROFILES_TABLE = "profiles_clean_detail"
VISITS_TABLE = "visits_clean_detail"

PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE = "page_overview_material_daily_fact"
PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE = "page_overview_material_id_daily_fact"
PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE = "page_overview_material_plan_daily_fact"
PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE = "page_overview_material_snapshot"

MISSING_MATERIAL_ID_PLACEHOLDER = "__missing_material_id__"
MISSING_PLAN_KEY_PLACEHOLDER = "__missing_plan_key__"
STABLE_PLAN_IDENTIFIER_COLUMN = "stablePlanIdentifier"
GROUP_CONCAT_SEPARATOR = "|||"

MATERIAL_FACT_METRIC_COLUMNS = [
    "adsRowCount",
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

PLAN_FACT_METRIC_COLUMNS = [
    "adsRowCount",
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

OVERVIEW_AUDIT_COLUMNS = [
    "etl_source_table",
    "etl_process_name",
    "etl_loaded_at",
]

MATERIAL_FACT_DECIMAL_COLUMNS = {
    "spend",
    "newRevenue",
    "firstRevenue",
    "repeatRevenue",
}

PLAN_FACT_DECIMAL_COLUMNS = {"spend"}

REQUIRED_ADS_COLUMNS = [
    "ads_delivery_row_key",
    "stat_day_std",
    "stat_date_std",
    "creative_id",
    "creative_id_std",
    "creative_name",
    "creative_name_std",
    "project_id",
    "project_id_std",
    "project_name",
    "project_name_std",
    "ad_id",
    "ad_id_std",
    "ad_name",
    "ad_name_std",
    "type_name",
    "type_name_std",
    "module_name",
    "module_name_std",
    "cost_amount",
    "cost_amount_num",
    "impression_count",
    "impression_count_num",
    "click_count",
    "click_count_num",
    "new_fans_count",
    "new_fans_count_num",
    "play_3s_count",
    "play_3s_count_num",
    "play_5s_count",
    "play_5s_count_num",
    "play_50_percent_count",
    "play_50_percent_count_num",
    "completed_play_count",
    "completed_play_count_num",
    "private_message_entry_count",
    "private_message_entry_count_num",
    "message_consult_count",
    "message_consult_count_num",
    "message_lead_count",
    "message_lead_count_num",
    "form_submit_count",
    "form_submit_count_num",
    "group_buying_lead_count",
    "group_buying_lead_count_num",
    "answered_call_count",
    "answered_call_count_num",
    "total_order_count",
    "total_order_count_num",
]

REQUIRED_LEAD_COLUMNS = [
    "lead_source_row_id",
    "lead_id_std",
    "lead_date_std",
    "creative_name",
    "creative_name_std",
    "ad_id",
    "ad_id_std",
    "ad_plan_id",
    "ad_plan_id_std",
    "is_new_customer_lead",
    "is_valid_lead",
    "is_duplicate_lead",
    "is_invalid_lead",
]

REQUIRED_PROFILE_COLUMNS = [
    "profile_source_row_id",
    "card_no_std",
    "profile_date_std",
    "creative_source",
    "creative_source_std",
    "has_wechat_flag",
]

REQUIRED_VISIT_COLUMNS = [
    "visit_source_row_id",
    "visit_row_key",
    "visit_date_std",
    "visit_creative",
    "visit_creative_std",
    "is_first_visit_arrived_flag",
    "is_return_visit_arrived_flag",
    "is_first_visit_revenue_flag",
    "is_return_visit_revenue_flag",
    "is_new_customer_revenue_flag",
    "received_amount_num",
]


def _sql_varchar(column_name: str, length: int, *, nullable: bool = True) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` VARCHAR({length}) {nullable_sql}"


def _sql_text(column_name: str, *, nullable: bool = True) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` TEXT {nullable_sql}"


def _sql_date(column_name: str, *, nullable: bool = True) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` DATE {nullable_sql}"


def _sql_datetime(column_name: str, *, nullable: bool = True) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` DATETIME {nullable_sql}"


def _sql_bigint(column_name: str, *, nullable: bool = True) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` BIGINT {nullable_sql}"


def _sql_decimal(
    column_name: str,
    *,
    precision: int = 20,
    scale: int = 2,
    nullable: bool = True,
) -> str:
    nullable_sql = "NULL" if nullable else "NOT NULL"
    return f"`{column_name}` DECIMAL({precision},{scale}) {nullable_sql}"


def _build_metric_column_sql(
    metric_columns: list[str],
    decimal_columns: set[str],
) -> list[str]:
    column_sql: list[str] = []
    for column_name in metric_columns:
        if column_name in decimal_columns:
            column_sql.append(_sql_decimal(column_name))
        else:
            column_sql.append(_sql_bigint(column_name))
    return column_sql


def _build_audit_column_sql() -> list[str]:
    return [
        _sql_varchar("etl_source_table", 255),
        _sql_varchar("etl_process_name", 128),
        _sql_datetime("etl_loaded_at"),
    ]


OVERVIEW_PAGE_TABLE_SPECS: dict[str, dict[str, list[str]]] = {
    PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE: {
        "columns": [
            _sql_date("statDay"),
            _sql_varchar("canonicalMaterialName", 512),
            _sql_varchar("primaryMaterialName", 512),
            _sql_varchar("typeName", 255),
            _sql_varchar("moduleName", 255),
            *_build_metric_column_sql(MATERIAL_FACT_METRIC_COLUMNS, MATERIAL_FACT_DECIMAL_COLUMNS),
            *_build_audit_column_sql(),
        ],
        "indexes": [
            "KEY `idx_filter_dim_day` (`typeName`, `moduleName`, `statDay`)",
            "KEY `idx_material_day` (`canonicalMaterialName`(191), `statDay`)",
        ],
    },
    PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE: {
        "columns": [
            _sql_date("statDay"),
            _sql_varchar("canonicalMaterialName", 512),
            _sql_varchar("primaryMaterialName", 512),
            _sql_varchar("typeName", 255),
            _sql_varchar("moduleName", 255),
            _sql_varchar("materialIdGroup", 255),
            _sql_varchar("materialId", 255),
            *_build_metric_column_sql(MATERIAL_FACT_METRIC_COLUMNS, MATERIAL_FACT_DECIMAL_COLUMNS),
            *_build_audit_column_sql(),
        ],
        "indexes": [
            "KEY `idx_filter_dim_day` (`typeName`, `moduleName`, `statDay`)",
            "KEY `idx_material_day` (`canonicalMaterialName`(191), `statDay`)",
            "KEY `idx_material_group_day` (`canonicalMaterialName`(191), `materialIdGroup`, `statDay`)",
        ],
    },
    PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE: {
        "columns": [
            _sql_date("statDay"),
            _sql_varchar("canonicalMaterialName", 512),
            _sql_varchar("primaryMaterialName", 512),
            _sql_varchar("typeName", 255),
            _sql_varchar("moduleName", 255),
            _sql_varchar("planKey", 255),
            _sql_varchar("stablePlanIdentifier", 1024),
            _sql_varchar("planId", 255),
            _sql_varchar("planName", 512),
            *_build_metric_column_sql(PLAN_FACT_METRIC_COLUMNS, PLAN_FACT_DECIMAL_COLUMNS),
            *_build_audit_column_sql(),
        ],
        "indexes": [
            "KEY `idx_filter_dim_day` (`typeName`, `moduleName`, `statDay`)",
            "KEY `idx_material_day` (`canonicalMaterialName`(191), `statDay`)",
            "KEY `idx_plan_key_day` (`canonicalMaterialName`(191), `planKey`, `statDay`)",
        ],
    },
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE: {
        "columns": [
            _sql_varchar("canonicalMaterialName", 512, nullable=False),
            _sql_varchar("primaryMaterialName", 512),
            _sql_text("rawMaterialNameList"),
            _sql_text("materialIdList"),
            _sql_text("typeNameList"),
            _sql_text("moduleNameList"),
            _sql_date("firstOnlineDate"),
            _sql_date("lastOnlineDate"),
            _sql_bigint("actualOnlineDays"),
            _sql_bigint("historicalPlanCount"),
            _sql_bigint("historicalMaterialIdCount"),
            *_build_audit_column_sql(),
        ],
        "indexes": [
            "PRIMARY KEY (`canonicalMaterialName`)",
        ],
    },
}


def _log_stage_start(logger, stage_name: str, **payload: Any) -> float:
    log_payload = {"stage": stage_name, "event": "start", **payload}
    logger.info("Overview build stage: %s", log_payload)
    return perf_counter()


def _log_stage_end(logger, stage_name: str, started_at: float, **payload: Any) -> float:
    elapsed_seconds = round(perf_counter() - started_at, 3)
    log_payload = {
        "stage": stage_name,
        "event": "end",
        "elapsedSeconds": elapsed_seconds,
        **payload,
    }
    logger.info("Overview build stage: %s", log_payload)
    return elapsed_seconds


def _df_row_payload(df: pd.DataFrame) -> dict[str, int]:
    return {"rowCount": int(len(df))}


def _load_inputs_payload(
    result: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame],
) -> dict[str, int]:
    ads, leads, profiles, visits = result
    return {
        "adsRows": int(len(ads)),
        "leadsRows": int(len(leads)),
        "profilesRows": int(len(profiles)),
        "visitsRows": int(len(visits)),
    }


def _run_logged_stage(
    logger,
    stage_name: str,
    func,
    *args,
    payload_builder=None,
    **kwargs,
):
    started_at = _log_stage_start(logger, stage_name)
    result = func(*args, **kwargs)
    payload = payload_builder(result) if payload_builder else {}
    _log_stage_end(logger, stage_name, started_at, **payload)
    return result


def _get_stage_write_logger() -> logging.Logger:
    logger = get_logger("build_overview_read_models.stage_write")
    logger.setLevel(logging.WARNING)
    for handler in logger.handlers:
        handler.setLevel(logging.WARNING)
    return logger


def _normalize_optional_text(value: Any) -> str | None:
    if value is None or pd.isna(value):
        return None

    text_value = str(value).strip()
    return text_value or None


def _prefix_identifier_series(series: pd.Series, *, prefix: str) -> pd.Series:
    values = [
        f"{prefix}{normalized_value}" if normalized_value else None
        for normalized_value in (_normalize_optional_text(value) for value in series.tolist())
    ]
    return pd.Series(values, index=series.index, dtype="object")


def _build_compound_identifier_series(
    left: pd.Series,
    right: pd.Series,
    *,
    prefix: str,
) -> pd.Series:
    normalized_left = [_normalize_optional_text(value) for value in left.tolist()]
    normalized_right = [_normalize_optional_text(value) for value in right.tolist()]
    values = [
        f"{prefix}{left_value}|{right_value}"
        if left_value and right_value
        else None
        for left_value, right_value in zip(normalized_left, normalized_right)
    ]
    return pd.Series(values, index=left.index, dtype="object")


def _build_stable_plan_identifier_series(
    plan_id: pd.Series,
    plan_name: pd.Series,
    project_id: pd.Series,
    project_name: pd.Series,
) -> pd.Series:
    plan_id_identifier = _prefix_identifier_series(plan_id, prefix="id:")
    project_id_identifier = _build_compound_identifier_series(
        plan_name,
        project_id,
        prefix="name_project_id:",
    )
    project_name_identifier = _build_compound_identifier_series(
        plan_name,
        project_name,
        prefix="name_project_name:",
    )

    result = plan_id_identifier.where(plan_id_identifier.notna(), project_id_identifier)
    result = result.where(result.notna(), project_name_identifier)
    return result


def _count_distinct_nonblank_text(series: pd.Series) -> int:
    normalized = series.map(_normalize_optional_text).dropna()
    if normalized.empty:
        return 0
    return int(normalized.nunique())


def _coalesce_text_columns(df: pd.DataFrame, columns: list[str]) -> pd.Series:
    normalized = pd.DataFrame(index=df.index)
    for column in columns:
        if column not in df.columns:
            continue
        normalized[column] = df[column].map(_normalize_optional_text)

    if normalized.empty:
        return pd.Series(index=df.index, dtype="object")

    return normalized.bfill(axis=1).iloc[:, 0]


def _coalesce_numeric_columns(df: pd.DataFrame, columns: list[str]) -> pd.Series:
    numeric = pd.DataFrame(index=df.index)
    for column in columns:
        if column not in df.columns:
            continue
        numeric[column] = pd.to_numeric(df[column], errors="coerce")

    if numeric.empty:
        return pd.Series(0.0, index=df.index, dtype="float64")

    result = numeric.bfill(axis=1).iloc[:, 0]
    return result.fillna(0.0)


def _normalize_date_series(series: pd.Series) -> pd.Series:
    return pd.to_datetime(series, errors="coerce").dt.date


def _cleanup_canonical_material_name(series: pd.Series) -> pd.Series:
    result = series.fillna("").astype(str).str.strip()
    result = result.str.replace(r"\.(mp4|mov)$", "", regex=True, case=False)

    has_underscore = result.str.contains("_", regex=False)
    result = result.where(~has_underscore, result.str.split("_", n=1).str[1])

    has_second_underscore = result.str.contains("_", regex=False)
    result = result.where(~has_second_underscore, result.str.rsplit("_", n=1).str[0])

    result = result.str.replace(r"-过审$", "", regex=True)
    result = result.str.replace(r"-\d+$", "", regex=True)
    result = result.str.strip()
    return result.replace("", pd.NA)


def _flag_to_int(value: Any) -> int:
    if value is None or pd.isna(value):
        return 0

    if isinstance(value, bool):
        return int(value)

    text_value = str(value).strip().lower()
    if text_value in {"1", "true", "yes", "y"}:
        return 1

    return 0


def _join_unique_text(series: pd.Series) -> str:
    items = [item for item in (_normalize_optional_text(value) for value in series) if item]
    return GROUP_CONCAT_SEPARATOR.join(dict.fromkeys(items))


def _first_nonblank(series: pd.Series) -> str | None:
    for value in series:
        normalized = _normalize_optional_text(value)
        if normalized:
            return normalized
    return None


def _aggregate_fact(
    df: pd.DataFrame,
    *,
    group_cols: list[str],
    metric_cols: list[str],
    text_cols: list[str] | None = None,
) -> pd.DataFrame:
    if df.empty:
        return pd.DataFrame(columns=group_cols + (text_cols or []) + metric_cols)

    working = df.copy()
    for column in metric_cols:
        if column not in working.columns:
            working[column] = 0
        working[column] = pd.to_numeric(working[column], errors="coerce").fillna(0)

    agg_spec: dict[str, Any] = {column: "sum" for column in metric_cols}
    for column in text_cols or []:
        agg_spec[column] = _first_nonblank

    return (
        working.groupby(group_cols, dropna=False, as_index=False)
        .agg(agg_spec)
        .reset_index(drop=True)
    )


def _quote_identifier(identifier: str) -> str:
    return f"`{identifier.replace('`', '``')}`"


def _table_exists(engine: Engine, table_name: str) -> bool:
    return inspect(engine).has_table(table_name)


def _render_overview_page_table_sql(table_name: str) -> str:
    spec = OVERVIEW_PAGE_TABLE_SPECS[table_name]
    table_elements = [*spec["columns"], *spec["indexes"]]
    body_sql = ",\n  ".join(table_elements)
    return (
        f"CREATE TABLE {_quote_identifier(table_name)} (\n"
        f"  {body_sql}\n"
        ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    )


def _drop_table_if_exists(
    *,
    engine: Engine,
    table_name: str,
    logger,
    label: str,
    raise_on_error: bool = True,
) -> None:
    try:
        with engine.begin() as conn:
            conn.execute(text(f"DROP TABLE IF EXISTS {_quote_identifier(table_name)}"))
        logger.info("Dropped %s table if exists: %s", label, table_name)
    except Exception:
        logger.exception("Failed to drop %s table: %s", label, table_name)
        if raise_on_error:
            raise


def _cleanup_tables(
    *,
    engine: Engine,
    table_names: list[str],
    logger,
    label: str,
    raise_on_error: bool = True,
) -> None:
    for table_name in dict.fromkeys(name for name in table_names if name):
        _drop_table_if_exists(
            engine=engine,
            table_name=table_name,
            logger=logger,
            label=label,
            raise_on_error=raise_on_error,
        )


def _build_temp_table_name(table_name: str, role: str, refresh_token: str) -> str:
    suffix = f"__{role}_{refresh_token}"
    max_base_length = 64 - len(suffix)
    if max_base_length <= 0:
        raise ValueError(f"Temporary table suffix too long for table '{table_name}'.")
    return f"{table_name[:max_base_length]}{suffix}"


def _list_overview_temp_tables(engine: Engine) -> list[str]:
    base_table_names = list(OVERVIEW_PAGE_TABLE_SPECS.keys())
    temp_prefixes = tuple(
        prefix
        for table_name in base_table_names
        for prefix in (f"{table_name}__stg_", f"{table_name}__bak_")
    )
    return sorted(
        table_name
        for table_name in inspect(engine).get_table_names()
        if table_name.startswith(temp_prefixes)
    )


def _cleanup_stale_overview_temp_tables(*, engine: Engine, logger) -> list[str]:
    stage_name = "_cleanup_stale_overview_temp_tables"
    started_at = _log_stage_start(logger, stage_name)
    stale_tables = _list_overview_temp_tables(engine)
    if stale_tables:
        _cleanup_tables(
            engine=engine,
            table_names=stale_tables,
            logger=logger,
            label="stale_temp",
            raise_on_error=False,
        )
    _log_stage_end(
        logger,
        stage_name,
        started_at,
        droppedTableCount=len(stale_tables),
        droppedTables=stale_tables,
    )
    return stale_tables


def _create_overview_page_table(
    *,
    engine: Engine,
    table_name: str,
    live_table_name: str,
    logger,
) -> None:
    stage_name = "_create_overview_page_table"
    started_at = _log_stage_start(
        logger,
        stage_name,
        liveTableName=live_table_name,
        stagingTableName=table_name,
    )
    _drop_table_if_exists(
        engine=engine,
        table_name=table_name,
        logger=logger,
        label="staging",
    )
    create_sql = _render_overview_page_table_sql(table_name=live_table_name).replace(
        _quote_identifier(live_table_name),
        _quote_identifier(table_name),
        1,
    )
    with engine.begin() as conn:
        conn.execute(text(create_sql))
    _log_stage_end(
        logger,
        stage_name,
        started_at,
        liveTableName=live_table_name,
        stagingTableName=table_name,
    )


def _build_overview_staging_tables(
    *,
    engine: Engine,
    read_models: dict[str, pd.DataFrame],
    refresh_token: str,
    logger,
) -> dict[str, str]:
    missing_tables = [
        table_name for table_name in OVERVIEW_PAGE_TABLE_SPECS if table_name not in read_models
    ]
    if missing_tables:
        raise KeyError(f"Missing overview read models for tables: {missing_tables}")

    staging_tables: dict[str, str] = {}
    stage_write_logger = _get_stage_write_logger()
    try:
        for table_name in OVERVIEW_PAGE_TABLE_SPECS:
            staging_table_name = _build_temp_table_name(table_name, "stg", refresh_token)
            staging_tables[table_name] = staging_table_name
            _create_overview_page_table(
                engine=engine,
                table_name=staging_table_name,
                live_table_name=table_name,
                logger=logger,
            )
            write_started_at = _log_stage_start(
                logger,
                "safe_refresh_table",
                liveTableName=table_name,
                stagingTableName=staging_table_name,
                rowCount=int(len(read_models[table_name])),
            )
            safe_refresh_table(
                df=read_models[table_name],
                engine=engine,
                table_name=staging_table_name,
                logger=stage_write_logger,
                validate_schema=True,
                strict_schema=True,
            )
            _log_stage_end(
                logger,
                "safe_refresh_table",
                write_started_at,
                liveTableName=table_name,
                stagingTableName=staging_table_name,
                rowCount=int(len(read_models[table_name])),
            )
    except Exception:
        _cleanup_tables(
            engine=engine,
            table_names=list(staging_tables.values()),
            logger=logger,
            label="staging",
            raise_on_error=False,
        )
        raise

    return staging_tables


def _swap_overview_live_tables(
    *,
    engine: Engine,
    staging_tables: dict[str, str],
    refresh_token: str,
    logger,
) -> list[str]:
    started_at = _log_stage_start(
        logger,
        "_swap_overview_live_tables",
        refreshToken=refresh_token,
    )
    rename_parts: list[str] = []
    backup_tables: list[str] = []

    for live_table_name in OVERVIEW_PAGE_TABLE_SPECS:
        staging_table_name = staging_tables[live_table_name]
        if not _table_exists(engine, staging_table_name):
            raise RuntimeError(
                f"Overview staging table '{staging_table_name}' does not exist before live swap."
            )

        if _table_exists(engine, live_table_name):
            backup_table_name = _build_temp_table_name(live_table_name, "bak", refresh_token)
            rename_parts.append(
                f"{_quote_identifier(live_table_name)} TO {_quote_identifier(backup_table_name)}"
            )
            backup_tables.append(backup_table_name)

        rename_parts.append(
            f"{_quote_identifier(staging_table_name)} TO {_quote_identifier(live_table_name)}"
        )

    rename_sql = "RENAME TABLE " + ", ".join(rename_parts)
    with engine.begin() as conn:
        conn.execute(text(rename_sql))
    _log_stage_end(
        logger,
        "_swap_overview_live_tables",
        started_at,
        refreshToken=refresh_token,
        stagingTables=staging_tables,
        backupTables=backup_tables,
    )
    return backup_tables


def _refresh_overview_page_tables(
    *,
    engine: Engine,
    read_models: dict[str, pd.DataFrame],
    logger,
) -> None:
    _cleanup_stale_overview_temp_tables(engine=engine, logger=logger)
    refresh_token = uuid4().hex[:8]
    staging_tables = _build_overview_staging_tables(
        engine=engine,
        read_models=read_models,
        refresh_token=refresh_token,
        logger=logger,
    )

    backup_tables: list[str] = []
    try:
        backup_tables = _swap_overview_live_tables(
            engine=engine,
            staging_tables=staging_tables,
            refresh_token=refresh_token,
            logger=logger,
        )
    except Exception:
        _cleanup_tables(
            engine=engine,
            table_names=list(staging_tables.values()),
            logger=logger,
            label="staging",
            raise_on_error=False,
        )
        raise

    _cleanup_tables(
        engine=engine,
        table_names=backup_tables,
        logger=logger,
        label="backup",
        raise_on_error=False,
    )


def _load_inputs(
    engine: Engine,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    ads = ensure_columns(read_table(engine=engine, table_name=ADS_TABLE), REQUIRED_ADS_COLUMNS)
    leads = ensure_columns(read_table(engine=engine, table_name=LEADS_TABLE), REQUIRED_LEAD_COLUMNS)
    profiles = ensure_columns(
        read_table(engine=engine, table_name=PROFILES_TABLE),
        REQUIRED_PROFILE_COLUMNS,
    )
    visits = ensure_columns(read_table(engine=engine, table_name=VISITS_TABLE), REQUIRED_VISIT_COLUMNS)
    return ads, leads, profiles, visits


def _prepare_ads_base(ads: pd.DataFrame) -> pd.DataFrame:
    result = ads.copy()
    result["statDay"] = _normalize_date_series(
        result["stat_day_std"].where(result["stat_day_std"].notna(), result["stat_date_std"])
    )

    name_source = _coalesce_text_columns(result, ["creative_name_std", "creative_name"])
    cleaned_name = _cleanup_canonical_material_name(name_source)
    material_id = _coalesce_text_columns(result, ["creative_id_std", "creative_id"])

    result["canonicalMaterialName"] = cleaned_name.fillna(name_source).fillna(material_id)
    result["primaryMaterialName"] = result["canonicalMaterialName"]
    result["rawMaterialName"] = _coalesce_text_columns(
        result,
        ["creative_name", "creative_name_std", "creative_id_std", "creative_id"],
    )
    result["materialId"] = material_id
    result["materialIdGroup"] = result["materialId"].fillna(MISSING_MATERIAL_ID_PLACEHOLDER)
    result["typeName"] = _coalesce_text_columns(result, ["type_name_std", "type_name"])
    result["moduleName"] = _coalesce_text_columns(result, ["module_name_std", "module_name"])
    result["projectId"] = _coalesce_text_columns(result, ["project_id_std", "project_id"])
    result["projectName"] = _coalesce_text_columns(result, ["project_name_std", "project_name"])
    result["adsAdId"] = _coalesce_text_columns(result, ["ad_id_std", "ad_id"])
    result["planId"] = _coalesce_text_columns(
        result,
        ["ad_id_std", "ad_id", "project_id_std", "project_id"],
    )
    result["planName"] = _coalesce_text_columns(
        result,
        ["ad_name_std", "ad_name", "project_name_std", "project_name"],
    )
    result[STABLE_PLAN_IDENTIFIER_COLUMN] = _build_stable_plan_identifier_series(
        result["planId"],
        result["planName"],
        result["projectId"],
        result["projectName"],
    )
    result["planKey"] = (
        result["planId"]
        .fillna(result["planName"])
        .fillna(result["ads_delivery_row_key"].map(_normalize_optional_text))
        .fillna(MISSING_PLAN_KEY_PLACEHOLDER)
    )

    metric_sources = {
        "spend": ["cost_amount_num", "cost_amount"],
        "impressions": ["impression_count_num", "impression_count"],
        "clicks": ["click_count_num", "click_count"],
        "fans": ["new_fans_count_num", "new_fans_count"],
        "play3s": ["play_3s_count_num", "play_3s_count"],
        "play5s": ["play_5s_count_num", "play_5s_count"],
        "play50Percent": ["play_50_percent_count_num", "play_50_percent_count"],
        "completedPlay": ["completed_play_count_num", "completed_play_count"],
        "messageEntry": ["private_message_entry_count_num", "private_message_entry_count"],
        "messageOpen": ["message_consult_count_num", "message_consult_count"],
        "messageLead": ["message_lead_count_num", "message_lead_count"],
        "formSubmit": ["form_submit_count_num", "form_submit_count"],
        "groupBuyingLead": ["group_buying_lead_count_num", "group_buying_lead_count"],
        "phone400": ["answered_call_count_num", "answered_call_count"],
        "orders": ["total_order_count_num", "total_order_count"],
    }
    for target_column, source_columns in metric_sources.items():
        result[target_column] = _coalesce_numeric_columns(result, source_columns)

    result = result[result["canonicalMaterialName"].notna()].copy()
    result["adsRowCount"] = 1
    for column in MATERIAL_FACT_METRIC_COLUMNS:
        if column not in result.columns:
            result[column] = 0

    return result[
        [
            "ads_delivery_row_key",
            "statDay",
            "canonicalMaterialName",
            "primaryMaterialName",
            "rawMaterialName",
            "materialId",
            "materialIdGroup",
            "typeName",
            "moduleName",
            "projectId",
            "projectName",
            "adsAdId",
            "planKey",
            STABLE_PLAN_IDENTIFIER_COLUMN,
            "planId",
            "planName",
            *MATERIAL_FACT_METRIC_COLUMNS,
        ]
    ].copy()


def _build_ads_lookup_by_row(ads_base: pd.DataFrame) -> pd.DataFrame:
    lookup_columns = [
        "ads_delivery_row_key",
        "statDay",
        "canonicalMaterialName",
        "primaryMaterialName",
        "rawMaterialName",
        "materialId",
        "materialIdGroup",
        "typeName",
        "moduleName",
        "projectId",
        "projectName",
        "adsAdId",
        "planKey",
        STABLE_PLAN_IDENTIFIER_COLUMN,
        "planId",
        "planName",
    ]
    return ads_base[lookup_columns].drop_duplicates(subset=["ads_delivery_row_key"], keep="first")


def _build_attributed_lead_events(
    leads: pd.DataFrame,
    ads_lookup: pd.DataFrame,
    creative_name_lookup: pd.DataFrame,
) -> pd.DataFrame:
    attributed = _build_lead_creative_attribution(leads.copy(), creative_name_lookup)
    attributed = attributed[
        attributed["matched_ads_delivery_row_key"].notna() & attributed["lead_id_std"].notna()
    ].copy()
    if attributed.empty:
        return pd.DataFrame()

    result = attributed.merge(
        ads_lookup,
        left_on="matched_ads_delivery_row_key",
        right_on="ads_delivery_row_key",
        how="inner",
    )
    result["statDay"] = _normalize_date_series(result["lead_date_std"])
    result["newLead"] = result["is_new_customer_lead"].map(_flag_to_int)
    result["validLead"] = result["is_valid_lead"].map(_flag_to_int)
    result["duplicateLead"] = result["is_duplicate_lead"].map(_flag_to_int)
    result["invalidLead"] = result["is_invalid_lead"].map(_flag_to_int)
    result["leadAdId"] = _coalesce_text_columns(result, ["ad_id_std", "ad_id"])
    result["leadPlanId"] = _coalesce_text_columns(result, ["ad_plan_id_std", "ad_plan_id"])
    return result


def _build_attributed_profile_events(
    profiles: pd.DataFrame,
    ads_lookup: pd.DataFrame,
    creative_id_lookup: pd.DataFrame,
) -> pd.DataFrame:
    attributed = _attach_creative_attribution_by_id(
        base_df=profiles.copy(),
        object_type="PROFILE",
        object_id_col="card_no_std",
        bridge_raw_col="creative_source",
        bridge_std_col="creative_source_std",
        bridge_type_name="PROFILE_CREATIVE_SOURCE_TO_CREATIVE_ID",
        creative_lookup=creative_id_lookup,
    )
    attributed = attributed[
        attributed["matched_ads_delivery_row_key"].notna() & attributed["card_no_std"].notna()
    ].copy()
    if attributed.empty:
        return pd.DataFrame()

    result = attributed.merge(
        ads_lookup,
        left_on="matched_ads_delivery_row_key",
        right_on="ads_delivery_row_key",
        how="inner",
    )
    result["statDay"] = _normalize_date_series(result["profile_date_std"])
    result["profileCreate"] = 1
    result["addV"] = result["has_wechat_flag"].map(_flag_to_int)
    return result


def _build_attributed_visit_events(
    visits: pd.DataFrame,
    ads_lookup: pd.DataFrame,
    creative_id_lookup: pd.DataFrame,
) -> pd.DataFrame:
    attributed = _attach_creative_attribution_by_id(
        base_df=visits.copy(),
        object_type="VISIT",
        object_id_col="visit_row_key",
        bridge_raw_col="visit_creative",
        bridge_std_col="visit_creative_std",
        bridge_type_name="VISIT_CREATIVE_TO_CREATIVE_ID",
        creative_lookup=creative_id_lookup,
    )
    attributed = attributed[
        attributed["matched_ads_delivery_row_key"].notna() & attributed["visit_row_key"].notna()
    ].copy()
    if attributed.empty:
        return pd.DataFrame()

    result = attributed.merge(
        ads_lookup,
        left_on="matched_ads_delivery_row_key",
        right_on="ads_delivery_row_key",
        how="inner",
    )
    result["statDay"] = _normalize_date_series(result["visit_date_std"])
    result["firstVisit"] = result["is_first_visit_arrived_flag"].map(_flag_to_int)
    result["repeatVisit"] = result["is_return_visit_arrived_flag"].map(_flag_to_int)
    result["firstDeal"] = result["is_first_visit_revenue_flag"].map(_flag_to_int)
    result["repeatDeal"] = result["is_return_visit_revenue_flag"].map(_flag_to_int)
    result["newRevenue"] = result.apply(
        lambda row: float(row["received_amount_num"] or 0)
        if _flag_to_int(row["is_new_customer_revenue_flag"]) == 1
        else 0.0,
        axis=1,
    )
    result["firstRevenue"] = result.apply(
        lambda row: float(row["received_amount_num"] or 0)
        if _flag_to_int(row["is_first_visit_revenue_flag"]) == 1
        else 0.0,
        axis=1,
    )
    result["repeatRevenue"] = result.apply(
        lambda row: float(row["received_amount_num"] or 0)
        if _flag_to_int(row["is_return_visit_revenue_flag"]) == 1
        else 0.0,
        axis=1,
    )
    return result


def _build_material_daily_fact(
    ads_base: pd.DataFrame,
    lead_events: pd.DataFrame,
    profile_events: pd.DataFrame,
    visit_events: pd.DataFrame,
) -> pd.DataFrame:
    group_cols = [
        "statDay",
        "canonicalMaterialName",
        "primaryMaterialName",
        "typeName",
        "moduleName",
    ]

    ads_component = ads_base[group_cols + MATERIAL_FACT_METRIC_COLUMNS].copy()

    lead_component = pd.DataFrame(columns=group_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not lead_events.empty:
        lead_component = lead_events[group_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            lead_component[column] = 0
        lead_component["newLead"] = lead_events["newLead"]
        lead_component["validLead"] = lead_events["validLead"]
        lead_component["duplicateLead"] = lead_events["duplicateLead"]
        lead_component["invalidLead"] = lead_events["invalidLead"]

    profile_component = pd.DataFrame(columns=group_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not profile_events.empty:
        profile_component = profile_events[group_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            profile_component[column] = 0
        profile_component["profileCreate"] = profile_events["profileCreate"]
        profile_component["addV"] = profile_events["addV"]

    visit_component = pd.DataFrame(columns=group_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not visit_events.empty:
        visit_component = visit_events[group_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            visit_component[column] = 0
        visit_component["firstVisit"] = visit_events["firstVisit"]
        visit_component["repeatVisit"] = visit_events["repeatVisit"]
        visit_component["firstDeal"] = visit_events["firstDeal"]
        visit_component["repeatDeal"] = visit_events["repeatDeal"]
        visit_component["newRevenue"] = visit_events["newRevenue"]
        visit_component["firstRevenue"] = visit_events["firstRevenue"]
        visit_component["repeatRevenue"] = visit_events["repeatRevenue"]

    combined = pd.concat(
        [ads_component, lead_component, profile_component, visit_component],
        ignore_index=True,
        sort=False,
    )
    return _aggregate_fact(
        combined,
        group_cols=group_cols,
        metric_cols=MATERIAL_FACT_METRIC_COLUMNS,
    )


def _build_material_id_daily_fact(
    ads_base: pd.DataFrame,
    lead_events: pd.DataFrame,
    profile_events: pd.DataFrame,
    visit_events: pd.DataFrame,
) -> pd.DataFrame:
    group_cols = [
        "statDay",
        "canonicalMaterialName",
        "primaryMaterialName",
        "typeName",
        "moduleName",
        "materialIdGroup",
    ]
    text_cols = ["materialId"]

    ads_component = ads_base[group_cols + text_cols + MATERIAL_FACT_METRIC_COLUMNS].copy()

    lead_component = pd.DataFrame(columns=group_cols + text_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not lead_events.empty:
        lead_component = lead_events[group_cols + text_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            lead_component[column] = 0
        lead_component["newLead"] = lead_events["newLead"]
        lead_component["validLead"] = lead_events["validLead"]
        lead_component["duplicateLead"] = lead_events["duplicateLead"]
        lead_component["invalidLead"] = lead_events["invalidLead"]

    profile_component = pd.DataFrame(columns=group_cols + text_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not profile_events.empty:
        profile_component = profile_events[group_cols + text_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            profile_component[column] = 0
        profile_component["profileCreate"] = profile_events["profileCreate"]
        profile_component["addV"] = profile_events["addV"]

    visit_component = pd.DataFrame(columns=group_cols + text_cols + MATERIAL_FACT_METRIC_COLUMNS)
    if not visit_events.empty:
        visit_component = visit_events[group_cols + text_cols].copy()
        for column in MATERIAL_FACT_METRIC_COLUMNS:
            visit_component[column] = 0
        visit_component["firstVisit"] = visit_events["firstVisit"]
        visit_component["repeatVisit"] = visit_events["repeatVisit"]
        visit_component["firstDeal"] = visit_events["firstDeal"]
        visit_component["repeatDeal"] = visit_events["repeatDeal"]
        visit_component["newRevenue"] = visit_events["newRevenue"]
        visit_component["firstRevenue"] = visit_events["firstRevenue"]
        visit_component["repeatRevenue"] = visit_events["repeatRevenue"]

    combined = pd.concat(
        [ads_component, lead_component, profile_component, visit_component],
        ignore_index=True,
        sort=False,
    )
    return _aggregate_fact(
        combined,
        group_cols=group_cols,
        text_cols=text_cols,
        metric_cols=MATERIAL_FACT_METRIC_COLUMNS,
    )


def _build_plan_lead_assignments(
    leads: pd.DataFrame,
    ads_lookup: pd.DataFrame,
    creative_name_lookup: pd.DataFrame,
) -> pd.DataFrame:
    lead_base = leads.copy()
    lead_base["statDay"] = _normalize_date_series(lead_base["lead_date_std"])
    lead_base["leadAdId"] = _coalesce_text_columns(lead_base, ["ad_id_std", "ad_id"])
    lead_base["leadPlanId"] = _coalesce_text_columns(lead_base, ["ad_plan_id_std", "ad_plan_id"])

    creative_attributed = _build_lead_creative_attribution(lead_base.copy(), creative_name_lookup)
    creative_attributed = creative_attributed[
        creative_attributed["lead_source_row_id"].notna()
    ][["lead_source_row_id", "matched_ads_delivery_row_key"]].drop_duplicates(
        subset=["lead_source_row_id"],
        keep="first",
    )
    lead_base = lead_base.merge(creative_attributed, on="lead_source_row_id", how="left")

    plan_lookup = ads_lookup[
        [
            "ads_delivery_row_key",
            "statDay",
            "canonicalMaterialName",
            "primaryMaterialName",
            "typeName",
            "moduleName",
            "planKey",
            STABLE_PLAN_IDENTIFIER_COLUMN,
            "planId",
            "planName",
            "adsAdId",
            "projectId",
        ]
    ].drop_duplicates()

    candidate_frames: list[pd.DataFrame] = []

    ad_leads = lead_base[lead_base["leadAdId"].notna()].copy()
    if not ad_leads.empty:
        ad_candidates = ad_leads.merge(
            plan_lookup,
            left_on="leadAdId",
            right_on="adsAdId",
            how="inner",
            suffixes=("", "_plan"),
        )
        if not ad_candidates.empty:
            ad_candidates["matchPriority"] = ad_candidates.apply(
                lambda row: 1 if row["statDay"] == row["statDay_plan"] else 2,
                axis=1,
            )
            candidate_frames.append(ad_candidates)

    project_leads = lead_base[lead_base["leadPlanId"].notna()].copy()
    if not project_leads.empty:
        project_candidates = project_leads.merge(
            plan_lookup,
            left_on="leadPlanId",
            right_on="projectId",
            how="inner",
            suffixes=("", "_plan"),
        )
        if not project_candidates.empty:
            project_candidates["matchPriority"] = project_candidates.apply(
                lambda row: 3 if row["statDay"] == row["statDay_plan"] else 4,
                axis=1,
            )
            candidate_frames.append(project_candidates)

    fallback_leads = lead_base[lead_base["matched_ads_delivery_row_key"].notna()].copy()
    if not fallback_leads.empty:
        fallback_candidates = fallback_leads.merge(
            plan_lookup,
            left_on="matched_ads_delivery_row_key",
            right_on="ads_delivery_row_key",
            how="inner",
            suffixes=("", "_plan"),
        )
        if not fallback_candidates.empty:
            fallback_candidates["matchPriority"] = fallback_candidates.apply(
                lambda row: 5 if row["statDay"] == row["statDay_plan"] else 6,
                axis=1,
            )
            candidate_frames.append(fallback_candidates)

    if not candidate_frames:
        return pd.DataFrame()

    candidates = pd.concat(candidate_frames, ignore_index=True, sort=False)
    candidates["dateDistance"] = (
        pd.to_datetime(candidates["statDay_plan"]) - pd.to_datetime(candidates["statDay"])
    ).abs().dt.days
    candidates["isFutureMatch"] = (
        pd.to_datetime(candidates["statDay_plan"]) > pd.to_datetime(candidates["statDay"])
    ).astype(int)
    candidates["matchedStatOrdinal"] = pd.to_datetime(candidates["statDay_plan"]).map(
        lambda value: value.toordinal() if pd.notna(value) else -1
    )

    candidates = candidates.sort_values(
        by=[
            "lead_source_row_id",
            "matchPriority",
            "isFutureMatch",
            "dateDistance",
            "matchedStatOrdinal",
            "planName",
            "canonicalMaterialName",
        ],
        ascending=[True, True, True, True, False, True, True],
        na_position="last",
    )
    assignments = candidates.drop_duplicates(subset=["lead_source_row_id"], keep="first").copy()
    assignments["messageLead"] = 1
    assignments["newLead"] = assignments["is_new_customer_lead"].map(_flag_to_int)
    assignments["oldLead"] = assignments["is_duplicate_lead"].map(_flag_to_int)
    assignments["invalidLead"] = assignments["is_invalid_lead"].map(_flag_to_int)
    assignments["validLead"] = assignments["is_valid_lead"].map(_flag_to_int)
    return assignments


def _build_material_plan_daily_fact(
    ads_base: pd.DataFrame,
    plan_lead_assignments: pd.DataFrame,
) -> pd.DataFrame:
    group_cols = [
        "statDay",
        "canonicalMaterialName",
        "primaryMaterialName",
        "typeName",
        "moduleName",
        "planKey",
        STABLE_PLAN_IDENTIFIER_COLUMN,
    ]
    text_cols = ["planId", "planName"]

    ads_component = ads_base[
        group_cols
        + text_cols
        + ["adsRowCount", "spend", "impressions", "clicks", "messageEntry", "messageOpen"]
    ].copy()
    for column in ["messageLead", "newLead", "oldLead", "invalidLead", "validLead"]:
        ads_component[column] = 0

    lead_component = pd.DataFrame(columns=group_cols + text_cols + PLAN_FACT_METRIC_COLUMNS)
    if not plan_lead_assignments.empty:
        lead_component = plan_lead_assignments[
            group_cols + text_cols + ["messageLead", "newLead", "oldLead", "invalidLead", "validLead"]
        ].copy()
        for column in ["adsRowCount", "spend", "impressions", "clicks", "messageEntry", "messageOpen"]:
            lead_component[column] = 0

    combined = pd.concat([ads_component, lead_component], ignore_index=True, sort=False)
    return _aggregate_fact(
        combined,
        group_cols=group_cols,
        text_cols=text_cols,
        metric_cols=PLAN_FACT_METRIC_COLUMNS,
    )


def _build_material_snapshot(ads_base: pd.DataFrame) -> pd.DataFrame:
    if ads_base.empty:
        return pd.DataFrame(
            columns=[
                "canonicalMaterialName",
                "primaryMaterialName",
                "rawMaterialNameList",
                "materialIdList",
                "typeNameList",
                "moduleNameList",
                "firstOnlineDate",
                "lastOnlineDate",
                "actualOnlineDays",
                "historicalPlanCount",
                "historicalMaterialIdCount",
            ]
        )

    grouped = ads_base.groupby("canonicalMaterialName", dropna=False, as_index=False).agg(
        primaryMaterialName=("primaryMaterialName", _first_nonblank),
        rawMaterialNameList=("rawMaterialName", _join_unique_text),
        materialIdList=("materialId", _join_unique_text),
        typeNameList=("typeName", _join_unique_text),
        moduleNameList=("moduleName", _join_unique_text),
        firstOnlineDate=("statDay", "min"),
        lastOnlineDate=("statDay", "max"),
        actualOnlineDays=("statDay", pd.Series.nunique),
        historicalPlanCount=(STABLE_PLAN_IDENTIFIER_COLUMN, _count_distinct_nonblank_text),
        historicalMaterialIdCount=("materialId", _count_distinct_nonblank_text),
    )
    return grouped.reset_index(drop=True)


def build_overview_read_models(engine: Engine) -> dict[str, pd.DataFrame]:
    logger = get_logger("build_overview_read_models")

    total_started_at = _log_stage_start(logger, "build_overview_read_models")

    ads, leads, profiles, visits = _run_logged_stage(
        logger,
        "_load_inputs",
        _load_inputs,
        engine,
        payload_builder=_load_inputs_payload,
    )
    log_dataframe_summary(logger, ads, ADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, leads, LEADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, visits, VISITS_TABLE, {"stage": "input_loaded"})

    ads_base = _run_logged_stage(
        logger,
        "_prepare_ads_base",
        _prepare_ads_base,
        ads,
        payload_builder=_df_row_payload,
    )
    ads_lookup = _build_ads_lookup_by_row(ads_base)
    creative_id_lookup = _build_creative_id_lookup(ads)
    creative_name_lookup = _build_creative_name_lookup(ads)

    lead_events = _run_logged_stage(
        logger,
        "_build_attributed_lead_events",
        _build_attributed_lead_events,
        leads,
        ads_lookup,
        creative_name_lookup,
        payload_builder=_df_row_payload,
    )
    profile_events = _run_logged_stage(
        logger,
        "_build_attributed_profile_events",
        _build_attributed_profile_events,
        profiles,
        ads_lookup,
        creative_id_lookup,
        payload_builder=_df_row_payload,
    )
    visit_events = _run_logged_stage(
        logger,
        "_build_attributed_visit_events",
        _build_attributed_visit_events,
        visits,
        ads_lookup,
        creative_id_lookup,
        payload_builder=_df_row_payload,
    )
    plan_lead_assignments = _run_logged_stage(
        logger,
        "_build_plan_lead_assignments",
        _build_plan_lead_assignments,
        leads,
        ads_lookup,
        creative_name_lookup,
        payload_builder=_df_row_payload,
    )

    material_daily_fact = _run_logged_stage(
        logger,
        "_build_material_daily_fact",
        _build_material_daily_fact,
        ads_base=ads_base,
        lead_events=lead_events,
        profile_events=profile_events,
        visit_events=visit_events,
        payload_builder=_df_row_payload,
    )
    material_id_daily_fact = _run_logged_stage(
        logger,
        "_build_material_id_daily_fact",
        _build_material_id_daily_fact,
        ads_base=ads_base,
        lead_events=lead_events,
        profile_events=profile_events,
        visit_events=visit_events,
        payload_builder=_df_row_payload,
    )
    material_plan_daily_fact = _run_logged_stage(
        logger,
        "_build_material_plan_daily_fact",
        _build_material_plan_daily_fact,
        ads_base=ads_base,
        plan_lead_assignments=plan_lead_assignments,
        payload_builder=_df_row_payload,
    )
    material_snapshot = _run_logged_stage(
        logger,
        "_build_material_snapshot",
        _build_material_snapshot,
        ads_base,
        payload_builder=_df_row_payload,
    )

    read_models = {
        PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE: add_audit_columns(
            material_daily_fact,
            source_table=f"{ADS_TABLE}+{LEADS_TABLE}+{PROFILES_TABLE}+{VISITS_TABLE}",
            process_name="build_overview_read_models",
        ),
        PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE: add_audit_columns(
            material_id_daily_fact,
            source_table=f"{ADS_TABLE}+{LEADS_TABLE}+{PROFILES_TABLE}+{VISITS_TABLE}",
            process_name="build_overview_read_models",
        ),
        PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE: add_audit_columns(
            material_plan_daily_fact,
            source_table=f"{ADS_TABLE}+{LEADS_TABLE}",
            process_name="build_overview_read_models",
        ),
        PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE: add_audit_columns(
            material_snapshot,
            source_table=ADS_TABLE,
            process_name="build_overview_read_models",
        ),
    }

    for table_name, dataframe in read_models.items():
        log_dataframe_summary(logger, dataframe, table_name, {"stage": "build_done"})

    _log_stage_end(
        logger,
        "build_overview_read_models",
        total_started_at,
        materialDailyFactRows=int(len(material_daily_fact)),
        materialIdDailyFactRows=int(len(material_id_daily_fact)),
        materialPlanDailyFactRows=int(len(material_plan_daily_fact)),
        materialSnapshotRows=int(len(material_snapshot)),
    )
    return read_models


def save_overview_read_models(engine: Engine) -> dict[str, pd.DataFrame]:
    logger = get_logger("build_overview_read_models")
    total_started_at = _log_stage_start(logger, "save_overview_read_models")
    read_models = build_overview_read_models(engine)
    _refresh_overview_page_tables(engine=engine, read_models=read_models, logger=logger)
    _log_stage_end(logger, "save_overview_read_models", total_started_at)

    return read_models


def main() -> None:
    engine = get_engine_from_env()
    save_overview_read_models(engine=engine)


if __name__ == "__main__":
    main()
