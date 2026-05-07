from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from threading import Event, Lock
from time import monotonic
from typing import Any, Iterable, Optional

import pandas as pd
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


REQUIRED_TARGET_TABLES = [
    "ads_delivery_clean_detail",
    "leads_clean_detail",
    "profiles_clean_detail",
    "visits_clean_detail",
    "lead_profile_match_result",
    "profile_visit_match_result",
    "customer_chain_main_result",
    "ad_attribution_detail",
    "creative_attribution_detail",
]

QUERY_REQUIRED_TABLES = [
    "ads_delivery_clean_detail",
    "leads_clean_detail",
    "profiles_clean_detail",
    "visits_clean_detail",
    "ad_attribution_detail",
    "creative_attribution_detail",
]

ALL_DIMENSION_VALUE = "all"
ALL_DIMENSION_LABEL = "全部"
UNCATEGORIZED_DIMENSION_LABEL = "未分类"

UNKNOWN_DIMENSION_TOKENS = ("unknown", "null", "nan", "n/a", "#n/a")
HIDDEN_ALL_ONLY_TYPE_VALUE = "__dashboard_hidden_all_only__"
HIDDEN_ALL_ONLY_MODULE_VALUE = "__dashboard_hidden_all_only__"
HIDDEN_TYPE_SUMMARY_MODULE_VALUE = "__dashboard_hidden_type_summary__"
DOCTOR_CHANNEL_PREFIX = "线下合作/"
LOCAL_PUSH_CHANNEL_PREFIX = "抖音/"
DOCTOR_TYPE_LABEL = "医生号"
LOCAL_PUSH_TYPE_LABEL = "本地推"
LOCAL_PUSH_DEFAULT_MODULE = "抖音团购(自然流)"

DEFAULT_METRIC_KEYS = [
    "adCost",
    "messageOpen",
    "messageLead",
    "totalLead",
    "newLead",
    "validLead",
    "invalidLead",
    "duplicateLead",
    "profileCreate",
    "firstVisit",
    "firstDeal",
    "firstRevenue",
    "repeatVisit",
    "repeatRevenue",
    "newRevenue",
    "roi",
]

COUNT_METRIC_KEYS = {
    "impressions",
    "clicks",
    "fans",
    "messageEntry",
    "messageOpen",
    "messageLead",
    "groupBuyingLead",
    "phone400",
    "orders",
    "formSubmit",
    "totalLead",
    "newLead",
    "validLead",
    "invalidLead",
    "duplicateLead",
    "profileCreate",
    "addV",
    "repeatContact",
    "firstVisit",
    "repeatVisit",
    "firstDeal",
    "repeatDeal",
}

CURRENCY_METRIC_KEYS = {
    "adCost",
    "newRevenue",
    "firstRevenue",
    "repeatRevenue",
    "profileCost",
    "costPerThousand",
    "costPerClick",
    "costPerFan",
    "costPerEntry",
    "costPerOpen",
    "costPerPhone",
    "costPerLead",
    "costPerValidLead",
    "costPerAddV",
    "costPerVisit",
    "first客单",
    "firstUnitPrice",
    "repeatUnitPrice",
    "newCustomerUnitPrice",
}

PERCENT_METRIC_KEYS = {
    "visitRate",
    "dealRate",
    "clickRate",
    "entryRate",
    "openRate",
    "leadRate",
    "profileRate",
    "addVRate",
    "invalidRate",
    "invalidRatio",
    "duplicateRate",
    "firstDealRate",
    "repeatDealRate",
    "newCustomerDealRate",
}

DECIMAL_METRIC_KEYS = {"roi"}

SUPPORTED_METRIC_KEYS = set().union(
    COUNT_METRIC_KEYS,
    CURRENCY_METRIC_KEYS,
    PERCENT_METRIC_KEYS,
    DECIMAL_METRIC_KEYS,
)

BASE_METRIC_KEYS = [
    "adCost",
    "impressions",
    "clicks",
    "fans",
    "messageEntry",
    "messageOpen",
    "messageLead",
    "groupBuyingLead",
    "phone400",
    "orders",
    "formSubmit",
    "newLead",
    "validLead",
    "invalidLead",
    "duplicateLead",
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

DB_CHECK_CACHE_TTL_SECONDS = 60.0
AGGREGATION_CACHE_TTL_SECONDS = 30.0
META_CACHE_TTL_SECONDS = 30.0

_DB_CHECK_CACHE: dict[str, dict[str, Any]] = {}
_META_CACHE: dict[str, dict[str, Any]] = {}
_AGGREGATION_CACHE: dict[str, dict[str, Any]] = {}
_AGGREGATION_IN_FLIGHT: dict[str, Event] = {}
_AGGREGATION_LOCK = Lock()


class DashboardQueryError(ValueError):
    pass


class DashboardDataUnavailableError(RuntimeError):
    pass


@dataclass(frozen=True)
class DateWindow:
    start: date
    end: date

    @property
    def start_str(self) -> str:
        return self.start.isoformat()

    @property
    def end_str(self) -> str:
        return self.end.isoformat()


@dataclass(frozen=True)
class DashboardAggregationContext:
    grouped_base_df: pd.DataFrame
    type_options: list[dict[str, Any]]


def get_engine_cache_key(engine: Engine) -> str:
    return str(engine.url)


def build_db_check(engine: Engine) -> dict[str, Any]:
    cache_key = get_engine_cache_key(engine)
    now = monotonic()
    cached = _DB_CHECK_CACHE.get(cache_key)
    if cached and (now - cached["timestamp"]) < DB_CHECK_CACHE_TTL_SECONDS:
        return dict(cached["value"])

    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    available_target_tables = len(existing_tables.intersection(REQUIRED_TARGET_TABLES))
    status = "ok" if available_target_tables == len(REQUIRED_TARGET_TABLES) else "partial"

    value = {
        "status": status,
        "requiredTargetTables": len(REQUIRED_TARGET_TABLES),
        "availableTargetTables": available_target_tables,
        "existingTables": sorted(existing_tables.intersection(REQUIRED_TARGET_TABLES)),
    }
    _DB_CHECK_CACHE[cache_key] = {
        "timestamp": now,
        "value": dict(value),
    }
    return value


def ensure_meta_table_available(engine: Engine) -> dict[str, Any]:
    db_check = build_db_check(engine)
    if "ads_delivery_clean_detail" not in set(db_check["existingTables"]):
        raise DashboardDataUnavailableError(
            "Missing dashboard meta table: ['ads_delivery_clean_detail']"
        )
    return db_check


def ensure_query_tables_available(engine: Engine) -> dict[str, Any]:
    db_check = build_db_check(engine)
    existing_tables = set(db_check["existingTables"])
    missing_query_tables = [
        table_name for table_name in QUERY_REQUIRED_TABLES if table_name not in existing_tables
    ]
    if missing_query_tables:
        raise DashboardDataUnavailableError(
            f"Missing dashboard query tables: {missing_query_tables}"
        )
    return db_check


def parse_iso_date(value: str, field_name: str) -> date:
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except Exception as exc:
        raise DashboardQueryError(f"{field_name} must be in YYYY-MM-DD format.") from exc


def parse_metrics(metrics: Optional[str]) -> list[str]:
    if not metrics:
        return list(DEFAULT_METRIC_KEYS)

    metric_keys = [item.strip() for item in metrics.split(",") if item.strip()]
    if not metric_keys:
        return list(DEFAULT_METRIC_KEYS)

    invalid_metric_keys = [
        metric_key for metric_key in metric_keys if metric_key not in SUPPORTED_METRIC_KEYS
    ]
    if invalid_metric_keys:
        raise DashboardQueryError(f"Unsupported metric key(s): {invalid_metric_keys}")

    return list(dict.fromkeys(metric_keys))


def build_compare_window(
    current_window: DateWindow,
    compare_mode: Optional[str],
    compare_month: Optional[str],
    compare_start_date: Optional[str],
    compare_end_date: Optional[str],
) -> DateWindow:
    mode = (compare_mode or "previous_period").strip().lower()

    if mode == "previous_period":
        if compare_month or compare_start_date or compare_end_date:
            raise DashboardQueryError(
                "compareMonth, compareStartDate, and compareEndDate must be empty when compareMode=previous_period."
            )
        day_count = (current_window.end - current_window.start).days + 1
        compare_end = current_window.start - timedelta(days=1)
        compare_start = compare_end - timedelta(days=day_count - 1)
        return DateWindow(start=compare_start, end=compare_end)

    if mode == "month":
        if not compare_month:
            raise DashboardQueryError("compareMonth is required when compareMode=month.")
        if compare_start_date or compare_end_date:
            raise DashboardQueryError(
                "compareStartDate and compareEndDate must be empty when compareMode=month."
            )
        try:
            year_str, month_str = compare_month.split("-", 1)
            year = int(year_str)
            month = int(month_str)
            last_day = calendar.monthrange(year, month)[1]
        except Exception as exc:
            raise DashboardQueryError("compareMonth must be in YYYY-MM format.") from exc
        return DateWindow(start=date(year, month, 1), end=date(year, month, last_day))

    if mode == "custom":
        if compare_month:
            raise DashboardQueryError("compareMonth must be empty when compareMode=custom.")
        if not compare_start_date or not compare_end_date:
            raise DashboardQueryError(
                "compareStartDate and compareEndDate are required when compareMode=custom."
            )
        compare_window = DateWindow(
            start=parse_iso_date(compare_start_date, "compareStartDate"),
            end=parse_iso_date(compare_end_date, "compareEndDate"),
        )
        if compare_window.start > compare_window.end:
            raise DashboardQueryError("compareStartDate cannot be after compareEndDate.")
        return compare_window

    raise DashboardQueryError("compareMode must be one of previous_period, month, custom.")


def sql_normalized_dimension(column_sql: str) -> str:
    unknown_tokens = ", ".join(f"'{token}'" for token in UNKNOWN_DIMENSION_TOKENS)
    return f"""
        CASE
            WHEN {column_sql} IS NULL THEN '{UNCATEGORIZED_DIMENSION_LABEL}'
            WHEN TRIM({column_sql}) = '' THEN '{UNCATEGORIZED_DIMENSION_LABEL}'
            WHEN LOWER(TRIM({column_sql})) IN ({unknown_tokens}) THEN '{UNCATEGORIZED_DIMENSION_LABEL}'
            ELSE TRIM({column_sql})
        END
    """


def build_period_query_params(current_window: DateWindow, compare_window: DateWindow) -> dict[str, Any]:
    return {
        "current_start_date": current_window.start_str,
        "current_end_date": current_window.end_str,
        "compare_start_date": compare_window.start_str,
        "compare_end_date": compare_window.end_str,
        "current_start_datetime": f"{current_window.start_str} 00:00:00",
        "current_end_exclusive_datetime": f"{(current_window.end + timedelta(days=1)).isoformat()} 00:00:00",
        "compare_start_datetime": f"{compare_window.start_str} 00:00:00",
        "compare_end_exclusive_datetime": f"{(compare_window.end + timedelta(days=1)).isoformat()} 00:00:00",
    }


def create_empty_group_frame(include_period: bool = False) -> pd.DataFrame:
    columns = ["typeValue", "moduleValue", *BASE_METRIC_KEYS]
    if include_period:
        columns = ["periodKey", *columns]
    return pd.DataFrame(columns=columns)


def is_hidden_type_value(value: Any) -> bool:
    return str(value) == HIDDEN_ALL_ONLY_TYPE_VALUE


def is_hidden_module_value(value: Any) -> bool:
    return str(value) in {HIDDEN_ALL_ONLY_MODULE_VALUE, HIDDEN_TYPE_SUMMARY_MODULE_VALUE}


def fetch_dataframe(engine: Engine, sql: str, params: dict[str, Any]) -> pd.DataFrame:
    with engine.connect() as conn:
        return pd.read_sql(text(sql), conn, params=params)


def query_meta_dimension_rows(engine: Engine) -> pd.DataFrame:
    type_sql = sql_normalized_dimension("type_name_std")
    module_sql = sql_normalized_dimension("module_name_std")
    sql = f"""
        SELECT DISTINCT
            {type_sql} AS typeValue,
            {module_sql} AS moduleValue
        FROM ads_delivery_clean_detail
        ORDER BY typeValue, moduleValue
    """
    return fetch_dataframe(engine, sql, {})


def build_type_options_from_rows(type_module_df: pd.DataFrame) -> list[dict[str, Any]]:
    if type_module_df.empty:
        return [
            {
                "value": ALL_DIMENSION_VALUE,
                "label": ALL_DIMENSION_LABEL,
                "modules": [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}],
            }
        ]

    work = type_module_df.copy()
    work["typeValue"] = work["typeValue"].astype("string")
    work["moduleValue"] = work["moduleValue"].astype("string")
    work = work.drop_duplicates().sort_values(by=["typeValue", "moduleValue"], kind="mergesort")

    type_options = [
        {
            "value": ALL_DIMENSION_VALUE,
            "label": ALL_DIMENSION_LABEL,
            "modules": [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}],
        }
    ]
    for type_value, group_df in work.groupby("typeValue", sort=False):
        modules = [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}]
        modules.extend(
            {"value": module_value, "label": module_value}
            for module_value in group_df["moduleValue"].tolist()
        )
        type_options.append({"value": type_value, "label": type_value, "modules": modules})

    return type_options


def build_type_options_from_grouped_rows(grouped_base_df: pd.DataFrame) -> list[dict[str, Any]]:
    if grouped_base_df.empty:
        return []

    visible = grouped_base_df[~grouped_base_df["typeValue"].apply(is_hidden_type_value)].copy()
    if visible.empty:
        return []

    visible["typeValue"] = visible["typeValue"].astype("string")
    visible["moduleValue"] = visible["moduleValue"].astype("string")
    visible = visible.drop_duplicates(subset=["typeValue", "moduleValue"]).sort_values(
        by=["typeValue", "moduleValue"],
        kind="mergesort",
    )

    type_options: list[dict[str, Any]] = []
    for type_value, group_df in visible.groupby("typeValue", sort=False):
        modules = [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}]
        module_values = [
            module_value
            for module_value in group_df["moduleValue"].tolist()
            if not is_hidden_module_value(module_value)
        ]
        modules.extend({"value": module_value, "label": module_value} for module_value in module_values)
        type_options.append({"value": type_value, "label": type_value, "modules": modules})

    return type_options


def merge_type_options(
    primary_options: list[dict[str, Any]],
    secondary_options: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    merged: list[dict[str, Any]] = [
        {
            "value": ALL_DIMENSION_VALUE,
            "label": ALL_DIMENSION_LABEL,
            "modules": [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}],
        }
    ]
    type_index: dict[str, int] = {}

    def ensure_type_entry(type_value: str, type_label: str) -> dict[str, Any]:
        existing_idx = type_index.get(type_value)
        if existing_idx is not None:
            return merged[existing_idx]

        entry = {
            "value": type_value,
            "label": type_label,
            "modules": [{"value": ALL_DIMENSION_VALUE, "label": ALL_DIMENSION_LABEL}],
        }
        merged.append(entry)
        type_index[type_value] = len(merged) - 1
        return entry

    for options in (primary_options, secondary_options):
        for option in options:
            type_value = option["value"]
            if type_value == ALL_DIMENSION_VALUE:
                continue

            entry = ensure_type_entry(type_value, option["label"])
            existing_module_values = {module["value"] for module in entry["modules"]}
            for module in option["modules"]:
                module_value = module["value"]
                if module_value == ALL_DIMENSION_VALUE or is_hidden_module_value(module_value):
                    continue
                if module_value not in existing_module_values:
                    entry["modules"].append({"value": module_value, "label": module["label"]})
                    existing_module_values.add(module_value)

    return merged


def build_meta_cache_key(engine: Engine) -> str:
    return "|".join([get_engine_cache_key(engine), "meta", "historical"])


def get_or_build_meta_type_options(
    engine: Engine,
) -> list[dict[str, Any]]:
    cache_key = build_meta_cache_key(engine)
    now = monotonic()
    cached = _META_CACHE.get(cache_key)
    if cached and (now - cached["timestamp"]) < META_CACHE_TTL_SECONDS:
        return [
            {
                "value": item["value"],
                "label": item["label"],
                "modules": [dict(module) for module in item["modules"]],
            }
            for item in cached["value"]
        ]

    type_options = build_type_options_from_rows(query_meta_dimension_rows(engine))
    _META_CACHE[cache_key] = {
        "timestamp": now,
        "value": [
            {
                "value": item["value"],
                "label": item["label"],
                "modules": [dict(module) for module in item["modules"]],
            }
            for item in type_options
        ],
    }
    return type_options


def validate_selected_dimension(
    type_options: list[dict[str, Any]],
    selected_type: str,
    selected_module: str,
) -> tuple[str, str]:
    valid_type_values = {item["value"] for item in type_options}
    if selected_type not in valid_type_values:
        raise DashboardQueryError(
            f"selectedType is invalid for the current date range: {selected_type}"
        )

    if selected_type == ALL_DIMENSION_VALUE:
        if selected_module != ALL_DIMENSION_VALUE:
            raise DashboardQueryError("selectedModule must be 'all' when selectedType='all'.")
        return selected_type, ALL_DIMENSION_VALUE

    type_option = next(item for item in type_options if item["value"] == selected_type)
    valid_module_values = {item["value"] for item in type_option["modules"]}
    if selected_module not in valid_module_values:
        raise DashboardQueryError(
            f"selectedModule is invalid for selectedType={selected_type}: {selected_module}"
        )

    return selected_type, selected_module


def query_grouped_base_metrics(
    engine: Engine,
    current_window: DateWindow,
    compare_window: DateWindow,
) -> pd.DataFrame:
    ads_type_sql = sql_normalized_dimension("a.type_name_std")
    ads_module_sql = sql_normalized_dimension("a.module_name_std")
    sql = f"""
        WITH periods AS (
            SELECT
                'current' AS period_key,
                :current_start_date AS start_date,
                :current_end_date AS end_date,
                :current_start_datetime AS start_datetime,
                :current_end_exclusive_datetime AS end_exclusive_datetime
            UNION ALL
            SELECT
                'compare' AS period_key,
                :compare_start_date AS start_date,
                :compare_end_date AS end_date,
                :compare_start_datetime AS start_datetime,
                :compare_end_exclusive_datetime AS end_exclusive_datetime
        ),
        ads_dim AS (
            SELECT
                ads_delivery_row_key AS matched_ads_delivery_row_key,
                {ads_type_sql} AS typeValue,
                {ads_module_sql} AS moduleValue
            FROM ads_delivery_clean_detail a
        ),
        module_catalog AS (
            SELECT DISTINCT moduleValue
            FROM ads_dim
            WHERE moduleValue IS NOT NULL
              AND moduleValue <> '{UNCATEGORIZED_DIMENSION_LABEL}'
        ),
        ad_attr AS (
            SELECT
                business_object_type,
                business_object_id,
                MIN(matched_ads_delivery_row_key) AS matched_ads_delivery_row_key
            FROM ad_attribution_detail
            WHERE attribution_status = 'ATTRIBUTED'
              AND matched_ads_delivery_row_key IS NOT NULL
              AND business_object_id IS NOT NULL
            GROUP BY business_object_type, business_object_id
        ),
        creative_attr AS (
            SELECT
                business_object_type,
                business_object_id,
                MIN(matched_ads_delivery_row_key) AS matched_ads_delivery_row_key
            FROM creative_attribution_detail
            WHERE attribution_status = 'ATTRIBUTED'
              AND matched_ads_delivery_row_key IS NOT NULL
              AND business_object_id IS NOT NULL
            GROUP BY business_object_type, business_object_id
        ),
        ads_metrics AS (
            SELECT
                p.period_key,
                d.typeValue,
                d.moduleValue,
                SUM(COALESCE(a.cost_amount_num, 0)) AS adCost,
                SUM(COALESCE(a.impression_count_num, 0)) AS impressions,
                SUM(COALESCE(a.click_count_num, 0)) AS clicks,
                SUM(COALESCE(a.new_fans_count_num, 0)) AS fans,
                SUM(COALESCE(a.private_message_entry_count_num, 0)) AS messageEntry,
                SUM(COALESCE(a.message_consult_count_num, 0)) AS messageOpen,
                SUM(COALESCE(a.message_lead_count_num, 0)) AS messageLead,
                SUM(COALESCE(a.group_buying_lead_count_num, 0)) AS groupBuyingLead,
                SUM(COALESCE(a.answered_call_count_num, 0)) AS phone400,
                SUM(COALESCE(a.total_order_count_num, 0)) AS orders,
                SUM(COALESCE(a.form_submit_count_num, 0)) AS formSubmit,
                0 AS newLead,
                0 AS validLead,
                0 AS invalidLead,
                0 AS duplicateLead,
                0 AS profileCreate,
                0 AS addV,
                0 AS firstVisit,
                0 AS repeatVisit,
                0 AS firstDeal,
                0 AS repeatDeal,
                0.0 AS newRevenue,
                0.0 AS firstRevenue,
                0.0 AS repeatRevenue
            FROM periods p
            JOIN ads_delivery_clean_detail a
              ON a.stat_day_std >= p.start_date
             AND a.stat_day_std <= p.end_date
            JOIN ads_dim d
              ON d.matched_ads_delivery_row_key = a.ads_delivery_row_key
            GROUP BY p.period_key, d.typeValue, d.moduleValue
        ),
        lead_classified_metrics AS (
            SELECT
                p.period_key,
                d.typeValue,
                d.moduleValue,
                0.0 AS adCost,
                0 AS impressions,
                0 AS clicks,
                0 AS fans,
                0 AS messageEntry,
                0 AS messageOpen,
                0 AS messageLead,
                0 AS groupBuyingLead,
                0 AS phone400,
                0 AS orders,
                0 AS formSubmit,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS newLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                0 AS profileCreate,
                0 AS addV,
                0 AS firstVisit,
                0 AS repeatVisit,
                0 AS firstDeal,
                0 AS repeatDeal,
                0.0 AS newRevenue,
                0.0 AS firstRevenue,
                0.0 AS repeatRevenue
            FROM periods p
            JOIN leads_clean_detail l
              ON l.lead_date_std >= p.start_date
             AND l.lead_date_std <= p.end_date
            LEFT JOIN ad_attr aa
              ON aa.business_object_type = 'LEAD'
             AND aa.business_object_id = l.lead_id_std
            LEFT JOIN creative_attr ca
              ON ca.business_object_type = 'LEAD'
             AND ca.business_object_id = l.lead_id_std
             AND aa.matched_ads_delivery_row_key IS NULL
            JOIN ads_dim d
              ON d.matched_ads_delivery_row_key = COALESCE(aa.matched_ads_delivery_row_key, ca.matched_ads_delivery_row_key)
            GROUP BY p.period_key, d.typeValue, d.moduleValue
        ),
        lead_all_only_metrics AS (
            SELECT
                p.period_key,
                '{HIDDEN_ALL_ONLY_TYPE_VALUE}' AS typeValue,
                '{HIDDEN_ALL_ONLY_MODULE_VALUE}' AS moduleValue,
                0.0 AS adCost,
                0 AS impressions,
                0 AS clicks,
                0 AS fans,
                0 AS messageEntry,
                0 AS messageOpen,
                0 AS messageLead,
                0 AS groupBuyingLead,
                0 AS phone400,
                0 AS orders,
                0 AS formSubmit,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS newLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                0 AS profileCreate,
                0 AS addV,
                0 AS firstVisit,
                0 AS repeatVisit,
                0 AS firstDeal,
                0 AS repeatDeal,
                0.0 AS newRevenue,
                0.0 AS firstRevenue,
                0.0 AS repeatRevenue
            FROM periods p
            JOIN leads_clean_detail l
              ON l.lead_date_std >= p.start_date
             AND l.lead_date_std <= p.end_date
            LEFT JOIN ad_attr aa
              ON aa.business_object_type = 'LEAD'
             AND aa.business_object_id = l.lead_id_std
            LEFT JOIN creative_attr ca
              ON ca.business_object_type = 'LEAD'
             AND ca.business_object_id = l.lead_id_std
             AND aa.matched_ads_delivery_row_key IS NULL
            WHERE COALESCE(aa.matched_ads_delivery_row_key, ca.matched_ads_delivery_row_key) IS NULL
            GROUP BY p.period_key
        ),
        profile_resolved AS (
            SELECT
                p.period_key,
                COALESCE(
                    d.typeValue,
                    CASE
                        WHEN p2.channel_name_std LIKE '{DOCTOR_CHANNEL_PREFIX}%' THEN '{DOCTOR_TYPE_LABEL}'
                        WHEN p2.channel_name_std LIKE '{LOCAL_PUSH_CHANNEL_PREFIX}%' THEN '{LOCAL_PUSH_TYPE_LABEL}'
                        ELSE NULL
                    END
                ) AS typeValue,
                COALESCE(
                    d.moduleValue,
                    CASE
                        WHEN p2.channel_name_std LIKE '{DOCTOR_CHANNEL_PREFIX}%' THEN COALESCE(
                            (
                                SELECT mc.moduleValue
                                FROM module_catalog mc
                                WHERE SUBSTRING(
                                    p2.channel_name_std,
                                    CHAR_LENGTH('{DOCTOR_CHANNEL_PREFIX}') + 1
                                ) LIKE CONCAT('%', mc.moduleValue, '%')
                                ORDER BY CHAR_LENGTH(mc.moduleValue) DESC, mc.moduleValue
                                LIMIT 1
                            ),
                            '{HIDDEN_TYPE_SUMMARY_MODULE_VALUE}'
                        )
                        WHEN p2.channel_name_std LIKE '{LOCAL_PUSH_CHANNEL_PREFIX}%' THEN COALESCE(
                            (
                                SELECT mc.moduleValue
                                FROM module_catalog mc
                                WHERE p2.channel_name_std LIKE CONCAT('%', mc.moduleValue, '%')
                                ORDER BY CHAR_LENGTH(mc.moduleValue) DESC, mc.moduleValue
                                LIMIT 1
                            ),
                            '{LOCAL_PUSH_DEFAULT_MODULE}'
                        )
                        ELSE NULL
                    END
                ) AS moduleValue,
                p2.profile_source_row_id,
                p2.has_wechat_flag
            FROM periods p
            JOIN profiles_clean_detail p2
              ON p2.profile_date_std >= p.start_date
             AND p2.profile_date_std <= p.end_date
            LEFT JOIN ad_attr aa
              ON aa.business_object_type = 'PROFILE'
             AND aa.business_object_id = p2.card_no_std
            LEFT JOIN creative_attr ca
              ON ca.business_object_type = 'PROFILE'
             AND ca.business_object_id = p2.card_no_std
             AND aa.matched_ads_delivery_row_key IS NULL
            LEFT JOIN ads_dim d
              ON d.matched_ads_delivery_row_key = COALESCE(aa.matched_ads_delivery_row_key, ca.matched_ads_delivery_row_key)
        ),
        profile_metrics AS (
            SELECT
                pr.period_key,
                pr.typeValue,
                pr.moduleValue,
                0.0 AS adCost,
                0 AS impressions,
                0 AS clicks,
                0 AS fans,
                0 AS messageEntry,
                0 AS messageOpen,
                0 AS messageLead,
                0 AS groupBuyingLead,
                0 AS phone400,
                0 AS orders,
                0 AS formSubmit,
                0 AS newLead,
                0 AS validLead,
                0 AS invalidLead,
                0 AS duplicateLead,
                COUNT(DISTINCT pr.profile_source_row_id) AS profileCreate,
                COUNT(DISTINCT CASE WHEN TRIM(COALESCE(pr.has_wechat_flag, '')) = '1' THEN pr.profile_source_row_id END) AS addV,
                0 AS firstVisit,
                0 AS repeatVisit,
                0 AS firstDeal,
                0 AS repeatDeal,
                0.0 AS newRevenue,
                0.0 AS firstRevenue,
                0.0 AS repeatRevenue
            FROM profile_resolved pr
            WHERE pr.typeValue IS NOT NULL
              AND pr.moduleValue IS NOT NULL
            GROUP BY pr.period_key, pr.typeValue, pr.moduleValue
        ),
        visit_resolved AS (
            SELECT
                p.period_key,
                COALESCE(
                    d.typeValue,
                    CASE
                        WHEN v.channel_name_std LIKE '{DOCTOR_CHANNEL_PREFIX}%' THEN '{DOCTOR_TYPE_LABEL}'
                        WHEN v.channel_name_std LIKE '{LOCAL_PUSH_CHANNEL_PREFIX}%' THEN '{LOCAL_PUSH_TYPE_LABEL}'
                        ELSE NULL
                    END
                ) AS typeValue,
                COALESCE(
                    d.moduleValue,
                    CASE
                        WHEN v.channel_name_std LIKE '{DOCTOR_CHANNEL_PREFIX}%' THEN COALESCE(
                            (
                                SELECT mc.moduleValue
                                FROM module_catalog mc
                                WHERE SUBSTRING(
                                    v.channel_name_std,
                                    CHAR_LENGTH('{DOCTOR_CHANNEL_PREFIX}') + 1
                                ) LIKE CONCAT('%', mc.moduleValue, '%')
                                ORDER BY CHAR_LENGTH(mc.moduleValue) DESC, mc.moduleValue
                                LIMIT 1
                            ),
                            '{HIDDEN_TYPE_SUMMARY_MODULE_VALUE}'
                        )
                        WHEN v.channel_name_std LIKE '{LOCAL_PUSH_CHANNEL_PREFIX}%' THEN COALESCE(
                            (
                                SELECT mc.moduleValue
                                FROM module_catalog mc
                                WHERE v.channel_name_std LIKE CONCAT('%', mc.moduleValue, '%')
                                ORDER BY CHAR_LENGTH(mc.moduleValue) DESC, mc.moduleValue
                                LIMIT 1
                            ),
                            '{LOCAL_PUSH_DEFAULT_MODULE}'
                        )
                        ELSE NULL
                    END
                ) AS moduleValue,
                v.visit_source_row_id,
                v.is_first_visit_arrived_flag,
                v.is_return_visit_arrived_flag,
                v.is_first_visit_revenue_flag,
                v.is_return_visit_revenue_flag,
                v.is_new_customer_revenue_flag,
                v.received_amount_num
            FROM periods p
            JOIN visits_clean_detail v
              ON v.visit_date_std >= p.start_datetime
             AND v.visit_date_std < p.end_exclusive_datetime
            LEFT JOIN ad_attr aa
              ON aa.business_object_type = 'VISIT'
             AND aa.business_object_id = v.visit_row_key
            LEFT JOIN creative_attr ca
              ON ca.business_object_type = 'VISIT'
             AND ca.business_object_id = v.visit_row_key
             AND aa.matched_ads_delivery_row_key IS NULL
            LEFT JOIN ads_dim d
              ON d.matched_ads_delivery_row_key = COALESCE(aa.matched_ads_delivery_row_key, ca.matched_ads_delivery_row_key)
        ),
        visit_metrics AS (
            SELECT
                vr.period_key,
                vr.typeValue,
                vr.moduleValue,
                0.0 AS adCost,
                0 AS impressions,
                0 AS clicks,
                0 AS fans,
                0 AS messageEntry,
                0 AS messageOpen,
                0 AS messageLead,
                0 AS groupBuyingLead,
                0 AS phone400,
                0 AS orders,
                0 AS formSubmit,
                0 AS newLead,
                0 AS validLead,
                0 AS invalidLead,
                0 AS duplicateLead,
                0 AS profileCreate,
                0 AS addV,
                COUNT(DISTINCT CASE WHEN vr.is_first_visit_arrived_flag = 1 THEN vr.visit_source_row_id END) AS firstVisit,
                COUNT(DISTINCT CASE WHEN vr.is_return_visit_arrived_flag = 1 THEN vr.visit_source_row_id END) AS repeatVisit,
                COUNT(DISTINCT CASE WHEN vr.is_first_visit_revenue_flag = 1 AND COALESCE(vr.received_amount_num, 0) > 0 THEN vr.visit_source_row_id END) AS firstDeal,
                COUNT(DISTINCT CASE WHEN vr.is_return_visit_revenue_flag = 1 AND COALESCE(vr.received_amount_num, 0) > 0 THEN vr.visit_source_row_id END) AS repeatDeal,
                SUM(CASE WHEN vr.is_new_customer_revenue_flag = 1 THEN COALESCE(vr.received_amount_num, 0) ELSE 0 END) AS newRevenue,
                SUM(CASE WHEN vr.is_first_visit_revenue_flag = 1 THEN COALESCE(vr.received_amount_num, 0) ELSE 0 END) AS firstRevenue,
                SUM(CASE WHEN vr.is_return_visit_revenue_flag = 1 THEN COALESCE(vr.received_amount_num, 0) ELSE 0 END) AS repeatRevenue
            FROM visit_resolved vr
            WHERE vr.typeValue IS NOT NULL
              AND vr.moduleValue IS NOT NULL
            GROUP BY vr.period_key, vr.typeValue, vr.moduleValue
        )
        SELECT
            period_key AS periodKey,
            typeValue,
            moduleValue,
            SUM(adCost) AS adCost,
            SUM(impressions) AS impressions,
            SUM(clicks) AS clicks,
            SUM(fans) AS fans,
            SUM(messageEntry) AS messageEntry,
            SUM(messageOpen) AS messageOpen,
            SUM(messageLead) AS messageLead,
            SUM(groupBuyingLead) AS groupBuyingLead,
            SUM(phone400) AS phone400,
            SUM(orders) AS orders,
            SUM(formSubmit) AS formSubmit,
            SUM(newLead) AS newLead,
            SUM(validLead) AS validLead,
            SUM(invalidLead) AS invalidLead,
            SUM(duplicateLead) AS duplicateLead,
            SUM(profileCreate) AS profileCreate,
            SUM(addV) AS addV,
            SUM(firstVisit) AS firstVisit,
            SUM(repeatVisit) AS repeatVisit,
            SUM(firstDeal) AS firstDeal,
            SUM(repeatDeal) AS repeatDeal,
            SUM(newRevenue) AS newRevenue,
            SUM(firstRevenue) AS firstRevenue,
            SUM(repeatRevenue) AS repeatRevenue
        FROM (
            SELECT * FROM ads_metrics
            UNION ALL
            SELECT * FROM lead_classified_metrics
            UNION ALL
            SELECT * FROM lead_all_only_metrics
            UNION ALL
            SELECT * FROM profile_metrics
            UNION ALL
            SELECT * FROM visit_metrics
        ) base_metrics
        GROUP BY period_key, typeValue, moduleValue
        ORDER BY FIELD(period_key, 'current', 'compare'), typeValue, moduleValue
    """

    grouped_df = fetch_dataframe(engine, sql, build_period_query_params(current_window, compare_window))
    if grouped_df.empty:
        return create_empty_group_frame(include_period=True)

    for metric_key in BASE_METRIC_KEYS:
        grouped_df[metric_key] = pd.to_numeric(grouped_df[metric_key], errors="coerce").fillna(0.0)
    grouped_df["typeValue"] = grouped_df["typeValue"].astype("string")
    grouped_df["moduleValue"] = grouped_df["moduleValue"].astype("string")
    grouped_df["periodKey"] = grouped_df["periodKey"].astype("string")
    return grouped_df


def build_aggregation_cache_key(
    engine: Engine,
    current_window: DateWindow,
    compare_window: DateWindow,
) -> str:
    return "|".join(
        [
            get_engine_cache_key(engine),
            current_window.start_str,
            current_window.end_str,
            compare_window.start_str,
            compare_window.end_str,
        ]
    )


def clone_aggregation_context(context: DashboardAggregationContext) -> DashboardAggregationContext:
    return DashboardAggregationContext(
        grouped_base_df=context.grouped_base_df.copy(deep=True),
        type_options=[
            {
                "value": item["value"],
                "label": item["label"],
                "modules": [dict(module) for module in item["modules"]],
            }
            for item in context.type_options
        ],
    )


def build_aggregation_context(
    engine: Engine,
    current_window: DateWindow,
    compare_window: DateWindow,
) -> DashboardAggregationContext:
    grouped_base_df = query_grouped_base_metrics(engine, current_window, compare_window)
    type_options = merge_type_options(
        get_or_build_meta_type_options(engine),
        build_type_options_from_grouped_rows(grouped_base_df),
    )
    return DashboardAggregationContext(
        grouped_base_df=grouped_base_df,
        type_options=type_options,
    )


def get_or_build_aggregation_context(
    engine: Engine,
    current_window: DateWindow,
    compare_window: DateWindow,
) -> DashboardAggregationContext:
    cache_key = build_aggregation_cache_key(engine, current_window, compare_window)
    now = monotonic()

    with _AGGREGATION_LOCK:
        cached = _AGGREGATION_CACHE.get(cache_key)
        if cached and (now - cached["timestamp"]) < AGGREGATION_CACHE_TTL_SECONDS:
            return clone_aggregation_context(cached["value"])

        wait_event = _AGGREGATION_IN_FLIGHT.get(cache_key)
        if wait_event is None:
            wait_event = Event()
            _AGGREGATION_IN_FLIGHT[cache_key] = wait_event
            should_build = True
        else:
            should_build = False

    if not should_build:
        wait_event.wait(timeout=AGGREGATION_CACHE_TTL_SECONDS)
        with _AGGREGATION_LOCK:
            cached = _AGGREGATION_CACHE.get(cache_key)
            if cached and (monotonic() - cached["timestamp"]) < AGGREGATION_CACHE_TTL_SECONDS:
                return clone_aggregation_context(cached["value"])

    try:
        context = build_aggregation_context(engine, current_window, compare_window)
        with _AGGREGATION_LOCK:
            _AGGREGATION_CACHE[cache_key] = {
                "timestamp": monotonic(),
                "value": clone_aggregation_context(context),
            }
        return context
    finally:
        with _AGGREGATION_LOCK:
            event = _AGGREGATION_IN_FLIGHT.pop(cache_key, None)
            if event:
                event.set()


def filter_grouped_base_df(
    grouped_base_df: pd.DataFrame,
    period_key: str,
    selected_type: str,
    selected_module: str,
) -> pd.DataFrame:
    if grouped_base_df.empty:
        return create_empty_group_frame()

    result = grouped_base_df[grouped_base_df["periodKey"] == period_key].copy()
    if selected_type != ALL_DIMENSION_VALUE:
        result = result[result["typeValue"] == selected_type].copy()
    if selected_module != ALL_DIMENSION_VALUE:
        result = result[result["moduleValue"] == selected_module].copy()
    return result


def sum_base_metrics(df: pd.DataFrame) -> dict[str, float]:
    if df.empty:
        return {metric_key: 0.0 for metric_key in BASE_METRIC_KEYS}

    return {metric_key: float(df[metric_key].sum()) for metric_key in BASE_METRIC_KEYS}


def safe_divide(numerator: float, denominator: float, multiplier: float = 1.0) -> float:
    if not denominator:
        return 0.0
    return (numerator / denominator) * multiplier


def derive_metric_values(base_metrics: dict[str, float]) -> dict[str, float]:
    metrics = {metric_key: float(base_metrics.get(metric_key, 0.0)) for metric_key in BASE_METRIC_KEYS}

    total_visit = metrics["firstVisit"] + metrics["repeatVisit"]
    total_deal = metrics["firstDeal"] + metrics["repeatDeal"]
    total_revenue = metrics["firstRevenue"] + metrics["repeatRevenue"]

    metrics["totalLead"] = (
        metrics["formSubmit"]
        + metrics["groupBuyingLead"]
        + metrics["messageLead"]
        + metrics["phone400"]
    )
    metrics["repeatContact"] = metrics["duplicateLead"]
    metrics["visitRate"] = safe_divide(metrics["firstVisit"], metrics["profileCreate"], 100.0)
    metrics["dealRate"] = safe_divide(total_deal, total_visit, 100.0)
    metrics["profileCost"] = safe_divide(metrics["adCost"], metrics["profileCreate"])
    metrics["costPerThousand"] = safe_divide(metrics["adCost"], metrics["impressions"], 1000.0)
    metrics["costPerClick"] = safe_divide(metrics["adCost"], metrics["clicks"])
    metrics["costPerFan"] = safe_divide(metrics["adCost"], metrics["fans"])
    metrics["costPerEntry"] = safe_divide(metrics["adCost"], metrics["messageEntry"])
    metrics["costPerOpen"] = safe_divide(metrics["adCost"], metrics["messageOpen"])
    metrics["costPerPhone"] = safe_divide(metrics["adCost"], metrics["phone400"])
    metrics["costPerLead"] = safe_divide(metrics["adCost"], metrics["totalLead"])
    metrics["costPerValidLead"] = safe_divide(metrics["adCost"], metrics["validLead"])
    metrics["costPerAddV"] = safe_divide(metrics["adCost"], metrics["addV"])
    metrics["costPerVisit"] = safe_divide(metrics["adCost"], total_visit)
    metrics["clickRate"] = safe_divide(metrics["clicks"], metrics["impressions"], 100.0)
    metrics["entryRate"] = safe_divide(metrics["messageEntry"], metrics["clicks"], 100.0)
    metrics["openRate"] = safe_divide(metrics["messageOpen"], metrics["messageEntry"], 100.0)
    metrics["leadRate"] = safe_divide(metrics["totalLead"], metrics["messageOpen"], 100.0)
    metrics["profileRate"] = safe_divide(metrics["profileCreate"], metrics["totalLead"], 100.0)
    metrics["addVRate"] = safe_divide(metrics["addV"], metrics["profileCreate"], 100.0)
    metrics["invalidRate"] = safe_divide(metrics["invalidLead"], metrics["totalLead"], 100.0)
    metrics["invalidRatio"] = metrics["invalidRate"]
    metrics["duplicateRate"] = safe_divide(metrics["duplicateLead"], metrics["totalLead"], 100.0)
    metrics["firstDealRate"] = safe_divide(metrics["firstDeal"], metrics["firstVisit"], 100.0)
    metrics["repeatDealRate"] = safe_divide(metrics["repeatDeal"], metrics["repeatVisit"], 100.0)
    metrics["newCustomerDealRate"] = safe_divide(total_deal, total_visit, 100.0)
    metrics["first客单"] = safe_divide(metrics["firstRevenue"], metrics["firstDeal"])
    metrics["firstUnitPrice"] = metrics["first客单"]
    metrics["repeatUnitPrice"] = safe_divide(metrics["repeatRevenue"], metrics["repeatDeal"])
    metrics["newCustomerUnitPrice"] = safe_divide(total_revenue, total_deal)
    metrics["roi"] = safe_divide(metrics["newRevenue"], metrics["adCost"])

    return metrics


def round_metric_value(metric_key: str, value: float) -> float | int:
    if metric_key in COUNT_METRIC_KEYS:
        return int(round(value))
    return round(float(value), 2)


def build_period_metrics(
    metric_values: dict[str, float],
    metric_keys: Iterable[str],
) -> dict[str, float | int]:
    return {
        metric_key: round_metric_value(metric_key, float(metric_values.get(metric_key, 0.0)))
        for metric_key in metric_keys
    }


def build_diff_metrics(
    current_metrics: dict[str, float],
    compare_metrics: dict[str, float],
) -> tuple[dict[str, float], dict[str, float]]:
    diff_metrics: dict[str, float] = {}
    diff_rate_metrics: dict[str, float] = {}

    for metric_key in SUPPORTED_METRIC_KEYS:
        current_value = float(current_metrics.get(metric_key, 0.0))
        compare_value = float(compare_metrics.get(metric_key, 0.0))
        diff_value = current_value - compare_value
        diff_metrics[metric_key] = diff_value
        diff_rate_metrics[metric_key] = safe_divide(diff_value, compare_value, 100.0)

    return diff_metrics, diff_rate_metrics


def build_metric_periods(
    current_metrics: dict[str, float],
    compare_metrics: dict[str, float],
    metric_keys: Iterable[str],
) -> list[dict[str, Any]]:
    diff_metrics, diff_rate_metrics = build_diff_metrics(current_metrics, compare_metrics)
    return [
        {"periodKey": "current", "metrics": build_period_metrics(current_metrics, metric_keys)},
        {"periodKey": "compare", "metrics": build_period_metrics(compare_metrics, metric_keys)},
        {"periodKey": "diff", "metrics": build_period_metrics(diff_metrics, metric_keys)},
        {"periodKey": "diffRate", "metrics": build_period_metrics(diff_rate_metrics, metric_keys)},
    ]


def build_summary_payload(
    current_group_df: pd.DataFrame,
    compare_group_df: pd.DataFrame,
    metric_keys: list[str],
) -> list[dict[str, Any]]:
    current_metrics = derive_metric_values(sum_base_metrics(current_group_df))
    compare_metrics = derive_metric_values(sum_base_metrics(compare_group_df))
    diff_metrics, diff_rate_metrics = build_diff_metrics(current_metrics, compare_metrics)

    return [
        {
            "metricKey": metric_key,
            "value": round_metric_value(metric_key, current_metrics.get(metric_key, 0.0)),
            "compareValue": round_metric_value(metric_key, compare_metrics.get(metric_key, 0.0)),
            "diffValue": round_metric_value(metric_key, diff_metrics.get(metric_key, 0.0)),
            "diffRate": round_metric_value(metric_key, diff_rate_metrics.get(metric_key, 0.0)),
        }
        for metric_key in metric_keys
    ]


def build_detail_payload(
    current_group_df: pd.DataFrame,
    compare_group_df: pd.DataFrame,
    metric_keys: list[str],
) -> list[dict[str, Any]]:
    if current_group_df.empty:
        return []

    current_sorted = current_group_df[
        ~current_group_df["typeValue"].apply(is_hidden_type_value)
    ].sort_values(
        by=["typeValue", "moduleValue"], kind="mergesort"
    ).reset_index(drop=True)
    compare_sorted = compare_group_df[
        ~compare_group_df["typeValue"].apply(is_hidden_type_value)
    ].sort_values(
        by=["typeValue", "moduleValue"], kind="mergesort"
    ).reset_index(drop=True)

    type_blocks: list[dict[str, Any]] = []
    type_values = current_sorted["typeValue"].drop_duplicates().tolist()
    for type_value in type_values:
        current_type_df = current_sorted[current_sorted["typeValue"] == type_value].copy()
        compare_type_df = compare_sorted[compare_sorted["typeValue"] == type_value].copy()
        module_values = (
            pd.concat(
                [
                    current_type_df["moduleValue"],
                    compare_type_df["moduleValue"],
                ],
                ignore_index=True,
            )
            .drop_duplicates()
            .tolist()
        )

        summary_periods = build_metric_periods(
            derive_metric_values(sum_base_metrics(current_type_df)),
            derive_metric_values(
                sum_base_metrics(compare_type_df[compare_type_df["moduleValue"].isin(module_values)])
            ),
            metric_keys,
        )

        rows_with_sort_keys: list[tuple[float, float, str, dict[str, Any]]] = []
        visible_module_values = [
            module_value
            for module_value in module_values
            if not is_hidden_module_value(module_value)
        ]
        for module_value in visible_module_values:
            current_module_df = current_type_df[current_type_df["moduleValue"] == module_value].copy()
            compare_module_df = compare_type_df[compare_type_df["moduleValue"] == module_value].copy()
            current_module_metrics = derive_metric_values(sum_base_metrics(current_module_df))
            compare_module_metrics = derive_metric_values(sum_base_metrics(compare_module_df))
            current_ad_cost = float(current_module_metrics.get("adCost", 0.0))
            compare_ad_cost = float(compare_module_metrics.get("adCost", 0.0))

            if current_ad_cost == 0.0 and compare_ad_cost == 0.0:
                continue

            rows_with_sort_keys.append(
                (
                    current_ad_cost,
                    compare_ad_cost,
                    str(module_value),
                    {
                        "moduleKey": module_value,
                        "moduleLabel": module_value,
                        "periods": build_metric_periods(
                            current_module_metrics,
                            compare_module_metrics,
                            metric_keys,
                        ),
                    },
                )
            )
        rows = [
            row_payload
            for _, _, _, row_payload in sorted(
                rows_with_sort_keys,
                key=lambda item: (-item[0], -item[1], item[2]),
            )
        ]

        type_blocks.append(
            {
                "typeKey": type_value,
                "typeLabel": type_value,
                "summaryPeriods": summary_periods,
                "rows": rows,
            }
        )

    return type_blocks


def get_dashboard_meta(
    engine: Engine,
    start_date: str,
    end_date: str,
) -> dict[str, Any]:
    current_window = DateWindow(
        start=parse_iso_date(start_date, "startDate"),
        end=parse_iso_date(end_date, "endDate"),
    )
    if current_window.start > current_window.end:
        raise DashboardQueryError("startDate cannot be after endDate.")

    db_check = ensure_meta_table_available(engine)
    type_options = get_or_build_meta_type_options(engine)
    return {
        "typeOptions": type_options,
        "apiMode": "live",
        "dbCheck": db_check,
    }


def get_dashboard_summary(
    engine: Engine,
    start_date: str,
    end_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    metrics: Optional[str] = None,
    compare_mode: Optional[str] = None,
    compare_month: Optional[str] = None,
    compare_start_date: Optional[str] = None,
    compare_end_date: Optional[str] = None,
) -> dict[str, Any]:
    current_window = DateWindow(
        start=parse_iso_date(start_date, "startDate"),
        end=parse_iso_date(end_date, "endDate"),
    )
    if current_window.start > current_window.end:
        raise DashboardQueryError("startDate cannot be after endDate.")

    compare_window = build_compare_window(
        current_window,
        compare_mode,
        compare_month,
        compare_start_date,
        compare_end_date,
    )
    metric_keys = parse_metrics(metrics)
    db_check = ensure_query_tables_available(engine)
    context = get_or_build_aggregation_context(engine, current_window, compare_window)
    selected_type, selected_module = validate_selected_dimension(
        context.type_options,
        selected_type,
        selected_module,
    )

    current_group_df = filter_grouped_base_df(
        context.grouped_base_df,
        "current",
        selected_type,
        selected_module,
    )
    compare_group_df = filter_grouped_base_df(
        context.grouped_base_df,
        "compare",
        selected_type,
        selected_module,
    )

    return {
        "selectedDate": {
            "startDate": current_window.start_str,
            "endDate": current_window.end_str,
        },
        "compareDate": {
            "startDate": compare_window.start_str,
            "endDate": compare_window.end_str,
        },
        "selectedType": selected_type,
        "selectedModule": selected_module,
        "summaryCards": build_summary_payload(current_group_df, compare_group_df, metric_keys),
        "apiMode": "live",
        "dbCheck": db_check,
    }


def get_dashboard_detail(
    engine: Engine,
    start_date: str,
    end_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    metrics: Optional[str] = None,
    compare_mode: Optional[str] = None,
    compare_month: Optional[str] = None,
    compare_start_date: Optional[str] = None,
    compare_end_date: Optional[str] = None,
) -> dict[str, Any]:
    current_window = DateWindow(
        start=parse_iso_date(start_date, "startDate"),
        end=parse_iso_date(end_date, "endDate"),
    )
    if current_window.start > current_window.end:
        raise DashboardQueryError("startDate cannot be after endDate.")

    compare_window = build_compare_window(
        current_window,
        compare_mode,
        compare_month,
        compare_start_date,
        compare_end_date,
    )
    metric_keys = parse_metrics(metrics)
    db_check = ensure_query_tables_available(engine)
    context = get_or_build_aggregation_context(engine, current_window, compare_window)
    selected_type, selected_module = validate_selected_dimension(
        context.type_options,
        selected_type,
        selected_module,
    )

    current_group_df = filter_grouped_base_df(
        context.grouped_base_df,
        "current",
        selected_type,
        selected_module,
    )
    compare_group_df = filter_grouped_base_df(
        context.grouped_base_df,
        "compare",
        selected_type,
        selected_module,
    )

    return {
        "selectedDate": {
            "startDate": current_window.start_str,
            "endDate": current_window.end_str,
        },
        "compareDate": {
            "startDate": compare_window.start_str,
            "endDate": compare_window.end_str,
        },
        "selectedType": selected_type,
        "selectedModule": selected_module,
        "typeBlocks": build_detail_payload(current_group_df, compare_group_df, metric_keys),
        "apiMode": "live",
        "dbCheck": db_check,
    }
