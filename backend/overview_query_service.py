from __future__ import annotations

from copy import deepcopy
from datetime import date, datetime, time, timedelta
import logging
from threading import Lock
from time import monotonic
from typing import Any

import pandas as pd
from sqlalchemy import bindparam, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError


ADS_TABLE = "ads_delivery_clean_detail"
LEADS_TABLE = "leads_clean_detail"
PROFILES_TABLE = "profiles_clean_detail"
VISITS_TABLE = "visits_clean_detail"
PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE = "page_overview_material_daily_fact"
PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE = "page_overview_material_id_daily_fact"
PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE = "page_overview_material_plan_daily_fact"
PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE = "page_overview_material_snapshot"
PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE = "page_material_manual_classification"

REQUIRED_OVERVIEW_TABLES = [
    PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE,
    PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
]

ALL_DIMENSION_VALUE = "all"
GROUP_CONCAT_SEPARATOR = "|||"
MISSING_MATERIAL_ID_PLACEHOLDER = "__missing_material_id__"
MISSING_PROJECT_ID_PLACEHOLDER = "__missing_project_id__"
STABLE_PLAN_IDENTIFIER_COLUMN = "stablePlanIdentifier"
OVERVIEW_MATERIALS_CACHE_TTL_SECONDS = 300.0
OVERVIEW_DETAIL_CACHE_TTL_SECONDS = 300.0
OVERVIEW_READ_MODEL_VERSION_CACHE_TTL_SECONDS = 5.0
DELIVERY_MONITORING_DEFAULT_DAYS = 7

OVERVIEW_MANUAL_METADATA_FIELD_COLUMN_MAP = {
    "manualType": "manualType",
    "copywriterName": "copywriterName",
    "editorName": "editorName",
}

STABLE_VARIATION_THRESHOLD = 0.15
DECLINE_RESULT_THRESHOLD = -0.20
GROWTH_MESSAGE_LEAD_DAILY_THRESHOLD = 5.0

OVERVIEW_FACT_METRIC_COLUMNS = [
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

OVERVIEW_PLAN_FACT_METRIC_COLUMNS = [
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

_OVERVIEW_MATERIALS_CACHE: dict[str, dict[str, Any]] = {}
_OVERVIEW_MATERIALS_CACHE_LOCK = Lock()
_OVERVIEW_DETAIL_CACHE: dict[str, dict[str, Any]] = {}
_OVERVIEW_DETAIL_CACHE_LOCK = Lock()
_OVERVIEW_READ_MODEL_VERSION_CACHE: dict[str, dict[str, Any]] = {}
_OVERVIEW_READ_MODEL_VERSION_CACHE_LOCK = Lock()
_OVERVIEW_PERF_LOGGER = logging.getLogger("overview.performance")
_OVERVIEW_PERF_LOGGER.setLevel(logging.INFO)

ONLINE_LABEL_HOVER_REASONS = {
    "探索": "上线素材仍处于探索阶段，样本量和历史验证都还不充分。",
    "起量": "上线素材近期结果提升明显，可继续观察放量后的承接情况。",
    "稳定": "上线素材当前核心指标波动可控，处于相对稳定的投放状态。",
    "衰退": "上线素材近期结果与原因指标同步走弱，需要控制投入并排查衰退原因。",
}

OFFLINE_LABEL_HOVER_REASONS = {
    "复投": "下线前最近 7 个活跃日整体表现仍优，具备重新投放价值。",
    "尝试": "下线前最近 7 个活跃日表现一般，可在小量预算下再次验证。",
    "停止": "下线前最近 7 个活跃日表现偏弱，不建议继续追加投入。",
}

LABEL_HOVER_REASONS = {
    **ONLINE_LABEL_HOVER_REASONS,
    **OFFLINE_LABEL_HOVER_REASONS,
}

EVALUATION_STAGE_COLD_START = "冷启动"
EVALUATION_STAGE_FRONTLINE = "前线"
EVALUATION_STAGE_SCALE = "放量"

SCORE_SOURCE_NONE = "none"
SCORE_SOURCE_FRONTLINE = "frontline"
SCORE_SOURCE_SCALE = "scale"

FRONTLINE_SCORE_RULES: dict[str, dict[str, Any]] = {
    "leadPerK": {
        "label": "每千元总线索",
        "type": "positive",
        "weight": 15,
        "thresholds": (1.10, 1.50, 1.90),
        "format": "decimal",
    },
    "validLeadPerK": {
        "label": "每千元有效线索",
        "type": "positive",
        "weight": 25,
        "thresholds": (0.38, 0.58, 0.88),
        "format": "decimal",
    },
    "profilePerK": {
        "label": "每千元建档",
        "type": "positive",
        "weight": 20,
        "thresholds": (0.70, 1.05, 1.50),
        "format": "decimal",
    },
    "leadRate": {
        "label": "留资率",
        "type": "positive",
        "weight": 20,
        "thresholds": (0.34, 0.41, 0.54),
        "format": "percent",
    },
    "invalidRate": {
        "label": "无效率",
        "type": "negative",
        "weight": 15,
        "thresholds": (0.28, 0.20, 0.11),
        "format": "percent",
    },
    "addVRate": {
        "label": "加V率",
        "type": "positive",
        "weight": 5,
        "thresholds": (0.50, 0.67, 0.78),
        "format": "percent",
    },
}

SCALE_SCORE_RULES: dict[str, dict[str, Any]] = {
    "visitRate": {
        "label": "上门率",
        "type": "positive",
        "weight": 30,
        "thresholds": (0.17, 0.25, 0.28),
        "format": "percent",
    },
    "roi": {
        "label": "ROI",
        "type": "positive",
        "weight": 30,
        "thresholds": (1.00, 1.60, 2.00),
        "format": "ratio",
    },
    "visitPerK": {
        "label": "每千元上门",
        "type": "positive",
        "weight": 20,
        "thresholds": (0.15, 0.20, 0.23),
        "format": "decimal",
    },
    "validRate": {
        "label": "有效率",
        "type": "positive",
        "weight": 10,
        "thresholds": (0.42, 0.50, 0.57),
        "format": "percent",
    },
    "addVRate": {
        "label": "加V率",
        "type": "positive",
        "weight": 5,
        "thresholds": (0.65, 0.70, 0.76),
        "format": "percent",
    },
    "newCustomerVisit": {
        "label": "上门量",
        "type": "positive",
        "weight": 5,
        "thresholds": (2.0, 4.0, 5.0),
        "format": "count",
    },
}


class OverviewQueryError(ValueError):
    pass


class OverviewDataUnavailableError(RuntimeError):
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


OVERVIEW_MESSAGE_READ_MODEL_NOT_READY = "页面数据尚未准备完成，请先构建页面成品表。"
OVERVIEW_MESSAGE_LOAD_FAILED = "当前数据加载失败，请稍后重试。"
OVERVIEW_MESSAGE_MATERIAL_DETAIL_UNAVAILABLE = "当前素材暂无可用详情数据，请确认筛选条件后重试。"


def parse_iso_date(value: str, field_name: str) -> date:
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except Exception as exc:
        raise OverviewQueryError(f"{field_name} must be in YYYY-MM-DD format.") from exc


def serialize_value(value: Any) -> Any:
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return value


def serialize_exception(exc: Exception) -> str:
    message = str(exc).strip()
    return message or exc.__class__.__name__


def normalize_filter_value(value: str | None) -> str:
    normalized = (value or "").strip()
    if not normalized:
        return ALL_DIMENSION_VALUE
    return normalized


def normalize_keyword(value: str | None) -> str:
    return (value or "").strip()


def normalize_canonical_material_name(value: str | None) -> str:
    normalized = (value or "").strip()
    if not normalized:
        raise OverviewQueryError("canonicalMaterialName is required.")
    return normalized


def parse_reference_date(value: str | None, end_date: date) -> date:
    if not value or not value.strip():
        return end_date
    return parse_iso_date(value.strip(), "judgmentDate")


def split_group_concat_values(value: str | None) -> list[str]:
    if not value:
        return []

    items = [
        item.strip()
        for item in value.split(GROUP_CONCAT_SEPARATOR)
        if item and item.strip()
    ]
    return list(dict.fromkeys(items))


def build_type_name_expression(alias: str = "a") -> str:
    return (
        f"COALESCE(NULLIF(TRIM({alias}.type_name_std), ''), NULLIF(TRIM({alias}.type_name), ''))"
    )


def build_module_name_expression(alias: str = "a") -> str:
    return (
        f"COALESCE(NULLIF(TRIM({alias}.module_name_std), ''), NULLIF(TRIM({alias}.module_name), ''))"
    )


def build_project_id_expression(alias: str = "a") -> str:
    return (
        f"COALESCE(NULLIF(TRIM({alias}.project_id_std), ''), NULLIF(TRIM({alias}.project_id), ''))"
    )


def build_project_name_expression(alias: str = "a") -> str:
    return (
        f"COALESCE(NULLIF(TRIM({alias}.project_name_std), ''), NULLIF(TRIM({alias}.project_name), ''))"
    )


def build_plan_id_expression(alias: str = "a") -> str:
    return (
        f"COALESCE("
        f"NULLIF(TRIM({alias}.ad_id_std), ''), "
        f"NULLIF(TRIM({alias}.ad_id), ''), "
        f"NULLIF(TRIM({alias}.project_id_std), ''), "
        f"NULLIF(TRIM({alias}.project_id), '')"
        f")"
    )


def build_plan_name_expression(alias: str = "a") -> str:
    return (
        f"COALESCE("
        f"NULLIF(TRIM({alias}.ad_name_std), ''), "
        f"NULLIF(TRIM({alias}.ad_name), ''), "
        f"NULLIF(TRIM({alias}.project_name_std), ''), "
        f"NULLIF(TRIM({alias}.project_name), '')"
        f")"
    )


def build_plan_status_expression(
    ads_columns: set[str],
    alias: str = "a",
) -> str:
    for column_name in [
        "ad_status_std",
        "ad_status",
        "delivery_status_std",
        "delivery_status",
        "campaign_status_std",
        "campaign_status",
        "plan_status_std",
        "plan_status",
        "status_std",
        "status",
        "ownership_status",
        "ownership_std",
        "ownership",
    ]:
        if column_name in ads_columns:
            return f"NULLIF(TRIM({alias}.{column_name}), '')"

    return "NULL"


def build_canonical_name_source_expression(alias: str = "a") -> str:
    return f"""
                COALESCE(
                    NULLIF(TRIM({alias}.creative_name_std), ''),
                    NULLIF(TRIM({alias}.creative_name), '')
                )
    """


def build_raw_material_name_expression(alias: str = "a") -> str:
    return f"""
                COALESCE(
                    NULLIF(TRIM({alias}.creative_name), ''),
                    NULLIF(TRIM({alias}.creative_name_std), ''),
                    NULLIF(TRIM({alias}.creative_id_std), ''),
                    NULLIF(TRIM({alias}.creative_id), '')
                )
    """


def build_material_id_fallback_expression(alias: str = "a") -> str:
    return f"""
                COALESCE(
                    NULLIF(TRIM({alias}.creative_id_std), ''),
                    NULLIF(TRIM({alias}.creative_id), '')
                )
    """


def build_canonical_cleanup_expression(expression: str) -> str:
    without_extension = f"REGEXP_REPLACE({expression}, '\\\\.(mp4|mov)$', '')"
    after_first_underscore = (
        f"CASE "
        f"WHEN INSTR({without_extension}, '_') > 0 "
        f"THEN SUBSTRING({without_extension}, INSTR({without_extension}, '_') + 1) "
        f"ELSE {without_extension} "
        f"END"
    )
    after_last_underscore = (
        f"CASE "
        f"WHEN INSTR({after_first_underscore}, '_') > 0 "
        f"THEN SUBSTRING_INDEX("
        f"{after_first_underscore}, "
        f"'_', "
        f"CHAR_LENGTH({after_first_underscore}) - CHAR_LENGTH(REPLACE({after_first_underscore}, '_', ''))"
        f") "
        f"ELSE {after_first_underscore} "
        f"END"
    )
    without_review_suffix = f"REGEXP_REPLACE({after_last_underscore}, '-过审$', '')"
    without_numeric_suffix = f"REGEXP_REPLACE({without_review_suffix}, '-[0-9]+$', '')"
    return f"TRIM({without_numeric_suffix})"


def build_canonical_material_name_expression(alias: str = "a") -> str:
    name_source = build_canonical_name_source_expression(alias)
    id_fallback = build_material_id_fallback_expression(alias)
    cleaned_name = build_canonical_cleanup_expression(name_source)
    return f"""
                COALESCE(
                    NULLIF({cleaned_name}, ''),
                    {name_source},
                    {id_fallback}
                )
    """


def build_material_id_expression(alias: str = "a") -> str:
    return f"""
                COALESCE(
                    NULLIF(TRIM({alias}.creative_id_std), ''),
                    NULLIF(TRIM({alias}.creative_id), '')
                )
    """


def build_ads_filter_clause(
    alias: str = "a",
    *,
    include_date: bool = True,
    include_keyword: bool = True,
    include_material_name_filter: bool = False,
    include_type_filter: bool = True,
    include_module_filter: bool = True,
) -> str:
    type_expression = build_type_name_expression(alias)
    module_expression = build_module_name_expression(alias)
    canonical_material_name = build_canonical_material_name_expression(alias)
    raw_material_name = build_raw_material_name_expression(alias)

    clauses: list[str] = []
    if include_date:
        clauses.append(f"{alias}.stat_day_std >= :start_date")
        clauses.append(f"{alias}.stat_day_std <= :end_date")

    if include_type_filter:
        clauses.append(f"{type_expression} = :selected_type")
    if include_module_filter:
        clauses.append(f"{module_expression} = :selected_module")

    if include_material_name_filter:
        clauses.append(f"{canonical_material_name} = :canonical_material_name")

    if include_keyword:
        clauses.append(
            f"""(
                    :keyword = ''
                    OR COALESCE({raw_material_name}, '') LIKE :keyword_like
                    OR COALESCE({canonical_material_name}, '') LIKE :keyword_like
                    OR COALESCE({alias}.creative_id_std, '') LIKE :keyword_like
                    OR COALESCE({alias}.creative_id, '') LIKE :keyword_like
                )"""
        )

    if not clauses:
        return "1 = 1"

    return " AND\n              ".join(clauses)


def build_overview_query_params(
    start_date: str,
    end_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    keyword: str | None = None,
    reference_date: str | None = None,
) -> tuple[date, date, date, dict[str, Any]]:
    start = parse_iso_date(start_date, "startDate")
    end = parse_iso_date(end_date, "endDate")
    if start > end:
        raise OverviewQueryError("startDate cannot be after endDate.")

    reference = parse_reference_date(reference_date, end)
    if reference < start or reference > end:
        raise OverviewQueryError("judgmentDate must be between startDate and endDate.")
    reference_prev_day = reference - timedelta(days=1)
    recent_start = reference - timedelta(days=3)
    recent_end = reference - timedelta(days=1)
    previous_start = reference - timedelta(days=6)
    previous_end = reference - timedelta(days=4)

    normalized_selected_type = normalize_filter_value(selected_type)
    normalized_selected_module = normalize_filter_value(selected_module)
    normalized_keyword = normalize_keyword(keyword)

    params = {
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "selected_type": normalized_selected_type,
        "selected_module": normalized_selected_module,
        "keyword": normalized_keyword,
        "keyword_like": f"%{normalized_keyword}%",
        "all_value": ALL_DIMENSION_VALUE,
        "reference_date": reference.isoformat(),
        "reference_prev_date": reference_prev_day.isoformat(),
        "recent_start_date": recent_start.isoformat(),
        "recent_end_date": recent_end.isoformat(),
        "previous_start_date": previous_start.isoformat(),
        "previous_end_date": previous_end.isoformat(),
        "start_datetime": datetime.combine(start, time.min).isoformat(sep=" "),
        "end_exclusive_datetime": datetime.combine(
            end + timedelta(days=1),
            time.min,
        ).isoformat(sep=" "),
        "trend_start_datetime": datetime.combine(
            previous_start,
            time.min,
        ).isoformat(sep=" "),
        "trend_end_exclusive_datetime": datetime.combine(
            recent_end + timedelta(days=1),
            time.min,
        ).isoformat(sep=" "),
    }

    return start, end, reference, params


def build_overview_material_detail_params(
    start_date: str,
    end_date: str,
    canonical_material_name: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    reference_date: str | None = None,
) -> dict[str, Any]:
    _, _, _, params = build_overview_query_params(
        start_date=start_date,
        end_date=end_date,
        selected_type=selected_type,
        selected_module=selected_module,
        keyword=None,
        reference_date=reference_date,
    )
    params["canonical_material_name"] = normalize_canonical_material_name(
        canonical_material_name
    )
    return params


def build_overview_material_plan_detail_params(
    start_date: str,
    end_date: str,
    canonical_material_name: str,
    delivery_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    reference_date: str | None = None,
) -> dict[str, Any]:
    params = build_overview_material_detail_params(
        start_date=start_date,
        end_date=end_date,
        canonical_material_name=canonical_material_name,
        selected_type=selected_type,
        selected_module=selected_module,
        reference_date=reference_date,
    )
    plan_detail_date = parse_iso_date(delivery_date, "date")
    params["plan_detail_date"] = plan_detail_date.isoformat()
    params["plan_previous_date"] = (plan_detail_date - timedelta(days=1)).isoformat()
    return params


def build_overview_material_detail_cache_key(
    params: dict[str, Any],
    read_model_version: str,
) -> str:
    return "||".join(
        [
            str(read_model_version),
            str(params["start_date"]),
            str(params["end_date"]),
            str(params["reference_date"]),
            str(params["selected_type"]),
            str(params["selected_module"]),
            str(params["canonical_material_name"]),
        ]
    )


def build_overview_materials_cache_key(
    params: dict[str, Any],
    read_model_version: str,
) -> str:
    return "||".join(
        [
            str(read_model_version),
            str(params["start_date"]),
            str(params["end_date"]),
            str(params["reference_date"]),
            str(params["selected_type"]),
            str(params["selected_module"]),
            str(params["keyword"]),
        ]
    )


def _build_overview_version_cache_scope(engine: Engine) -> str:
    return str(engine.url)


def _query_overview_read_model_version(engine: Engine) -> str:
    for table_name in [
        PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
        PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
        PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE,
        PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE,
    ]:
        rows = _execute_overview_sql_mappings(
            engine,
            f"SELECT MAX(etl_loaded_at) AS etlLoadedAt FROM {table_name}",
            {},
        )
        latest_loaded_at = rows[0].get("etlLoadedAt") if rows else None
        if latest_loaded_at is not None:
            return str(serialize_value(latest_loaded_at))

    return "empty"


def get_overview_read_model_version(engine: Engine) -> str:
    cache_scope = _build_overview_version_cache_scope(engine)
    now = monotonic()

    with _OVERVIEW_READ_MODEL_VERSION_CACHE_LOCK:
        cached = _OVERVIEW_READ_MODEL_VERSION_CACHE.get(cache_scope)
        if cached and (now - cached["timestamp"]) < OVERVIEW_READ_MODEL_VERSION_CACHE_TTL_SECONDS:
            return str(cached["version"])

    version = _query_overview_read_model_version(engine)

    with _OVERVIEW_READ_MODEL_VERSION_CACHE_LOCK:
        expired_scopes = [
            scope
            for scope, cached in _OVERVIEW_READ_MODEL_VERSION_CACHE.items()
            if (now - cached["timestamp"]) >= OVERVIEW_READ_MODEL_VERSION_CACHE_TTL_SECONDS
        ]
        for scope in expired_scopes:
            _OVERVIEW_READ_MODEL_VERSION_CACHE.pop(scope, None)

        _OVERVIEW_READ_MODEL_VERSION_CACHE[cache_scope] = {
            "timestamp": now,
            "version": version,
        }

    return version


def get_cached_overview_materials(cache_key: str) -> list[dict[str, Any]] | None:
    now = monotonic()

    with _OVERVIEW_MATERIALS_CACHE_LOCK:
        cached = _OVERVIEW_MATERIALS_CACHE.get(cache_key)
        if not cached:
            return None

        if (now - cached["timestamp"]) >= OVERVIEW_MATERIALS_CACHE_TTL_SECONDS:
            _OVERVIEW_MATERIALS_CACHE.pop(cache_key, None)
            return None

        return deepcopy(cached["data"])


def set_cached_overview_materials(
    cache_key: str,
    payload: list[dict[str, Any]],
) -> None:
    now = monotonic()

    with _OVERVIEW_MATERIALS_CACHE_LOCK:
        expired_keys = [
            key
            for key, cached in _OVERVIEW_MATERIALS_CACHE.items()
            if (now - cached["timestamp"]) >= OVERVIEW_MATERIALS_CACHE_TTL_SECONDS
        ]
        for key in expired_keys:
            _OVERVIEW_MATERIALS_CACHE.pop(key, None)

        _OVERVIEW_MATERIALS_CACHE[cache_key] = {
            "timestamp": now,
            "data": deepcopy(payload),
        }


def get_cached_overview_material_detail(
    cache_key: str,
) -> dict[str, Any] | None:
    now = monotonic()

    with _OVERVIEW_DETAIL_CACHE_LOCK:
        cached = _OVERVIEW_DETAIL_CACHE.get(cache_key)
        if not cached:
            return None

        if (now - cached["timestamp"]) >= OVERVIEW_DETAIL_CACHE_TTL_SECONDS:
            _OVERVIEW_DETAIL_CACHE.pop(cache_key, None)
            return None

        return deepcopy(cached["data"])


def set_cached_overview_material_detail(
    cache_key: str,
    payload: dict[str, Any],
) -> None:
    now = monotonic()

    with _OVERVIEW_DETAIL_CACHE_LOCK:
        expired_keys = [
            key
            for key, cached in _OVERVIEW_DETAIL_CACHE.items()
            if (now - cached["timestamp"]) >= OVERVIEW_DETAIL_CACHE_TTL_SECONDS
        ]
        for key in expired_keys:
            _OVERVIEW_DETAIL_CACHE.pop(key, None)

        _OVERVIEW_DETAIL_CACHE[cache_key] = {
            "timestamp": now,
            "data": deepcopy(payload),
        }


def to_float(value: Any) -> float:
    return float(value or 0)


def to_int(value: Any) -> int:
    return int(value or 0)


def normalize_optional_text(value: Any) -> str | None:
    if value is None or pd.isna(value):
        return None

    normalized = str(value).strip()
    return normalized or None


def count_distinct_nonblank_series(series: pd.Series) -> int:
    normalized = series.map(normalize_optional_text).dropna()
    if normalized.empty:
        return 0
    return int(normalized.nunique())


def lookup_value(row: dict[str, Any], key: str) -> Any:
    getter = getattr(row, "get", None)
    if callable(getter):
        return getter(key)
    return row[key]


def lookup_first_present_value(row: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        value = lookup_value(row, key)
        if value not in (None, ""):
            return value
    return None


def safe_ratio(numerator: float, denominator: float) -> float:
    if denominator <= 0:
        return 0.0
    return numerator / denominator


def clamp_score(value: float) -> float:
    return max(0.0, min(100.0, value))


def change_ratio(current: float, previous: float) -> float:
    if previous == 0:
        if current == 0:
            return 0.0
        return 1.0
    return (current - previous) / previous


def format_number(value: float) -> str:
    if abs(value - round(value)) < 1e-9:
        return f"{round(value):,}"
    return f"{value:,.2f}"


def format_metric_value(metric_key: str, value: float) -> str:
    if metric_key in {
        "threeSecondRate",
        "ctr",
        "conversionRate",
        "leadRate",
        "validRate",
        "invalidRate",
        "addVRate",
        "visitRate",
    }:
        return f"{value * 100:.1f}%"

    if metric_key in {"spend", "cpm", "newCustomerRevenue"}:
        return f"{round(value):,}"

    if metric_key == "roi":
        return f"{value:.2f}"

    return format_number(value)


def format_score_metric_value(value: float, value_format: str) -> str:
    if value_format == "percent":
        return f"{value * 100:.1f}%"
    if value_format == "ratio":
        return f"{value:.2f}"
    if value_format == "count":
        return format_number(value)
    return f"{value:.2f}"


def positive_piecewise_score(value: float, thresholds: tuple[float, float, float]) -> float:
    t60, t80, t100 = thresholds
    if value < t60:
        return clamp_score(60 * value / t60) if t60 > 0 else 0.0
    if value < t80:
        return clamp_score(60 + 20 * (value - t60) / (t80 - t60))
    if value < t100:
        return clamp_score(80 + 20 * (value - t80) / (t100 - t80))
    return 100.0


def negative_piecewise_score(value: float, thresholds: tuple[float, float, float]) -> float:
    t60, t80, t100 = thresholds
    if value > t60:
        overflow_window = max(t60 - t80, 1e-9)
        return clamp_score(60 - 60 * (value - t60) / overflow_window)
    if value > t80:
        return clamp_score(60 + 20 * (t60 - value) / (t60 - t80))
    if value > t100:
        return clamp_score(80 + 20 * (t80 - value) / (t80 - t100))
    return 100.0


def format_change_text(change: float, *, percentage: bool = True) -> str:
    if abs(change) < 1e-9:
        return "持平"

    direction = "增长" if change > 0 else "下滑"
    if percentage:
        return f"{direction} {abs(change) * 100:.0f}%"
    return direction


def build_status_reason(status: str, reference_date: str, reference_prev_date: str) -> str:
    if status == "上线":
        return (
            f"参考日期 {reference_date} 的前一天 {reference_prev_date} 仍有投放记录，"
            "因此当前判定为上线。"
        )

    return (
        f"参考日期 {reference_date} 的前一天 {reference_prev_date} 未查到投放记录，"
        "因此当前判定为下线。"
    )


def build_metric_signals(
    result_changes: list[tuple[str, str, float, float, float]],
    cause_changes: list[tuple[str, str, float, float, float]],
) -> tuple[list[str], list[str]]:
    result_lines = [
        f"最近3天{label}为 {format_metric_value(key, recent)}，较前3天{format_change_text(change)}。"
        for key, label, recent, _previous, change in result_changes
    ]
    cause_lines = [
        f"最近3天{label}为 {format_metric_value(key, recent)}，较前3天{format_change_text(change)}。"
        for key, label, recent, _previous, change in cause_changes
    ]

    if not result_lines:
        result_lines = ["最近3天主结果指标未出现明显变化。"]
    if not cause_lines:
        cause_lines = ["最近3天原因指标未出现明显走坏。"]

    return result_lines, cause_lines


def derive_metric_bundle(
    *,
    spend: float,
    impressions: float,
    clicks: float,
    fans: float,
    play_3s: float,
    play_5s: float,
    play_50_percent: float,
    completed_play: float,
    message_entry: float,
    message_open: float,
    message_lead: float,
    form_submit: float,
    group_buying_lead: float,
    phone_400: float,
    orders: float,
    new_lead: float,
    valid_lead: float,
    duplicate_lead: float,
    invalid_lead: float,
    profile_create: float,
    add_v: float,
    first_visit: float,
    repeat_visit: float,
    first_deal: float,
    repeat_deal: float,
    new_revenue: float,
    first_revenue: float,
    repeat_revenue: float,
) -> dict[str, float]:
    total_lead = form_submit + group_buying_lead + message_lead + phone_400
    total_visit = first_visit + repeat_visit
    total_deal = first_deal + repeat_deal
    total_revenue = first_revenue + repeat_revenue

    return {
        "spend": spend,
        "impressions": impressions,
        "clicks": clicks,
        "fans": fans,
        "cpm": safe_ratio(spend * 1000, impressions),
        "play3s": play_3s,
        "threeSecondRate": safe_ratio(play_3s, impressions),
        "play5s": play_5s,
        "fiveSecondRate": safe_ratio(play_5s, impressions),
        "play50Percent": play_50_percent,
        "play50Rate": safe_ratio(play_50_percent, impressions),
        "completedPlay": completed_play,
        "completePlayRate": safe_ratio(completed_play, impressions),
        "ctr": safe_ratio(clicks, impressions),
        "messageEntry": message_entry,
        "entryRate": safe_ratio(message_entry, clicks),
        "clickCost": safe_ratio(spend, clicks),
        "costPerFan": safe_ratio(spend, fans),
        "costPerEntry": safe_ratio(spend, message_entry),
        "openRate": safe_ratio(message_open, message_entry),
        "costPerOpen": safe_ratio(spend, message_open),
        "conversionRate": safe_ratio(message_lead, clicks),
        "messageOpen": message_open,
        "messageLead": message_lead,
        "formSubmit": form_submit,
        "groupBuyingLead": group_buying_lead,
        "phone400": phone_400,
        "costPerPhone": safe_ratio(spend, phone_400),
        "orders": orders,
        "totalLead": total_lead,
        "newLead": new_lead,
        "leadPerK": safe_ratio(total_lead * 1000, spend),
        "leadCost": safe_ratio(spend, total_lead),
        "validLead": valid_lead,
        "validLeadPerK": safe_ratio(valid_lead * 1000, spend),
        "validLeadCost": safe_ratio(spend, valid_lead),
        "validRate": safe_ratio(valid_lead, total_lead),
        "duplicateLead": duplicate_lead,
        "duplicateRate": safe_ratio(duplicate_lead, total_lead),
        "invalidLead": invalid_lead,
        "invalidRate": safe_ratio(invalid_lead, total_lead),
        "profileCreate": profile_create,
        "profileCost": safe_ratio(spend, profile_create),
        "profilePerK": safe_ratio(profile_create * 1000, spend),
        "profileRate": safe_ratio(profile_create, total_lead),
        "leadRate": safe_ratio(total_lead, message_open),
        "addV": add_v,
        "costPerAddV": safe_ratio(spend, add_v),
        "addVRate": safe_ratio(add_v, profile_create),
        "firstVisit": first_visit,
        "repeatVisit": repeat_visit,
        "totalVisit": total_visit,
        "newCustomerVisit": first_visit,
        "visitPerK": safe_ratio(first_visit * 1000, spend),
        "visitRate": safe_ratio(first_visit, profile_create),
        "costPerVisit": safe_ratio(spend, total_visit),
        "firstDeal": first_deal,
        "repeatDeal": repeat_deal,
        "totalDeal": total_deal,
        "newCustomerDeal": first_deal,
        "dealRate": safe_ratio(total_deal, total_visit),
        "firstDealRate": safe_ratio(first_deal, first_visit),
        "repeatDealRate": safe_ratio(repeat_deal, repeat_visit),
        "newCustomerDealRate": safe_ratio(total_deal, total_visit),
        "costPerDeal": safe_ratio(spend, total_deal),
        "firstRevenue": first_revenue,
        "repeatRevenue": repeat_revenue,
        "totalRevenue": total_revenue,
        "newRevenue": new_revenue,
        "newCustomerRevenue": new_revenue,
        "dealUnitPrice": safe_ratio(total_revenue, total_deal),
        "firstUnitPrice": safe_ratio(first_revenue, first_deal),
        "repeatUnitPrice": safe_ratio(repeat_revenue, repeat_deal),
        "newCustomerUnitPrice": safe_ratio(total_revenue, total_deal),
        "roi": safe_ratio(new_revenue, spend),
    }


def derive_material_metrics(row: dict[str, Any]) -> dict[str, float]:
    return derive_metric_bundle(
        spend=to_float(lookup_value(row, "spend")),
        impressions=to_float(lookup_value(row, "impressions")),
        clicks=to_float(lookup_value(row, "clicks")),
        fans=to_float(lookup_value(row, "fans")),
        play_3s=to_float(lookup_value(row, "play3s")),
        play_5s=to_float(lookup_value(row, "play5s")),
        play_50_percent=to_float(lookup_value(row, "play50Percent")),
        completed_play=to_float(lookup_value(row, "completedPlay")),
        message_entry=to_float(lookup_value(row, "messageEntry")),
        message_open=to_float(lookup_value(row, "messageOpen")),
        message_lead=to_float(lookup_value(row, "messageLead")),
        form_submit=to_float(lookup_value(row, "formSubmit")),
        group_buying_lead=to_float(lookup_value(row, "groupBuyingLead")),
        phone_400=to_float(lookup_value(row, "phone400")),
        orders=to_float(lookup_value(row, "orders")),
        new_lead=to_float(lookup_value(row, "newLead")),
        valid_lead=to_float(lookup_value(row, "validLead")),
        duplicate_lead=to_float(lookup_value(row, "duplicateLead")),
        invalid_lead=to_float(lookup_value(row, "invalidLead")),
        profile_create=to_float(lookup_value(row, "profileCreate")),
        add_v=to_float(lookup_value(row, "addV")),
        first_visit=to_float(
            lookup_first_present_value(row, "firstVisit", "newCustomerVisit")
        ),
        repeat_visit=to_float(lookup_value(row, "repeatVisit")),
        first_deal=to_float(
            lookup_first_present_value(row, "firstDeal", "newCustomerDeal")
        ),
        repeat_deal=to_float(lookup_value(row, "repeatDeal")),
        new_revenue=to_float(
            lookup_first_present_value(row, "newRevenue", "newCustomerRevenue")
        ),
        first_revenue=to_float(lookup_value(row, "firstRevenue")),
        repeat_revenue=to_float(lookup_value(row, "repeatRevenue")),
    )


def derive_prefixed_material_metrics(row: dict[str, Any], prefix: str) -> dict[str, float]:
    return derive_metric_bundle(
        spend=to_float(lookup_value(row, f"{prefix}Spend")),
        impressions=to_float(lookup_value(row, f"{prefix}Impressions")),
        clicks=to_float(lookup_value(row, f"{prefix}Clicks")),
        fans=to_float(lookup_value(row, f"{prefix}Fans")),
        play_3s=to_float(lookup_value(row, f"{prefix}Play3s")),
        play_5s=to_float(lookup_value(row, f"{prefix}Play5s")),
        play_50_percent=to_float(lookup_value(row, f"{prefix}Play50Percent")),
        completed_play=to_float(lookup_value(row, f"{prefix}CompletedPlay")),
        message_entry=to_float(lookup_value(row, f"{prefix}MessageEntry")),
        message_open=to_float(lookup_value(row, f"{prefix}MessageOpen")),
        message_lead=to_float(lookup_value(row, f"{prefix}MessageLead")),
        form_submit=to_float(lookup_value(row, f"{prefix}FormSubmit")),
        group_buying_lead=to_float(lookup_value(row, f"{prefix}GroupBuyingLead")),
        phone_400=to_float(lookup_value(row, f"{prefix}Phone400")),
        orders=to_float(lookup_value(row, f"{prefix}Orders")),
        new_lead=to_float(lookup_value(row, f"{prefix}NewLead")),
        valid_lead=to_float(lookup_value(row, f"{prefix}ValidLead")),
        duplicate_lead=to_float(lookup_value(row, f"{prefix}DuplicateLead")),
        invalid_lead=to_float(lookup_value(row, f"{prefix}InvalidLead")),
        profile_create=to_float(lookup_value(row, f"{prefix}ProfileCreate")),
        add_v=to_float(lookup_value(row, f"{prefix}AddV")),
        first_visit=to_float(
            lookup_first_present_value(
                row,
                f"{prefix}FirstVisit",
                f"{prefix}NewCustomerVisit",
            )
        ),
        repeat_visit=to_float(lookup_value(row, f"{prefix}RepeatVisit")),
        first_deal=to_float(
            lookup_first_present_value(
                row,
                f"{prefix}FirstDeal",
                f"{prefix}NewCustomerDeal",
            )
        ),
        repeat_deal=to_float(lookup_value(row, f"{prefix}RepeatDeal")),
        new_revenue=to_float(
            lookup_first_present_value(
                row,
                f"{prefix}NewRevenue",
                f"{prefix}NewCustomerRevenue",
            )
        ),
        first_revenue=to_float(lookup_value(row, f"{prefix}FirstRevenue")),
        repeat_revenue=to_float(lookup_value(row, f"{prefix}RepeatRevenue")),
    )


def derive_compare_metrics(row: dict[str, Any], prefix: str) -> dict[str, float]:
    return derive_prefixed_material_metrics(row, prefix)


def build_score_breakdown(
    metrics: dict[str, float],
    score_rules: dict[str, dict[str, Any]],
) -> tuple[float, list[dict[str, Any]]]:
    breakdown: list[dict[str, Any]] = []
    total_score = 0.0

    for metric_key, rule in score_rules.items():
        metric_value = float(metrics.get(metric_key, 0.0))
        thresholds = rule["thresholds"]
        if rule["type"] == "negative":
            raw_score = negative_piecewise_score(metric_value, thresholds)
        else:
            raw_score = positive_piecewise_score(metric_value, thresholds)

        weighted_score = raw_score * rule["weight"] / 100
        weighted_gap = (100 - raw_score) * rule["weight"] / 100
        total_score += weighted_score
        breakdown.append(
            {
                "metricKey": metric_key,
                "label": rule["label"],
                "value": round(metric_value, 6),
                "formattedValue": format_score_metric_value(metric_value, rule["format"]),
                "score": round(raw_score, 2),
                "weight": rule["weight"],
                "weightedScore": round(weighted_score, 2),
                "weightedGap": round(weighted_gap, 2),
                "direction": rule["type"],
                "threshold60": thresholds[0],
                "threshold80": thresholds[1],
                "threshold100": thresholds[2],
                "format": rule["format"],
            }
        )

    return round(total_score, 2), breakdown


def build_score_findings(
    breakdown: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    highlights = sorted(
        breakdown,
        key=lambda item: (
            float(item["weightedScore"]),
            float(item["score"]),
        ),
        reverse=True,
    )[:3]
    risks = [
        item
        for item in sorted(
            breakdown,
            key=lambda item: (
                float(item["weightedGap"]),
                -float(item["score"]),
            ),
            reverse=True,
        )
        if float(item["weightedGap"]) > 0
    ][:3]
    return highlights, risks


def build_score_summary(
    *,
    metrics: dict[str, float],
    evaluation_stage: str,
    final_score: float | None,
    active_score_source: str,
    score_rule_notes: list[str],
) -> str:
    spend_text = format_metric_value("spend", metrics["spend"])

    if evaluation_stage == EVALUATION_STAGE_COLD_START:
        return (
            f"历史累计消耗 {spend_text}，未达到 3000，仍处于冷启动观察阶段，"
            "暂不启用正式评分。"
        )

    if active_score_source == SCORE_SOURCE_FRONTLINE:
        return (
            f"历史累计消耗 {spend_text}，进入前线阶段，当前生效分取前线推进分 "
            f"{format_number(final_score or 0)}。"
        )

    note_suffix = f" {'；'.join(score_rule_notes)}" if score_rule_notes else ""
    return (
        f"历史累计消耗 {spend_text}，进入放量阶段，当前生效分取放量确认分 "
        f"{format_number(final_score or 0)}。{note_suffix}".strip()
    )


def build_scorecard(metrics: dict[str, float]) -> dict[str, Any]:
    frontline_score, frontline_breakdown = build_score_breakdown(
        metrics,
        FRONTLINE_SCORE_RULES,
    )
    scale_score_raw, scale_breakdown = build_score_breakdown(
        metrics,
        SCALE_SCORE_RULES,
    )

    scale_score = scale_score_raw
    score_rule_notes: list[str] = []
    if metrics["spend"] >= 15000 and metrics["newCustomerVisit"] <= 0:
        scale_score = min(scale_score, 39.0)
        score_rule_notes.append("花费达到放量阶段且上门量为 0，放量确认分封顶 39。")
    if metrics["spend"] >= 15000 and metrics["roi"] < 1:
        scale_score = min(scale_score, 59.0)
        score_rule_notes.append("花费达到放量阶段且 ROI < 1，放量确认分封顶 59。")

    if metrics["spend"] < 3000:
        evaluation_stage = EVALUATION_STAGE_COLD_START
        final_score = None
        active_score_source = SCORE_SOURCE_NONE
        active_breakdown: list[dict[str, Any]] = []
    elif metrics["spend"] < 15000:
        evaluation_stage = EVALUATION_STAGE_FRONTLINE
        final_score = frontline_score
        active_score_source = SCORE_SOURCE_FRONTLINE
        active_breakdown = frontline_breakdown
    else:
        evaluation_stage = EVALUATION_STAGE_SCALE
        final_score = round(scale_score, 2)
        active_score_source = SCORE_SOURCE_SCALE
        active_breakdown = scale_breakdown

    highlights, risks = build_score_findings(active_breakdown)

    return {
        "evaluationStage": evaluation_stage,
        "frontlineScore": frontline_score,
        "scaleScore": round(scale_score, 2),
        "finalScore": round(final_score, 2) if final_score is not None else None,
        "activeScoreSource": active_score_source,
        "frontlineEnabled": metrics["spend"] >= 3000,
        "scaleEnabled": metrics["spend"] >= 15000,
        "frontlineBreakdown": frontline_breakdown,
        "scaleBreakdown": scale_breakdown,
        "activeBreakdown": active_breakdown,
        "scoreHighlights": highlights,
        "scoreRisks": risks,
        "scoreRuleNotes": score_rule_notes,
        "scoreSummary": build_score_summary(
            metrics=metrics,
            evaluation_stage=evaluation_stage,
            final_score=final_score,
            active_score_source=active_score_source,
            score_rule_notes=score_rule_notes,
        ),
    }


def build_decision_action(status: str, tag: str) -> str:
    if status == "下线":
        return {
            "复投": "可重新投放验证",
            "尝试": "可小量再试",
            "停止": "暂停继续投入",
        }.get(tag, "继续观察")

    return {
        "探索": "继续小量测试积累样本",
        "起量": "继续放量观察承接",
        "稳定": "保持投放并控波动",
        "衰退": "缩量排查并准备替换",
    }.get(tag, "继续观察")


def build_offline_tag_payload(
    recent_active_metrics: dict[str, float],
    recent_active_scorecard: dict[str, Any],
    recent_active_day_count: int,
) -> tuple[str, str, list[str]]:
    if recent_active_day_count <= 0:
        return (
            "停止",
            "当前未提取到下线前活跃样本，暂按停止素材处理。",
            ["下线前最近 7 个活跃日未命中有效投放记录，当前缺少继续投入依据。"],
        )

    final_score = recent_active_scorecard["finalScore"]
    day_text = f"下线前最近 {recent_active_day_count} 个活跃日"

    if final_score is None:
        return (
            "尝试",
            f"{day_text}累计消耗仍处于冷启动阶段，暂按尝试素材管理。",
            [
                f"{day_text}累计消耗为 {format_metric_value('spend', recent_active_metrics['spend'])}，"
                "尚未达到正式评分门槛。",
                "由于样本仍偏少，先归入尝试素材，可小量再试。",
            ],
        )

    if final_score >= 75:
        return (
            "复投",
            f"{day_text}当前生效分为 {format_number(final_score)}，整体表现仍优，具备重新投放价值。",
            [
                f"{day_text}当前评估阶段为 {recent_active_scorecard['evaluationStage']}，"
                f"当前生效分为 {format_number(final_score)}。",
                "最近 7 个活跃日整体结果仍具备复投价值，建议优先进入复投观察池。",
            ],
        )

    if final_score >= 60:
        return (
            "尝试",
            f"{day_text}当前生效分为 {format_number(final_score)}，整体表现一般，可小量再试。",
            [
                f"{day_text}当前评估阶段为 {recent_active_scorecard['evaluationStage']}，"
                f"当前生效分为 {format_number(final_score)}。",
                "当前未达到复投优先级，但仍具备小量验证空间。",
            ],
        )

    return (
        "停止",
        f"{day_text}当前生效分为 {format_number(final_score)}，整体表现偏弱，不建议继续投入。",
        [
            f"{day_text}当前评估阶段为 {recent_active_scorecard['evaluationStage']}，"
            f"当前生效分为 {format_number(final_score)}。",
            "最近 7 个活跃日整体表现偏弱，继续追加预算的性价比较低。",
        ],
    )


def build_decision_conclusion(
    *,
    status: str,
    tag: str,
    scorecard: dict[str, Any],
    recent_active_scorecard: dict[str, Any],
) -> str:
    if status == "下线":
        if recent_active_scorecard["finalScore"] is None:
            return (
                "该素材已下线，下线前最近 7 个活跃日仍处于冷启动阶段，"
                "样本不足以形成正式优劣判断，建议只做小量再试。"
            )
        if tag == "复投":
            return (
                "该素材下线前最近 7 个活跃日仍保持有效结果产出，未出现明显失速，"
                "建议优先进入复投观察池。"
            )
        if tag == "尝试":
            return (
                "该素材下线前最近 7 个活跃日表现中性，仍有一定验证价值，"
                "可在更小预算下再次尝试。"
            )
        return (
            "该素材下线前最近 7 个活跃日表现已经偏弱，继续投入的收益预期有限，"
            "建议停止继续推进。"
        )

    if tag == "探索":
        return "该素材仍在探索早期，当前更适合继续积累样本，而不是过早下强结论。"
    if tag == "起量":
        return "该素材近期结果正在抬升，适合继续放量验证承接质量。"
    if tag == "衰退":
        return "该素材近期结果和原因指标同步走弱，需要尽快缩量并准备替换。"
    if scorecard["finalScore"] is None:
        return "该素材当前仍处于冷启动观察阶段，暂不启用正式评分。"
    return "该素材当前核心指标相对平稳，可保持投放并持续观察成本与转化。"


def get_window_day_count(params: dict[str, Any]) -> int:
    start = parse_iso_date(str(params["start_date"]), "startDate")
    end = parse_iso_date(str(params["end_date"]), "endDate")
    return max((end - start).days + 1, 1)


def build_historical_summary(
    metrics: dict[str, float],
    *,
    actual_online_days: int,
    historical_plan_count: int,
    historical_material_id_count: int,
) -> dict[str, Any]:
    if metrics["spend"] < 3000:
        rating = "中性"
        reason = "历史累计消耗仍偏少，建议先按样本不足处理。"
    elif metrics["validLead"] <= 0 and metrics["newCustomerVisit"] <= 0:
        rating = "长期偏弱"
        reason = "历史累计已有消耗，但有效线索和到院信号仍不足。"
    elif metrics["roi"] >= 1 or metrics["newCustomerVisit"] > 0:
        rating = "长期优质"
        reason = "历史累计已经形成到院或 ROI 支撑，具备继续验证价值。"
    else:
        rating = "中性"
        reason = "历史累计有一定结果产出，但后链路质量仍需观察。"

    return {
        "spend": round(metrics["spend"], 2),
        "impressions": round(metrics["impressions"], 2),
        "clicks": round(metrics["clicks"], 2),
        "fans": round(metrics["fans"], 2),
        "cpm": round(metrics["cpm"], 6),
        "ctr": round(metrics["ctr"], 6),
        "clickCost": round(metrics["clickCost"], 6),
        "costPerFan": round(metrics["costPerFan"], 6),
        "conversionRate": round(metrics["conversionRate"], 6),
        "play3s": round(metrics["play3s"], 2),
        "threeSecondRate": round(metrics["threeSecondRate"], 6),
        "play5s": round(metrics["play5s"], 2),
        "fiveSecondRate": round(metrics["fiveSecondRate"], 6),
        "play50Percent": round(metrics["play50Percent"], 2),
        "play50Rate": round(metrics["play50Rate"], 6),
        "completedPlay": round(metrics["completedPlay"], 2),
        "completePlayRate": round(metrics["completePlayRate"], 6),
        "messageEntry": round(metrics["messageEntry"], 2),
        "messageOpen": round(metrics["messageOpen"], 2),
        "messageLead": round(metrics["messageLead"], 2),
        "formSubmit": round(metrics["formSubmit"], 2),
        "groupBuyingLead": round(metrics["groupBuyingLead"], 2),
        "phone400": round(metrics["phone400"], 2),
        "orders": round(metrics["orders"], 2),
        "entryRate": round(metrics["entryRate"], 6),
        "openRate": round(metrics["openRate"], 6),
        "leadRate": round(metrics["leadRate"], 6),
        "costPerEntry": round(metrics["costPerEntry"], 6),
        "costPerOpen": round(metrics["costPerOpen"], 6),
        "costPerPhone": round(metrics["costPerPhone"], 6),
        "totalLead": round(metrics["totalLead"], 2),
        "newLead": round(metrics["newLead"], 2),
        "validLead": round(metrics["validLead"], 2),
        "duplicateLead": round(metrics["duplicateLead"], 2),
        "invalidLead": round(metrics["invalidLead"], 2),
        "validRate": round(metrics["validRate"], 6),
        "duplicateRate": round(metrics["duplicateRate"], 6),
        "invalidRate": round(metrics["invalidRate"], 6),
        "profileCreate": round(metrics["profileCreate"], 2),
        "profileRate": round(metrics["profileRate"], 6),
        "addV": round(metrics["addV"], 2),
        "addVRate": round(metrics["addVRate"], 6),
        "firstVisit": round(metrics["firstVisit"], 2),
        "repeatVisit": round(metrics["repeatVisit"], 2),
        "totalVisit": round(metrics["totalVisit"], 2),
        "newCustomerVisit": round(metrics["newCustomerVisit"], 2),
        "firstDeal": round(metrics["firstDeal"], 2),
        "repeatDeal": round(metrics["repeatDeal"], 2),
        "totalDeal": round(metrics["totalDeal"], 2),
        "newCustomerDeal": round(metrics["newCustomerDeal"], 2),
        "firstRevenue": round(metrics["firstRevenue"], 2),
        "repeatRevenue": round(metrics["repeatRevenue"], 2),
        "totalRevenue": round(metrics["totalRevenue"], 2),
        "newCustomerRevenue": round(metrics["newCustomerRevenue"], 2),
        "newRevenue": round(metrics["newRevenue"], 2),
        "visitRate": round(metrics["visitRate"], 6),
        "dealRate": round(metrics["dealRate"], 6),
        "firstDealRate": round(metrics["firstDealRate"], 6),
        "repeatDealRate": round(metrics["repeatDealRate"], 6),
        "newCustomerDealRate": round(metrics["newCustomerDealRate"], 6),
        "costPerLead": round(metrics["leadCost"], 6),
        "costPerValidLead": round(metrics["validLeadCost"], 6),
        "profileCost": round(metrics["profileCost"], 6),
        "costPerAddV": round(metrics["costPerAddV"], 6),
        "costPerVisit": round(metrics["costPerVisit"], 6),
        "costPerDeal": round(metrics["costPerDeal"], 6),
        "dealUnitPrice": round(metrics["dealUnitPrice"], 6),
        "firstUnitPrice": round(metrics["firstUnitPrice"], 6),
        "repeatUnitPrice": round(metrics["repeatUnitPrice"], 6),
        "newCustomerUnitPrice": round(metrics["newCustomerUnitPrice"], 6),
        "roi": round(metrics["roi"], 6),
        "actualOnlineDays": actual_online_days,
        "historicalPlanCount": historical_plan_count,
        "materialIdCount": historical_material_id_count,
        "overallRating": rating,
        "overallReason": reason,
    }


def build_historical_comparison_item(
    *,
    current_value: float,
    historical_average_value: float,
) -> dict[str, Any]:
    delta_rate = change_ratio(current_value, historical_average_value)
    if delta_rate >= 0.2:
        status = "higher"
    elif delta_rate <= -0.2:
        status = "lower"
    else:
        status = "normal"

    return {
        "currentValue": round(current_value, 6),
        "historicalAverageValue": round(historical_average_value, 6),
        "deltaRate": round(delta_rate, 6),
        "status": status,
    }


def build_historical_comparison(
    current_metrics: dict[str, float],
    historical_metrics: dict[str, float],
    *,
    actual_online_days: int,
    window_day_count: int,
) -> dict[str, Any]:
    historical_days = max(actual_online_days, 1)
    current_days = max(window_day_count, 1)
    daily_keys = {
        "messageLead",
        "validLead",
        "newCustomerVisit",
        "newCustomerDeal",
    }
    comparison: dict[str, Any] = {}
    for metric_key in [
        "ctr",
        "conversionRate",
        "messageLead",
        "validLead",
        "newCustomerVisit",
        "newCustomerDeal",
        "roi",
    ]:
        if metric_key in daily_keys:
            current_value = current_metrics[metric_key] / current_days
            historical_average_value = historical_metrics[metric_key] / historical_days
        else:
            current_value = current_metrics[metric_key]
            historical_average_value = historical_metrics[metric_key]

        comparison[metric_key] = build_historical_comparison_item(
            current_value=current_value,
            historical_average_value=historical_average_value,
        )

    lower_keys = [
        key for key, item in comparison.items() if item["status"] == "lower"
    ]
    higher_keys = [
        key for key, item in comparison.items() if item["status"] == "higher"
    ]
    if {"validLead", "newCustomerVisit", "newCustomerDeal", "roi"} & set(lower_keys):
        overall_conclusion = "当前后链路或有效结果低于历史常态，需要优先排查衰退风险。"
    elif {"ctr", "conversionRate"} & set(lower_keys):
        overall_conclusion = "当前前端指标低于历史常态，疑似素材吸引力走弱。"
    elif higher_keys:
        overall_conclusion = "当前表现高于或接近历史常态，可继续验证。"
    else:
        overall_conclusion = "当前表现接近历史常态，暂按正常波动观察。"

    comparison["overallConclusion"] = overall_conclusion
    return comparison


def build_front_diagnosis(metrics: dict[str, float]) -> tuple[str, str]:
    if metrics["spend"] < 300 and metrics["impressions"] < 1000:
        return "样本不足", "曝光和消耗样本偏少，先不下强结论。"
    weak_signals = sum(
        [
            metrics["ctr"] < 0.008,
            metrics["conversionRate"] < 0.015,
            metrics["threeSecondRate"] < 0.1,
        ]
    )
    if weak_signals >= 2:
        return "前端偏弱", "点击、转化或 3 秒播放偏弱，优先排查素材前端吸引力。"
    if metrics["ctr"] >= 0.015 and metrics["threeSecondRate"] >= 0.18:
        return "前端优秀", "点击和播放信号优于基础门槛，前端吸引具备优势。"
    return "前端成立", "前端点击和播放信号基本成立，可继续观察承接质量。"


def build_mid_diagnosis(metrics: dict[str, float]) -> tuple[str, str]:
    if metrics["totalLead"] < 3:
        return "样本不足", "线索样本偏少，暂不对承接质量下强结论。"
    if metrics["validLead"] <= 0 or metrics["invalidRate"] >= 0.4:
        return "线索质量风险高", "有效线索不足或无效率偏高，承接质量需要优先排查。"
    if metrics["validRate"] < 0.55:
        return "承接偏弱", "承接已有产出但有效占比偏低，建议控量观察。"
    return "承接成立", "有效线索占比基本可用，可继续看后链路表现。"


def build_back_diagnosis(metrics: dict[str, float]) -> tuple[str, str]:
    if metrics["profileCreate"] < 3 and metrics["newCustomerVisit"] <= 0:
        return "样本不足", "建档和到院样本不足，暂不下后链路结论。"
    if metrics["newCustomerVisit"] <= 0 and metrics["spend"] >= 3000:
        return "后链路偏弱", "已有消耗但未形成到院，后链路暂不成立。"
    if metrics["roi"] < 1 and metrics["spend"] >= 3000:
        return "后链路偏弱", "已有后链路样本但 ROI 偏弱，建议控制预算。"
    return "后链路成立", "已形成到院、成交或 ROI 支撑，后链路具备继续验证价值。"


def build_trend_diagnosis(
    recent_metrics: dict[str, float],
    previous_metrics: dict[str, float],
    *,
    tag: str,
) -> tuple[str, str]:
    front_delta = sum(
        [
            change_ratio(recent_metrics["ctr"], previous_metrics["ctr"]),
            change_ratio(
                recent_metrics["conversionRate"],
                previous_metrics["conversionRate"],
            ),
            change_ratio(
                recent_metrics["threeSecondRate"],
                previous_metrics["threeSecondRate"],
            ),
        ]
    ) / 3
    mid_delta = sum(
        [
            change_ratio(recent_metrics["messageLead"], previous_metrics["messageLead"]),
            change_ratio(recent_metrics["validLead"], previous_metrics["validLead"]),
        ]
    ) / 2
    back_delta = sum(
        [
            change_ratio(
                recent_metrics["newCustomerVisit"],
                previous_metrics["newCustomerVisit"],
            ),
            change_ratio(
                recent_metrics["newCustomerDeal"],
                previous_metrics["newCustomerDeal"],
            ),
            change_ratio(recent_metrics["roi"], previous_metrics["roi"]),
        ]
    ) / 3
    layer_deltas = {
        "前端": front_delta,
        "承接": mid_delta,
        "后链路": back_delta,
    }
    weakest_layer = min(layer_deltas, key=layer_deltas.get)
    strongest_layer = max(layer_deltas, key=layer_deltas.get)

    if layer_deltas[weakest_layer] <= -0.18:
        trend_label = f"{weakest_layer}变差"
    elif layer_deltas[strongest_layer] >= 0.18:
        trend_label = f"{strongest_layer}变好"
    else:
        trend_label = "整体平稳"

    if tag == "衰退" or layer_deltas[weakest_layer] <= -0.35:
        fatigue_label = "明显疲劳"
    elif layer_deltas[weakest_layer] <= -0.18:
        fatigue_label = "轻微疲劳"
    else:
        fatigue_label = "无明显疲劳"

    return trend_label, fatigue_label


def build_action_suggestion(material_status: str, tag: str, final_score: float | None) -> str:
    if tag == "起量":
        return "继续放量"
    if tag == "复投":
        return "进入复投池"
    if tag in {"衰退", "停止"}:
        return "停投"
    if final_score is not None and final_score < 60:
        return "停投"
    if material_status == "下线" and tag == "尝试":
        return "控量观察"
    return "控量观察"


def build_material_diagnosis_payload(
    *,
    metrics: dict[str, float],
    historical_summary: dict[str, Any],
    historical_comparison: dict[str, Any],
    recent_metrics: dict[str, float],
    previous_metrics: dict[str, float],
    tag: str,
    status: str,
    final_score: float | None,
) -> dict[str, Any]:
    front_label, front_text = build_front_diagnosis(metrics)
    mid_label, mid_text = build_mid_diagnosis(metrics)
    back_label, back_text = build_back_diagnosis(metrics)
    current_trend_label, fatigue_label = build_trend_diagnosis(
        recent_metrics,
        previous_metrics,
        tag=tag,
    )
    if "风险高" in mid_label:
        current_bottleneck = "留资承接"
    elif "偏弱" in back_label:
        current_bottleneck = "到院成交"
    elif "偏弱" in front_label:
        current_bottleneck = "前端吸引"
    elif "样本不足" in {front_label, mid_label, back_label}:
        current_bottleneck = "样本不足"
    else:
        current_bottleneck = "链路整体"

    action_suggestion = build_action_suggestion(status, tag, final_score)
    action_reason = (
        historical_comparison["overallConclusion"]
        if historical_comparison.get("overallConclusion")
        else historical_summary["overallReason"]
    )
    evidence_candidates = [
        historical_summary["overallReason"],
        historical_comparison["overallConclusion"],
        front_text if current_bottleneck == "前端吸引" else "",
        mid_text if current_bottleneck == "留资承接" else "",
        back_text if current_bottleneck == "到院成交" else "",
        f"当前趋势为{current_trend_label}，疲劳状态为{fatigue_label}。",
    ]
    evidence_list = [
        item for item in evidence_candidates if item
    ][:3]

    return {
        "currentBottleneck": current_bottleneck,
        "currentTrendLabel": current_trend_label,
        "fatigueLabel": fatigue_label,
        "frontDiagnosisLabel": front_label,
        "frontDiagnosisText": front_text,
        "midDiagnosisLabel": mid_label,
        "midDiagnosisText": mid_text,
        "backDiagnosisLabel": back_label,
        "backDiagnosisText": back_text,
        "actionSuggestion": action_suggestion,
        "actionReason": action_reason,
        "evidenceList": evidence_list,
    }


def derive_lifecycle(
    row: dict[str, Any],
    *,
    reference_date: str,
    reference_prev_date: str,
    window_day_count: int = 1,
) -> dict[str, Any]:
    metrics = derive_material_metrics(row)
    # Display metrics stay window-scoped; scores read lifetime score-scope metrics.
    score_metrics = derive_prefixed_material_metrics(row, "score")
    scorecard = build_scorecard(score_metrics)
    recent_metrics = derive_compare_metrics(row, "recent")
    previous_metrics = derive_compare_metrics(row, "previous")
    recent_active_metrics = derive_prefixed_material_metrics(row, "recentActive")
    recent_active_scorecard = build_scorecard(recent_active_metrics)

    actual_online_days = to_int(row["actualOnlineDays"])
    historical_plan_count = to_int(row["historicalPlanCount"])
    historical_material_id_count = to_int(
        lookup_first_present_value(row, "historicalMaterialIdCount", "materialIdCount")
    )
    recent_active_day_count = to_int(row["recentActiveDayCount"])
    status = "上线" if to_int(row["activeOnReferencePrevDay"]) > 0 else "下线"

    result_changes = [
        (
            "messageLead",
            "私信留资",
            recent_metrics["messageLead"],
            previous_metrics["messageLead"],
            change_ratio(recent_metrics["messageLead"], previous_metrics["messageLead"]),
        ),
        (
            "newCustomerDeal",
            "新客成交",
            recent_metrics["newCustomerDeal"],
            previous_metrics["newCustomerDeal"],
            change_ratio(recent_metrics["newCustomerDeal"], previous_metrics["newCustomerDeal"]),
        ),
        (
            "roi",
            "ROI",
            recent_metrics["roi"],
            previous_metrics["roi"],
            change_ratio(recent_metrics["roi"], previous_metrics["roi"]),
        ),
    ]
    cause_changes = [
        (
            "threeSecondRate",
            "3秒停留",
            recent_metrics["threeSecondRate"],
            previous_metrics["threeSecondRate"],
            change_ratio(recent_metrics["threeSecondRate"], previous_metrics["threeSecondRate"]),
        ),
        (
            "ctr",
            "点击率",
            recent_metrics["ctr"],
            previous_metrics["ctr"],
            change_ratio(recent_metrics["ctr"], previous_metrics["ctr"]),
        ),
        (
            "conversionRate",
            "转化率",
            recent_metrics["conversionRate"],
            previous_metrics["conversionRate"],
            change_ratio(recent_metrics["conversionRate"], previous_metrics["conversionRate"]),
        ),
        (
            "cpm",
            "千曝成本",
            recent_metrics["cpm"],
            previous_metrics["cpm"],
            change_ratio(recent_metrics["cpm"], previous_metrics["cpm"]),
        ),
        (
            "spend",
            "消耗",
            recent_metrics["spend"],
            previous_metrics["spend"],
            change_ratio(recent_metrics["spend"], previous_metrics["spend"]),
        ),
    ]

    is_explore = (
        status == "上线"
        and actual_online_days <= 7
        and historical_plan_count < 2
    )

    growth_conversion_ok = (
        change_ratio(recent_metrics["conversionRate"], previous_metrics["conversionRate"])
        >= -STABLE_VARIATION_THRESHOLD
    )
    growth_ctr_ok = (
        change_ratio(recent_metrics["ctr"], previous_metrics["ctr"])
        >= -STABLE_VARIATION_THRESHOLD
    )
    growth_three_second_ok = (
        change_ratio(recent_metrics["threeSecondRate"], previous_metrics["threeSecondRate"])
        >= -STABLE_VARIATION_THRESHOLD
    )
    is_growth = (
        not is_explore
        and recent_metrics["messageLead"] / 3 >= GROWTH_MESSAGE_LEAD_DAILY_THRESHOLD
        and recent_metrics["messageLead"] > previous_metrics["messageLead"]
        and growth_conversion_ok
        and growth_ctr_ok
        and growth_three_second_ok
    )

    stable_changes = [
        change_ratio(recent_metrics["spend"], previous_metrics["spend"]),
        change_ratio(recent_metrics["ctr"], previous_metrics["ctr"]),
        change_ratio(recent_metrics["conversionRate"], previous_metrics["conversionRate"]),
        change_ratio(recent_metrics["messageLead"], previous_metrics["messageLead"]),
    ]
    is_stable = (
        not is_explore
        and all(abs(value) <= STABLE_VARIATION_THRESHOLD for value in stable_changes)
    )

    decline_result_metrics = [
        item for item in result_changes if item[4] <= DECLINE_RESULT_THRESHOLD
    ]
    decline_cause_metrics = [
        item
        for item in cause_changes
        if (
            (item[0] == "cpm" and item[4] > 0)
            or (item[0] == "spend" and item[4] < 0)
            or (item[0] not in {"cpm", "spend"} and item[4] < 0)
        )
    ]
    is_decline = bool(decline_result_metrics) and bool(decline_cause_metrics)

    result_reason_details, cause_reason_details = build_metric_signals(
        decline_result_metrics or result_changes[:1],
        decline_cause_metrics or cause_changes[:1],
    )

    if status == "下线":
        tag, tag_reason_summary, tag_reason_details = build_offline_tag_payload(
            recent_active_metrics,
            recent_active_scorecard,
            recent_active_day_count,
        )
    elif is_explore:
        tag = "探索"
        tag_reason_details = [
            f"实际上线天数为 {actual_online_days} 天，不超过 7 天。",
            f"历史计划ID数为 {historical_plan_count} 个，小于 2 个。",
        ]
        tag_reason_summary = (
            f"当前仍处在探索阶段，素材已累计上线 {actual_online_days} 天，"
            f"历史计划ID数为 {historical_plan_count} 个。"
        )
    elif is_decline:
        tag = "衰退"
        tag_reason_details = result_reason_details + cause_reason_details
        tag_reason_summary = "最近3天结果指标下滑，且原因指标同步走坏，因此当前判定为衰退。"
    elif is_growth:
        tag = "起量"
        growth_delta = change_ratio(
            recent_metrics["messageLead"],
            previous_metrics["messageLead"],
        )
        tag_reason_details = [
            f"最近3日日均私信留资为 {recent_metrics['messageLead'] / 3:.1f}，达到起量门槛。",
            f"最近3天私信留资较前3天{format_change_text(growth_delta)}。",
            "转化率、点击率与3秒停留未明显走坏。",
        ]
        tag_reason_summary = "最近3日日均私信留资达到门槛，且较前3天增长，因此当前判定为起量。"
    elif is_stable:
        tag = "稳定"
        tag_reason_details = [
            "最近3天与前3天相比，消耗、点击率、转化率、私信留资的波动均在 ±15% 以内。"
        ]
        tag_reason_summary = "最近3天核心指标相较前3天波动在合理范围内，因此当前判定为稳定。"
    else:
        tag = "稳定"
        tag_reason_details = ["当前未命中探索、起量或衰退规则，暂按稳定素材观察。"]
        tag_reason_summary = "当前未命中其它标签规则，暂按稳定素材观察。"

    diagnosis_summary = build_decision_conclusion(
        status=status,
        tag=tag,
        scorecard=scorecard,
        recent_active_scorecard=recent_active_scorecard,
    )
    historical_summary = build_historical_summary(
        score_metrics,
        actual_online_days=actual_online_days,
        historical_plan_count=historical_plan_count,
        historical_material_id_count=historical_material_id_count,
    )
    historical_comparison = build_historical_comparison(
        metrics,
        score_metrics,
        actual_online_days=actual_online_days,
        window_day_count=window_day_count,
    )
    diagnosis_payload = build_material_diagnosis_payload(
        metrics=metrics,
        historical_summary=historical_summary,
        historical_comparison=historical_comparison,
        recent_metrics=recent_metrics,
        previous_metrics=previous_metrics,
        tag=tag,
        status=status,
        final_score=scorecard["finalScore"],
    )

    return {
        **metrics,
        "actualOnlineDays": actual_online_days,
        "historicalPlanCount": historical_plan_count,
        "historicalMaterialIdCount": historical_material_id_count,
        "historicalSummary": historical_summary,
        "historicalComparison": historical_comparison,
        "diagnosis": diagnosis_payload,
        "status": status,
        "statusReason": build_status_reason(status, reference_date, reference_prev_date),
        "tag": tag,
        "tagHoverReason": LABEL_HOVER_REASONS[tag],
        "tagReasonSummary": tag_reason_summary,
        "tagReasonDetails": tag_reason_details,
        "resultReasonDetails": result_reason_details,
        "causeReasonDetails": cause_reason_details,
        "diagnosisSummary": diagnosis_summary,
        "decisionAction": build_decision_action(status, tag),
        "decisionConclusion": diagnosis_summary,
        "evaluationStage": scorecard["evaluationStage"],
        "frontlineScore": scorecard["frontlineScore"],
        "scaleScore": scorecard["scaleScore"],
        "finalScore": scorecard["finalScore"],
        "scoreSummary": scorecard["scoreSummary"],
        "scoreRuleNotes": scorecard["scoreRuleNotes"],
        "scoreBreakdown": scorecard["activeBreakdown"],
        "frontlineScoreBreakdown": scorecard["frontlineBreakdown"],
        "scaleScoreBreakdown": scorecard["scaleBreakdown"],
        "scoreHighlights": scorecard["scoreHighlights"],
        "scoreRisks": scorecard["scoreRisks"],
        "offlineWindowEvaluationStage": recent_active_scorecard["evaluationStage"],
        "offlineWindowFinalScore": recent_active_scorecard["finalScore"],
        "offlineWindowScoreSummary": recent_active_scorecard["scoreSummary"],
        "offlineWindowScoreRuleNotes": recent_active_scorecard["scoreRuleNotes"],
        "offlineWindowScoreBreakdown": recent_active_scorecard["activeBreakdown"],
        "offlineWindowDays": recent_active_day_count,
        "comparison": {
            "recent3": recent_metrics,
            "previous3": previous_metrics,
        },
    }


def build_creative_attr_cte() -> str:
    return """
        creative_attr AS (
            SELECT
                NULL AS business_object_type,
                NULL AS business_object_id,
                NULL AS matched_ads_delivery_row_key
            WHERE 1 = 0
        )
    """


def build_recent_active_score_ctes(
    *,
    history_ads_cte: str,
    lead_map_cte: str,
    profile_map_cte: str,
    visit_map_cte: str,
) -> str:
    return f"""
        recent_active_days AS (
            SELECT
                ranked.material_name_key,
                ranked.statDay
            FROM (
                SELECT
                    active_days.material_name_key,
                    active_days.statDay,
                    ROW_NUMBER() OVER (
                        PARTITION BY active_days.material_name_key
                        ORDER BY active_days.statDay DESC
                    ) AS dayRank
                FROM (
                    SELECT DISTINCT material_name_key, statDay
                    FROM {history_ads_cte}
                ) active_days
            ) ranked
            WHERE ranked.dayRank <= 7
        ),
        recent_active_ads_metrics AS (
            SELECT
                rad.material_name_key,
                COUNT(DISTINCT rad.statDay) AS recentActiveDayCount,
                ROUND(SUM(mha.spend), 2) AS recentActiveSpend,
                CAST(SUM(mha.impressions) AS SIGNED) AS recentActiveImpressions,
                CAST(SUM(mha.clicks) AS SIGNED) AS recentActiveClicks,
                CAST(SUM(mha.play3s) AS SIGNED) AS recentActivePlay3s,
                CAST(SUM(mha.messageOpen) AS SIGNED) AS recentActiveMessageOpen,
                CAST(SUM(mha.messageLead) AS SIGNED) AS recentActiveMessageLead,
                CAST(SUM(mha.formSubmit) AS SIGNED) AS recentActiveFormSubmit,
                CAST(SUM(mha.groupBuyingLead) AS SIGNED) AS recentActiveGroupBuyingLead,
                CAST(SUM(mha.phone400) AS SIGNED) AS recentActivePhone400
            FROM recent_active_days rad
            JOIN {history_ads_cte} mha
              ON mha.material_name_key = rad.material_name_key
             AND mha.statDay = rad.statDay
            GROUP BY rad.material_name_key
        ),
        recent_active_lead_metrics AS (
            SELECT
                rad.material_name_key,
                COUNT(
                    DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END
                ) AS recentActiveValidLead,
                COUNT(
                    DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END
                ) AS recentActiveDuplicateLead,
                COUNT(
                    DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END
                ) AS recentActiveInvalidLead
            FROM recent_active_days rad
            JOIN {lead_map_cte} lmm
              ON lmm.material_name_key = rad.material_name_key
            JOIN {LEADS_TABLE} l
              ON lmm.businessObjectId = l.lead_id_std
             AND l.lead_date_std = rad.statDay
            GROUP BY rad.material_name_key
        ),
        recent_active_profile_metrics AS (
            SELECT
                rad.material_name_key,
                COUNT(DISTINCT p.profile_source_row_id) AS recentActiveProfileCreate,
                COUNT(
                    DISTINCT CASE
                        WHEN TRIM(COALESCE(p.has_wechat_flag, '')) = '1'
                            THEN p.profile_source_row_id
                        ELSE NULL
                    END
                ) AS recentActiveAddV
            FROM recent_active_days rad
            JOIN {profile_map_cte} pmm
              ON pmm.material_name_key = rad.material_name_key
            JOIN {PROFILES_TABLE} p
              ON pmm.businessObjectId = p.card_no_std
             AND p.profile_date_std = rad.statDay
            GROUP BY rad.material_name_key
        ),
        recent_active_visit_metrics AS (
            SELECT
                rad.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentActiveNewCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentActiveNewCustomerDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS recentActiveNewCustomerRevenue
            FROM recent_active_days rad
            JOIN {visit_map_cte} vmm
              ON vmm.material_name_key = rad.material_name_key
            JOIN {VISITS_TABLE} v
              ON vmm.businessObjectId = v.visit_row_key
             AND DATE(v.visit_date_std) = rad.statDay
            GROUP BY rad.material_name_key
        )
    """


def build_score_scope_metric_ctes(
    *,
    history_ads_cte: str,
    lead_map_cte: str,
    profile_map_cte: str,
    visit_map_cte: str,
) -> str:
    return f"""
        score_scope_ads_metrics AS (
            SELECT
                material_name_key,
                ROUND(SUM(spend), 2) AS scoreSpend,
                CAST(SUM(impressions) AS SIGNED) AS scoreImpressions,
                CAST(SUM(clicks) AS SIGNED) AS scoreClicks,
                CAST(SUM(fans) AS SIGNED) AS scoreFans,
                CAST(SUM(play3s) AS SIGNED) AS scorePlay3s,
                CAST(SUM(play5s) AS SIGNED) AS scorePlay5s,
                CAST(SUM(play50Percent) AS SIGNED) AS scorePlay50Percent,
                CAST(SUM(completedPlay) AS SIGNED) AS scoreCompletedPlay,
                CAST(SUM(messageEntry) AS SIGNED) AS scoreMessageEntry,
                CAST(SUM(messageOpen) AS SIGNED) AS scoreMessageOpen,
                CAST(SUM(messageLead) AS SIGNED) AS scoreMessageLead,
                CAST(SUM(formSubmit) AS SIGNED) AS scoreFormSubmit,
                CAST(SUM(groupBuyingLead) AS SIGNED) AS scoreGroupBuyingLead,
                CAST(SUM(phone400) AS SIGNED) AS scorePhone400,
                CAST(SUM(orders) AS SIGNED) AS scoreOrders
            FROM {history_ads_cte}
            GROUP BY material_name_key
        ),
        score_scope_lead_metrics AS (
            SELECT
                lmm.material_name_key,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS scoreNewLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS scoreValidLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS scoreDuplicateLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS scoreInvalidLead
            FROM {LEADS_TABLE} l
            JOIN {lead_map_cte} lmm
              ON lmm.businessObjectId = l.lead_id_std
            GROUP BY lmm.material_name_key
        ),
        score_scope_profile_metrics AS (
            SELECT
                pmm.material_name_key,
                COUNT(DISTINCT p.profile_source_row_id) AS scoreProfileCreate,
                COUNT(
                    DISTINCT CASE
                        WHEN TRIM(COALESCE(p.has_wechat_flag, '')) = '1' THEN p.profile_source_row_id
                        ELSE NULL
                    END
                ) AS scoreAddV
            FROM {PROFILES_TABLE} p
            JOIN {profile_map_cte} pmm
              ON pmm.businessObjectId = p.card_no_std
            GROUP BY pmm.material_name_key
        ),
        score_scope_visit_metrics AS (
            SELECT
                vmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS scoreFirstVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS scoreRepeatVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS scoreFirstDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS scoreRepeatDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS scoreNewRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_first_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS scoreFirstRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_return_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS scoreRepeatRevenue
            FROM {VISITS_TABLE} v
            JOIN {visit_map_cte} vmm
              ON vmm.businessObjectId = v.visit_row_key
            GROUP BY vmm.material_name_key
        )
    """


def build_score_scope_select_columns() -> str:
    return """
            COALESCE(ssam.scoreSpend, 0) AS scoreSpend,
            COALESCE(ssam.scoreImpressions, 0) AS scoreImpressions,
            COALESCE(ssam.scoreClicks, 0) AS scoreClicks,
            COALESCE(ssam.scoreFans, 0) AS scoreFans,
            COALESCE(ssam.scorePlay3s, 0) AS scorePlay3s,
            COALESCE(ssam.scorePlay5s, 0) AS scorePlay5s,
            COALESCE(ssam.scorePlay50Percent, 0) AS scorePlay50Percent,
            COALESCE(ssam.scoreCompletedPlay, 0) AS scoreCompletedPlay,
            COALESCE(ssam.scoreMessageEntry, 0) AS scoreMessageEntry,
            COALESCE(ssam.scoreMessageOpen, 0) AS scoreMessageOpen,
            COALESCE(ssam.scoreMessageLead, 0) AS scoreMessageLead,
            COALESCE(ssam.scoreFormSubmit, 0) AS scoreFormSubmit,
            COALESCE(ssam.scoreGroupBuyingLead, 0) AS scoreGroupBuyingLead,
            COALESCE(ssam.scorePhone400, 0) AS scorePhone400,
            COALESCE(ssam.scoreOrders, 0) AS scoreOrders,
            COALESCE(sslm.scoreNewLead, 0) AS scoreNewLead,
            COALESCE(sslm.scoreValidLead, 0) AS scoreValidLead,
            COALESCE(sslm.scoreDuplicateLead, 0) AS scoreDuplicateLead,
            COALESCE(sslm.scoreInvalidLead, 0) AS scoreInvalidLead,
            COALESCE(sspm.scoreProfileCreate, 0) AS scoreProfileCreate,
            COALESCE(sspm.scoreAddV, 0) AS scoreAddV,
            COALESCE(ssvm.scoreFirstVisit, 0) AS scoreFirstVisit,
            COALESCE(ssvm.scoreRepeatVisit, 0) AS scoreRepeatVisit,
            COALESCE(ssvm.scoreFirstDeal, 0) AS scoreFirstDeal,
            COALESCE(ssvm.scoreRepeatDeal, 0) AS scoreRepeatDeal,
            COALESCE(ssvm.scoreNewRevenue, 0) AS scoreNewRevenue,
            COALESCE(ssvm.scoreFirstRevenue, 0) AS scoreFirstRevenue,
            COALESCE(ssvm.scoreRepeatRevenue, 0) AS scoreRepeatRevenue,
    """.rstrip()


def build_score_scope_joins(anchor_alias: str) -> str:
    return f"""
        LEFT JOIN score_scope_ads_metrics ssam
          ON ssam.material_name_key = {anchor_alias}.material_name_key
        LEFT JOIN score_scope_lead_metrics sslm
          ON sslm.material_name_key = {anchor_alias}.material_name_key
        LEFT JOIN score_scope_profile_metrics sspm
          ON sspm.material_name_key = {anchor_alias}.material_name_key
        LEFT JOIN score_scope_visit_metrics ssvm
          ON ssvm.material_name_key = {anchor_alias}.material_name_key
    """.rstrip()


def build_filtered_ads_stats_query(params: dict[str, Any]) -> str:
    return f"""
        SELECT
            COUNT(*) AS filteredAdsRows,
            COUNT(DISTINCT {build_canonical_material_name_expression('a')}) AS materialGroupCount
        FROM {ADS_TABLE} a
        WHERE {build_ads_filter_clause(
            'a',
            include_keyword=bool(params["keyword"]),
            include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
            include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
        )}
    """


def build_overview_materials_summary_query(params: dict[str, Any]) -> str:
    canonical_material_name = build_canonical_material_name_expression("a")
    raw_material_name = build_raw_material_name_expression("a")
    material_id_expression = build_material_id_expression("a")
    type_expression = build_type_name_expression("a")
    module_expression = build_module_name_expression("a")
    project_id_expression = build_project_id_expression("a")

    return f"""
        WITH
        filtered_window_ads AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                {canonical_material_name} AS material_name_key,
                {raw_material_name} AS rawMaterialName,
                {material_id_expression} AS materialId,
                {type_expression} AS typeName,
                {module_expression} AS moduleName,
                {project_id_expression} AS projectId,
                COALESCE(a.cost_amount_num, a.cost_amount, 0) AS spend,
                COALESCE(a.impression_count_num, a.impression_count, 0) AS impressions,
                COALESCE(a.click_count_num, a.click_count, 0) AS clicks,
                COALESCE(a.new_fans_count_num, a.new_fans_count, 0) AS fans,
                COALESCE(a.play_3s_count_num, a.play_3s_count, 0) AS play3s,
                COALESCE(a.play_5s_count_num, a.play_5s_count, 0) AS play5s,
                COALESCE(a.play_50_percent_count_num, a.play_50_percent_count, 0) AS play50Percent,
                COALESCE(a.completed_play_count_num, a.completed_play_count, 0) AS completedPlay,
                COALESCE(a.private_message_entry_count_num, a.private_message_entry_count, 0) AS messageEntry,
                COALESCE(a.message_consult_count_num, a.message_consult_count, 0) AS messageOpen,
                COALESCE(a.message_lead_count_num, a.message_lead_count, 0) AS messageLead,
                COALESCE(a.form_submit_count_num, a.form_submit_count, 0) AS formSubmit,
                COALESCE(a.group_buying_lead_count_num, a.group_buying_lead_count, 0) AS groupBuyingLead,
                COALESCE(a.answered_call_count_num, a.answered_call_count, 0) AS phone400,
                COALESCE(a.total_order_count_num, a.total_order_count, 0) AS orders
            FROM {ADS_TABLE} a
            WHERE {build_ads_filter_clause(
                'a',
                include_keyword=bool(params["keyword"]),
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
        ),
        candidate_materials AS (
            SELECT DISTINCT material_name_key
            FROM filtered_window_ads
        ),
        material_history_ads AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                cm.material_name_key,
                {material_id_expression} AS materialId,
                {type_expression} AS typeName,
                {module_expression} AS moduleName,
                {project_id_expression} AS projectId,
                COALESCE(a.cost_amount_num, a.cost_amount, 0) AS spend,
                COALESCE(a.impression_count_num, a.impression_count, 0) AS impressions,
                COALESCE(a.click_count_num, a.click_count, 0) AS clicks,
                COALESCE(a.new_fans_count_num, a.new_fans_count, 0) AS fans,
                COALESCE(a.play_3s_count_num, a.play_3s_count, 0) AS play3s,
                COALESCE(a.play_5s_count_num, a.play_5s_count, 0) AS play5s,
                COALESCE(a.play_50_percent_count_num, a.play_50_percent_count, 0) AS play50Percent,
                COALESCE(a.completed_play_count_num, a.completed_play_count, 0) AS completedPlay,
                COALESCE(a.private_message_entry_count_num, a.private_message_entry_count, 0) AS messageEntry,
                COALESCE(a.message_consult_count_num, a.message_consult_count, 0) AS messageOpen,
                COALESCE(a.message_lead_count_num, a.message_lead_count, 0) AS messageLead,
                COALESCE(a.form_submit_count_num, a.form_submit_count, 0) AS formSubmit,
                COALESCE(a.group_buying_lead_count_num, a.group_buying_lead_count, 0) AS groupBuyingLead,
                COALESCE(a.answered_call_count_num, a.answered_call_count, 0) AS phone400,
                COALESCE(a.total_order_count_num, a.total_order_count, 0) AS orders
            FROM {ADS_TABLE} a
            JOIN candidate_materials cm
              ON cm.material_name_key = {canonical_material_name}
            WHERE {build_ads_filter_clause(
                'a',
                include_date=False,
                include_keyword=False,
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
        ),
        {build_creative_attr_cte()},
        material_row_map AS (
            SELECT DISTINCT
                ads_delivery_row_key,
                material_name_key,
                materialId
            FROM material_history_ads
        ),
        lead_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'LEAD'
        ),
        profile_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'PROFILE'
        ),
        visit_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'VISIT'
        ),
        ads_window_metrics AS (
            SELECT
                material_name_key,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
                ) AS materialIdCount,
                GROUP_CONCAT(DISTINCT typeName ORDER BY typeName SEPARATOR ' / ') AS typeName,
                GROUP_CONCAT(DISTINCT moduleName ORDER BY moduleName SEPARATOR ' / ') AS moduleName,
                ROUND(SUM(spend), 2) AS spend,
                CAST(SUM(impressions) AS SIGNED) AS impressions,
                CAST(SUM(clicks) AS SIGNED) AS clicks,
                CAST(SUM(fans) AS SIGNED) AS fans,
                CAST(SUM(play3s) AS SIGNED) AS play3s,
                CAST(SUM(play5s) AS SIGNED) AS play5s,
                CAST(SUM(play50Percent) AS SIGNED) AS play50Percent,
                CAST(SUM(completedPlay) AS SIGNED) AS completedPlay,
                CAST(SUM(messageEntry) AS SIGNED) AS messageEntry,
                CAST(SUM(messageOpen) AS SIGNED) AS messageOpen,
                CAST(SUM(messageLead) AS SIGNED) AS messageLead,
                CAST(SUM(formSubmit) AS SIGNED) AS formSubmit,
                CAST(SUM(groupBuyingLead) AS SIGNED) AS groupBuyingLead,
                CAST(SUM(phone400) AS SIGNED) AS phone400,
                CAST(SUM(orders) AS SIGNED) AS orders
            FROM filtered_window_ads
            GROUP BY material_name_key
        ),
        history_metrics AS (
            SELECT
                material_name_key,
                MIN(statDay) AS firstOnlineDate,
                MAX(statDay) AS lastOnlineDate,
                COUNT(DISTINCT statDay) AS actualOnlineDays,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(projectId), ''), '{MISSING_PROJECT_ID_PLACEHOLDER}')
                ) AS historicalPlanCount,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
                ) AS historicalMaterialIdCount,
                MAX(CASE WHEN statDay = :reference_prev_date THEN 1 ELSE 0 END) AS activeOnReferencePrevDay
            FROM material_history_ads
            GROUP BY material_name_key
        ),
        lead_window_metrics AS (
            SELECT
                lmm.material_name_key,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS newLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            WHERE l.lead_date_std >= :start_date
              AND l.lead_date_std <= :end_date
            GROUP BY lmm.material_name_key
        ),
        profile_window_metrics AS (
            SELECT
                pmm.material_name_key,
                COUNT(DISTINCT p.profile_source_row_id) AS profileCreate,
                COUNT(
                    DISTINCT CASE
                        WHEN TRIM(COALESCE(p.has_wechat_flag, '')) = '1' THEN p.profile_source_row_id
                        ELSE NULL
                    END
                ) AS addV
            FROM {PROFILES_TABLE} p
            JOIN profile_material_map pmm
              ON pmm.businessObjectId = p.card_no_std
            WHERE p.profile_date_std >= :start_date
              AND p.profile_date_std <= :end_date
            GROUP BY pmm.material_name_key
        ),
        {build_score_scope_metric_ctes(
            history_ads_cte='material_history_ads',
            lead_map_cte='lead_material_map',
            profile_map_cte='profile_material_map',
            visit_map_cte='visit_material_map',
        )},
        {build_recent_active_score_ctes(
            history_ads_cte='material_history_ads',
            lead_map_cte='lead_material_map',
            profile_map_cte='profile_material_map',
            visit_map_cte='visit_material_map',
        )},
        visit_window_metrics AS (
            SELECT
                vmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS newRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_first_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS firstRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_return_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS repeatRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :start_datetime
              AND v.visit_date_std < :end_exclusive_datetime
            GROUP BY vmm.material_name_key
        ),
        ads_compare_metrics AS (
            SELECT
                material_name_key,
                ROUND(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN spend ELSE 0 END), 2) AS recentSpend,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN impressions ELSE 0 END) AS SIGNED) AS recentImpressions,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN clicks ELSE 0 END) AS SIGNED) AS recentClicks,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN play3s ELSE 0 END) AS SIGNED) AS recentPlay3s,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN messageLead ELSE 0 END) AS SIGNED) AS recentMessageLead,
                ROUND(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN spend ELSE 0 END), 2) AS previousSpend,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN impressions ELSE 0 END) AS SIGNED) AS previousImpressions,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN clicks ELSE 0 END) AS SIGNED) AS previousClicks,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN play3s ELSE 0 END) AS SIGNED) AS previousPlay3s,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN messageLead ELSE 0 END) AS SIGNED) AS previousMessageLead
            FROM material_history_ads
            GROUP BY material_name_key
        ),
        lead_compare_metrics AS (
            SELECT
                lmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN l.lead_date_std >= :recent_start_date
                         AND l.lead_date_std <= :recent_end_date
                         AND l.is_valid_lead = 1
                            THEN l.lead_source_row_id
                        ELSE NULL
                    END
                ) AS recentValidLead,
                COUNT(
                    DISTINCT CASE
                        WHEN l.lead_date_std >= :previous_start_date
                         AND l.lead_date_std <= :previous_end_date
                         AND l.is_valid_lead = 1
                            THEN l.lead_source_row_id
                        ELSE NULL
                    END
                ) AS previousValidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            WHERE l.lead_date_std >= :previous_start_date
              AND l.lead_date_std <= :recent_end_date
            GROUP BY lmm.material_name_key
        ),
        visit_compare_metrics AS (
            SELECT
                vmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1
                         AND DATE(v.visit_date_std) >= :recent_start_date
                         AND DATE(v.visit_date_std) <= :recent_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentNewCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1
                         AND DATE(v.visit_date_std) >= :previous_start_date
                         AND DATE(v.visit_date_std) <= :previous_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS previousNewCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0
                         AND DATE(v.visit_date_std) >= :recent_start_date
                         AND DATE(v.visit_date_std) <= :recent_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentNewCustomerDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0
                         AND DATE(v.visit_date_std) >= :previous_start_date
                         AND DATE(v.visit_date_std) <= :previous_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS previousNewCustomerDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                             AND DATE(v.visit_date_std) >= :recent_start_date
                             AND DATE(v.visit_date_std) <= :recent_end_date
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS recentNewCustomerRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                             AND DATE(v.visit_date_std) >= :previous_start_date
                             AND DATE(v.visit_date_std) <= :previous_end_date
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS previousNewCustomerRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :trend_start_datetime
              AND v.visit_date_std < :trend_end_exclusive_datetime
            GROUP BY vmm.material_name_key
        )
        SELECT
            awm.material_name_key AS canonicalMaterialName,
            awm.material_name_key AS primaryMaterialName,
            awm.materialIdCount AS materialIdCount,
            awm.typeName AS typeName,
            awm.moduleName AS moduleName,
            hm.firstOnlineDate AS firstOnlineDate,
            hm.lastOnlineDate AS lastOnlineDate,
            hm.actualOnlineDays AS actualOnlineDays,
            hm.historicalPlanCount AS historicalPlanCount,
            hm.historicalMaterialIdCount AS historicalMaterialIdCount,
            hm.activeOnReferencePrevDay AS activeOnReferencePrevDay,
            awm.spend AS spend,
            awm.impressions AS impressions,
            awm.clicks AS clicks,
            awm.fans AS fans,
            awm.play3s AS play3s,
            awm.play5s AS play5s,
            awm.play50Percent AS play50Percent,
            awm.completedPlay AS completedPlay,
            awm.messageEntry AS messageEntry,
            awm.messageOpen AS messageOpen,
            awm.messageLead AS messageLead,
            awm.formSubmit AS formSubmit,
            awm.groupBuyingLead AS groupBuyingLead,
            awm.phone400 AS phone400,
            awm.orders AS orders,
            COALESCE(lwm.newLead, 0) AS newLead,
            COALESCE(lwm.validLead, 0) AS validLead,
            COALESCE(lwm.duplicateLead, 0) AS duplicateLead,
            COALESCE(lwm.invalidLead, 0) AS invalidLead,
            COALESCE(pwm.profileCreate, 0) AS profileCreate,
            COALESCE(pwm.addV, 0) AS addV,
            COALESCE(vwm.firstVisit, 0) AS firstVisit,
            COALESCE(vwm.repeatVisit, 0) AS repeatVisit,
            COALESCE(vwm.firstDeal, 0) AS firstDeal,
            COALESCE(vwm.repeatDeal, 0) AS repeatDeal,
            COALESCE(vwm.newRevenue, 0) AS newRevenue,
            COALESCE(vwm.firstRevenue, 0) AS firstRevenue,
            COALESCE(vwm.repeatRevenue, 0) AS repeatRevenue,
{build_score_scope_select_columns()}
            COALESCE(raam.recentActiveDayCount, 0) AS recentActiveDayCount,
            COALESCE(raam.recentActiveSpend, 0) AS recentActiveSpend,
            COALESCE(raam.recentActiveImpressions, 0) AS recentActiveImpressions,
            COALESCE(raam.recentActiveClicks, 0) AS recentActiveClicks,
            COALESCE(raam.recentActivePlay3s, 0) AS recentActivePlay3s,
            COALESCE(raam.recentActiveMessageOpen, 0) AS recentActiveMessageOpen,
            COALESCE(raam.recentActiveMessageLead, 0) AS recentActiveMessageLead,
            COALESCE(raam.recentActiveFormSubmit, 0) AS recentActiveFormSubmit,
            COALESCE(raam.recentActiveGroupBuyingLead, 0) AS recentActiveGroupBuyingLead,
            COALESCE(raam.recentActivePhone400, 0) AS recentActivePhone400,
            COALESCE(ralm.recentActiveValidLead, 0) AS recentActiveValidLead,
            COALESCE(ralm.recentActiveDuplicateLead, 0) AS recentActiveDuplicateLead,
            COALESCE(ralm.recentActiveInvalidLead, 0) AS recentActiveInvalidLead,
            COALESCE(rapm.recentActiveProfileCreate, 0) AS recentActiveProfileCreate,
            COALESCE(rapm.recentActiveAddV, 0) AS recentActiveAddV,
            COALESCE(ravm.recentActiveNewCustomerVisit, 0) AS recentActiveNewCustomerVisit,
            COALESCE(ravm.recentActiveNewCustomerDeal, 0) AS recentActiveNewCustomerDeal,
            COALESCE(ravm.recentActiveNewCustomerRevenue, 0) AS recentActiveNewCustomerRevenue,
            COALESCE(acm.recentSpend, 0) AS recentSpend,
            COALESCE(acm.recentImpressions, 0) AS recentImpressions,
            COALESCE(acm.recentClicks, 0) AS recentClicks,
            COALESCE(acm.recentPlay3s, 0) AS recentPlay3s,
            COALESCE(acm.recentMessageLead, 0) AS recentMessageLead,
            COALESCE(acm.previousSpend, 0) AS previousSpend,
            COALESCE(acm.previousImpressions, 0) AS previousImpressions,
            COALESCE(acm.previousClicks, 0) AS previousClicks,
            COALESCE(acm.previousPlay3s, 0) AS previousPlay3s,
            COALESCE(acm.previousMessageLead, 0) AS previousMessageLead,
            COALESCE(lcm.recentValidLead, 0) AS recentValidLead,
            COALESCE(lcm.previousValidLead, 0) AS previousValidLead,
            COALESCE(vcm.recentNewCustomerVisit, 0) AS recentNewCustomerVisit,
            COALESCE(vcm.previousNewCustomerVisit, 0) AS previousNewCustomerVisit,
            COALESCE(vcm.recentNewCustomerDeal, 0) AS recentNewCustomerDeal,
            COALESCE(vcm.previousNewCustomerDeal, 0) AS previousNewCustomerDeal,
            COALESCE(vcm.recentNewCustomerRevenue, 0) AS recentNewCustomerRevenue,
            COALESCE(vcm.previousNewCustomerRevenue, 0) AS previousNewCustomerRevenue
        FROM ads_window_metrics awm
        LEFT JOIN history_metrics hm
          ON hm.material_name_key = awm.material_name_key
        LEFT JOIN lead_window_metrics lwm
          ON lwm.material_name_key = awm.material_name_key
        LEFT JOIN profile_window_metrics pwm
          ON pwm.material_name_key = awm.material_name_key
        LEFT JOIN visit_window_metrics vwm
          ON vwm.material_name_key = awm.material_name_key
{build_score_scope_joins('awm')}
        LEFT JOIN recent_active_ads_metrics raam
          ON raam.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_lead_metrics ralm
          ON ralm.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_profile_metrics rapm
          ON rapm.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_visit_metrics ravm
          ON ravm.material_name_key = awm.material_name_key
        LEFT JOIN ads_compare_metrics acm
          ON acm.material_name_key = awm.material_name_key
        LEFT JOIN lead_compare_metrics lcm
          ON lcm.material_name_key = awm.material_name_key
        LEFT JOIN visit_compare_metrics vcm
          ON vcm.material_name_key = awm.material_name_key
        ORDER BY awm.spend DESC, awm.messageLead DESC, awm.material_name_key ASC
    """


def build_target_material_ctes(params: dict[str, Any]) -> str:
    canonical_material_name = build_canonical_material_name_expression("a")
    raw_material_name = build_raw_material_name_expression("a")
    material_id_expression = build_material_id_expression("a")
    type_expression = build_type_name_expression("a")
    module_expression = build_module_name_expression("a")
    project_id_expression = build_project_id_expression("a")

    return f"""
        target_window_ads AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                {canonical_material_name} AS material_name_key,
                {raw_material_name} AS rawMaterialName,
                {material_id_expression} AS materialId,
                {type_expression} AS typeName,
                {module_expression} AS moduleName,
                {project_id_expression} AS projectId,
                COALESCE(a.cost_amount_num, a.cost_amount, 0) AS spend,
                COALESCE(a.impression_count_num, a.impression_count, 0) AS impressions,
                COALESCE(a.click_count_num, a.click_count, 0) AS clicks,
                COALESCE(a.new_fans_count_num, a.new_fans_count, 0) AS fans,
                COALESCE(a.play_3s_count_num, a.play_3s_count, 0) AS play3s,
                COALESCE(a.play_5s_count_num, a.play_5s_count, 0) AS play5s,
                COALESCE(a.play_50_percent_count_num, a.play_50_percent_count, 0) AS play50Percent,
                COALESCE(a.completed_play_count_num, a.completed_play_count, 0) AS completedPlay,
                COALESCE(a.private_message_entry_count_num, a.private_message_entry_count, 0) AS messageEntry,
                COALESCE(a.message_consult_count_num, a.message_consult_count, 0) AS messageOpen,
                COALESCE(a.message_lead_count_num, a.message_lead_count, 0) AS messageLead,
                COALESCE(a.form_submit_count_num, a.form_submit_count, 0) AS formSubmit,
                COALESCE(a.group_buying_lead_count_num, a.group_buying_lead_count, 0) AS groupBuyingLead,
                COALESCE(a.answered_call_count_num, a.answered_call_count, 0) AS phone400,
                COALESCE(a.total_order_count_num, a.total_order_count, 0) AS orders
            FROM {ADS_TABLE} a
            WHERE {build_ads_filter_clause(
                'a',
                include_material_name_filter=True,
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
        ),
        target_material_history_ads AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                {canonical_material_name} AS material_name_key,
                {raw_material_name} AS rawMaterialName,
                {material_id_expression} AS materialId,
                {type_expression} AS typeName,
                {module_expression} AS moduleName,
                {project_id_expression} AS projectId,
                COALESCE(a.cost_amount_num, a.cost_amount, 0) AS spend,
                COALESCE(a.impression_count_num, a.impression_count, 0) AS impressions,
                COALESCE(a.click_count_num, a.click_count, 0) AS clicks,
                COALESCE(a.new_fans_count_num, a.new_fans_count, 0) AS fans,
                COALESCE(a.play_3s_count_num, a.play_3s_count, 0) AS play3s,
                COALESCE(a.play_5s_count_num, a.play_5s_count, 0) AS play5s,
                COALESCE(a.play_50_percent_count_num, a.play_50_percent_count, 0) AS play50Percent,
                COALESCE(a.completed_play_count_num, a.completed_play_count, 0) AS completedPlay,
                COALESCE(a.private_message_entry_count_num, a.private_message_entry_count, 0) AS messageEntry,
                COALESCE(a.message_consult_count_num, a.message_consult_count, 0) AS messageOpen,
                COALESCE(a.message_lead_count_num, a.message_lead_count, 0) AS messageLead,
                COALESCE(a.form_submit_count_num, a.form_submit_count, 0) AS formSubmit,
                COALESCE(a.group_buying_lead_count_num, a.group_buying_lead_count, 0) AS groupBuyingLead,
                COALESCE(a.answered_call_count_num, a.answered_call_count, 0) AS phone400,
                COALESCE(a.total_order_count_num, a.total_order_count, 0) AS orders
            FROM {ADS_TABLE} a
            WHERE {build_ads_filter_clause(
                'a',
                include_date=False,
                include_keyword=False,
                include_material_name_filter=True,
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
        ),
        {build_creative_attr_cte()}
    """


def build_overview_material_detail_summary_query(params: dict[str, Any]) -> str:
    return f"""
        WITH
        {build_target_material_ctes(params)},
        material_row_map AS (
            SELECT DISTINCT
                ads_delivery_row_key,
                material_name_key,
                materialId
            FROM target_material_history_ads
        ),
        lead_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'LEAD'
        ),
        profile_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'PROFILE'
        ),
        visit_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'VISIT'
        ),
        ads_window_metrics AS (
            SELECT
                material_name_key,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
                ) AS materialIdCount,
                GROUP_CONCAT(DISTINCT typeName ORDER BY typeName SEPARATOR ' / ') AS typeName,
                GROUP_CONCAT(DISTINCT moduleName ORDER BY moduleName SEPARATOR ' / ') AS moduleName,
                ROUND(SUM(spend), 2) AS spend,
                CAST(SUM(impressions) AS SIGNED) AS impressions,
                CAST(SUM(clicks) AS SIGNED) AS clicks,
                CAST(SUM(fans) AS SIGNED) AS fans,
                CAST(SUM(play3s) AS SIGNED) AS play3s,
                CAST(SUM(play5s) AS SIGNED) AS play5s,
                CAST(SUM(play50Percent) AS SIGNED) AS play50Percent,
                CAST(SUM(completedPlay) AS SIGNED) AS completedPlay,
                CAST(SUM(messageEntry) AS SIGNED) AS messageEntry,
                CAST(SUM(messageOpen) AS SIGNED) AS messageOpen,
                CAST(SUM(messageLead) AS SIGNED) AS messageLead,
                CAST(SUM(formSubmit) AS SIGNED) AS formSubmit,
                CAST(SUM(groupBuyingLead) AS SIGNED) AS groupBuyingLead,
                CAST(SUM(phone400) AS SIGNED) AS phone400,
                CAST(SUM(orders) AS SIGNED) AS orders
            FROM target_window_ads
            GROUP BY material_name_key
        ),
        history_metrics AS (
            SELECT
                material_name_key,
                MIN(statDay) AS firstOnlineDate,
                MAX(statDay) AS lastOnlineDate,
                COUNT(DISTINCT statDay) AS actualOnlineDays,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(projectId), ''), '{MISSING_PROJECT_ID_PLACEHOLDER}')
                ) AS historicalPlanCount,
                COUNT(
                    DISTINCT COALESCE(NULLIF(TRIM(materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
                ) AS historicalMaterialIdCount,
                MAX(CASE WHEN statDay = :reference_prev_date THEN 1 ELSE 0 END) AS activeOnReferencePrevDay
            FROM target_material_history_ads
            GROUP BY material_name_key
        ),
        lead_window_metrics AS (
            SELECT
                lmm.material_name_key,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS newLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            WHERE l.lead_date_std >= :start_date
              AND l.lead_date_std <= :end_date
            GROUP BY lmm.material_name_key
        ),
        profile_window_metrics AS (
            SELECT
                pmm.material_name_key,
                COUNT(DISTINCT p.profile_source_row_id) AS profileCreate,
                COUNT(
                    DISTINCT CASE
                        WHEN TRIM(COALESCE(p.has_wechat_flag, '')) = '1' THEN p.profile_source_row_id
                        ELSE NULL
                    END
                ) AS addV
            FROM {PROFILES_TABLE} p
            JOIN profile_material_map pmm
              ON pmm.businessObjectId = p.card_no_std
            WHERE p.profile_date_std >= :start_date
              AND p.profile_date_std <= :end_date
            GROUP BY pmm.material_name_key
        ),
        {build_score_scope_metric_ctes(
            history_ads_cte='target_material_history_ads',
            lead_map_cte='lead_material_map',
            profile_map_cte='profile_material_map',
            visit_map_cte='visit_material_map',
        )},
        {build_recent_active_score_ctes(
            history_ads_cte='target_material_history_ads',
            lead_map_cte='lead_material_map',
            profile_map_cte='profile_material_map',
            visit_map_cte='visit_material_map',
        )},
        visit_window_metrics AS (
            SELECT
                vmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS newRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_first_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS firstRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_return_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS repeatRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :start_datetime
              AND v.visit_date_std < :end_exclusive_datetime
            GROUP BY vmm.material_name_key
        ),
        ads_compare_metrics AS (
            SELECT
                material_name_key,
                ROUND(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN spend ELSE 0 END), 2) AS recentSpend,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN impressions ELSE 0 END) AS SIGNED) AS recentImpressions,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN clicks ELSE 0 END) AS SIGNED) AS recentClicks,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN play3s ELSE 0 END) AS SIGNED) AS recentPlay3s,
                CAST(SUM(CASE WHEN statDay >= :recent_start_date AND statDay <= :recent_end_date THEN messageLead ELSE 0 END) AS SIGNED) AS recentMessageLead,
                ROUND(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN spend ELSE 0 END), 2) AS previousSpend,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN impressions ELSE 0 END) AS SIGNED) AS previousImpressions,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN clicks ELSE 0 END) AS SIGNED) AS previousClicks,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN play3s ELSE 0 END) AS SIGNED) AS previousPlay3s,
                CAST(SUM(CASE WHEN statDay >= :previous_start_date AND statDay <= :previous_end_date THEN messageLead ELSE 0 END) AS SIGNED) AS previousMessageLead
            FROM target_material_history_ads
            GROUP BY material_name_key
        ),
        lead_compare_metrics AS (
            SELECT
                lmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN l.lead_date_std >= :recent_start_date
                         AND l.lead_date_std <= :recent_end_date
                         AND l.is_valid_lead = 1
                            THEN l.lead_source_row_id
                        ELSE NULL
                    END
                ) AS recentValidLead,
                COUNT(
                    DISTINCT CASE
                        WHEN l.lead_date_std >= :previous_start_date
                         AND l.lead_date_std <= :previous_end_date
                         AND l.is_valid_lead = 1
                            THEN l.lead_source_row_id
                        ELSE NULL
                    END
                ) AS previousValidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            WHERE l.lead_date_std >= :previous_start_date
              AND l.lead_date_std <= :recent_end_date
            GROUP BY lmm.material_name_key
        ),
        visit_compare_metrics AS (
            SELECT
                vmm.material_name_key,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1
                         AND DATE(v.visit_date_std) >= :recent_start_date
                         AND DATE(v.visit_date_std) <= :recent_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentNewCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1
                         AND DATE(v.visit_date_std) >= :previous_start_date
                         AND DATE(v.visit_date_std) <= :previous_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS previousNewCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0
                         AND DATE(v.visit_date_std) >= :recent_start_date
                         AND DATE(v.visit_date_std) <= :recent_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS recentNewCustomerDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0
                         AND DATE(v.visit_date_std) >= :previous_start_date
                         AND DATE(v.visit_date_std) <= :previous_end_date
                            THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS previousNewCustomerDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                             AND DATE(v.visit_date_std) >= :recent_start_date
                             AND DATE(v.visit_date_std) <= :recent_end_date
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS recentNewCustomerRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                             AND DATE(v.visit_date_std) >= :previous_start_date
                             AND DATE(v.visit_date_std) <= :previous_end_date
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS previousNewCustomerRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :trend_start_datetime
              AND v.visit_date_std < :trend_end_exclusive_datetime
            GROUP BY vmm.material_name_key
        )
        SELECT
            awm.material_name_key AS canonicalMaterialName,
            awm.material_name_key AS primaryMaterialName,
            awm.materialIdCount AS materialIdCount,
            awm.typeName AS typeName,
            awm.moduleName AS moduleName,
            hm.firstOnlineDate AS firstOnlineDate,
            hm.lastOnlineDate AS lastOnlineDate,
            hm.actualOnlineDays AS actualOnlineDays,
            hm.historicalPlanCount AS historicalPlanCount,
            hm.historicalMaterialIdCount AS historicalMaterialIdCount,
            hm.activeOnReferencePrevDay AS activeOnReferencePrevDay,
            awm.spend AS spend,
            awm.impressions AS impressions,
            awm.clicks AS clicks,
            awm.fans AS fans,
            awm.play3s AS play3s,
            awm.play5s AS play5s,
            awm.play50Percent AS play50Percent,
            awm.completedPlay AS completedPlay,
            awm.messageEntry AS messageEntry,
            awm.messageOpen AS messageOpen,
            awm.messageLead AS messageLead,
            awm.formSubmit AS formSubmit,
            awm.groupBuyingLead AS groupBuyingLead,
            awm.phone400 AS phone400,
            awm.orders AS orders,
            COALESCE(lwm.newLead, 0) AS newLead,
            COALESCE(lwm.validLead, 0) AS validLead,
            COALESCE(lwm.duplicateLead, 0) AS duplicateLead,
            COALESCE(lwm.invalidLead, 0) AS invalidLead,
            COALESCE(pwm.profileCreate, 0) AS profileCreate,
            COALESCE(pwm.addV, 0) AS addV,
            COALESCE(vwm.firstVisit, 0) AS firstVisit,
            COALESCE(vwm.repeatVisit, 0) AS repeatVisit,
            COALESCE(vwm.firstDeal, 0) AS firstDeal,
            COALESCE(vwm.repeatDeal, 0) AS repeatDeal,
            COALESCE(vwm.newRevenue, 0) AS newRevenue,
            COALESCE(vwm.firstRevenue, 0) AS firstRevenue,
            COALESCE(vwm.repeatRevenue, 0) AS repeatRevenue,
{build_score_scope_select_columns()}
            COALESCE(raam.recentActiveDayCount, 0) AS recentActiveDayCount,
            COALESCE(raam.recentActiveSpend, 0) AS recentActiveSpend,
            COALESCE(raam.recentActiveImpressions, 0) AS recentActiveImpressions,
            COALESCE(raam.recentActiveClicks, 0) AS recentActiveClicks,
            COALESCE(raam.recentActivePlay3s, 0) AS recentActivePlay3s,
            COALESCE(raam.recentActiveMessageOpen, 0) AS recentActiveMessageOpen,
            COALESCE(raam.recentActiveMessageLead, 0) AS recentActiveMessageLead,
            COALESCE(raam.recentActiveFormSubmit, 0) AS recentActiveFormSubmit,
            COALESCE(raam.recentActiveGroupBuyingLead, 0) AS recentActiveGroupBuyingLead,
            COALESCE(raam.recentActivePhone400, 0) AS recentActivePhone400,
            COALESCE(ralm.recentActiveValidLead, 0) AS recentActiveValidLead,
            COALESCE(ralm.recentActiveDuplicateLead, 0) AS recentActiveDuplicateLead,
            COALESCE(ralm.recentActiveInvalidLead, 0) AS recentActiveInvalidLead,
            COALESCE(rapm.recentActiveProfileCreate, 0) AS recentActiveProfileCreate,
            COALESCE(rapm.recentActiveAddV, 0) AS recentActiveAddV,
            COALESCE(ravm.recentActiveNewCustomerVisit, 0) AS recentActiveNewCustomerVisit,
            COALESCE(ravm.recentActiveNewCustomerDeal, 0) AS recentActiveNewCustomerDeal,
            COALESCE(ravm.recentActiveNewCustomerRevenue, 0) AS recentActiveNewCustomerRevenue,
            COALESCE(acm.recentSpend, 0) AS recentSpend,
            COALESCE(acm.recentImpressions, 0) AS recentImpressions,
            COALESCE(acm.recentClicks, 0) AS recentClicks,
            COALESCE(acm.recentPlay3s, 0) AS recentPlay3s,
            COALESCE(acm.recentMessageLead, 0) AS recentMessageLead,
            COALESCE(acm.previousSpend, 0) AS previousSpend,
            COALESCE(acm.previousImpressions, 0) AS previousImpressions,
            COALESCE(acm.previousClicks, 0) AS previousClicks,
            COALESCE(acm.previousPlay3s, 0) AS previousPlay3s,
            COALESCE(acm.previousMessageLead, 0) AS previousMessageLead,
            COALESCE(lcm.recentValidLead, 0) AS recentValidLead,
            COALESCE(lcm.previousValidLead, 0) AS previousValidLead,
            COALESCE(vcm.recentNewCustomerVisit, 0) AS recentNewCustomerVisit,
            COALESCE(vcm.previousNewCustomerVisit, 0) AS previousNewCustomerVisit,
            COALESCE(vcm.recentNewCustomerDeal, 0) AS recentNewCustomerDeal,
            COALESCE(vcm.previousNewCustomerDeal, 0) AS previousNewCustomerDeal,
            COALESCE(vcm.recentNewCustomerRevenue, 0) AS recentNewCustomerRevenue,
            COALESCE(vcm.previousNewCustomerRevenue, 0) AS previousNewCustomerRevenue
        FROM ads_window_metrics awm
        LEFT JOIN history_metrics hm
          ON hm.material_name_key = awm.material_name_key
        LEFT JOIN lead_window_metrics lwm
          ON lwm.material_name_key = awm.material_name_key
        LEFT JOIN profile_window_metrics pwm
          ON pwm.material_name_key = awm.material_name_key
        LEFT JOIN visit_window_metrics vwm
          ON vwm.material_name_key = awm.material_name_key
{build_score_scope_joins('awm')}
        LEFT JOIN recent_active_ads_metrics raam
          ON raam.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_lead_metrics ralm
          ON ralm.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_profile_metrics rapm
          ON rapm.material_name_key = awm.material_name_key
        LEFT JOIN recent_active_visit_metrics ravm
          ON ravm.material_name_key = awm.material_name_key
        LEFT JOIN ads_compare_metrics acm
          ON acm.material_name_key = awm.material_name_key
        LEFT JOIN lead_compare_metrics lcm
          ON lcm.material_name_key = awm.material_name_key
        LEFT JOIN visit_compare_metrics vcm
          ON vcm.material_name_key = awm.material_name_key
    """


def build_overview_material_delivery_monitoring_query(params: dict[str, Any]) -> str:
    return f"""
        WITH
        {build_target_material_ctes(params)},
        material_row_map AS (
            SELECT DISTINCT
                ads_delivery_row_key,
                material_name_key,
                materialId
            FROM target_material_history_ads
        ),
        lead_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'LEAD'
        ),
        profile_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'PROFILE'
        ),
        visit_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'VISIT'
        ),
        active_delivery AS (
            SELECT
                material_name_key,
                statDay
            FROM target_material_history_ads
            GROUP BY material_name_key, statDay
            HAVING SUM(COALESCE(spend, 0)) > 0
                OR SUM(COALESCE(impressions, 0)) > 0
                OR SUM(COALESCE(clicks, 0)) > 0
                OR SUM(COALESCE(messageEntry, 0)) > 0
                OR SUM(COALESCE(messageOpen, 0)) > 0
                OR SUM(COALESCE(messageLead, 0)) > 0
        ),
        delivery_bounds AS (
            SELECT
                material_name_key,
                MIN(statDay) AS firstDeliveryDate,
                MAX(statDay) AS latestDeliveryDate
            FROM target_material_history_ads
            GROUP BY material_name_key
        ),
        latest_active_delivery AS (
            SELECT
                material_name_key,
                MAX(statDay) AS latestDeliveryDate
            FROM active_delivery
            GROUP BY material_name_key
        ),
        active_delivery_with_breaks AS (
            SELECT
                material_name_key,
                statDay,
                CASE
                    WHEN LAG(statDay) OVER (
                        PARTITION BY material_name_key
                        ORDER BY statDay
                    ) = DATE_SUB(statDay, INTERVAL 1 DAY)
                        THEN 0
                    ELSE 1
                END AS roundStartFlag
            FROM active_delivery
        ),
        active_delivery_groups AS (
            SELECT
                material_name_key,
                statDay,
                SUM(roundStartFlag) OVER (
                    PARTITION BY material_name_key
                    ORDER BY statDay
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
                ) AS roundId
            FROM active_delivery_with_breaks
        ),
        latest_active_round AS (
            SELECT
                adg.material_name_key,
                adg.roundId,
                lad.latestDeliveryDate
            FROM active_delivery_groups adg
            JOIN latest_active_delivery lad
              ON lad.material_name_key = adg.material_name_key
             AND lad.latestDeliveryDate = adg.statDay
        ),
        current_round_bounds AS (
            SELECT
                adg.material_name_key,
                MIN(adg.statDay) AS currentRoundStartDate,
                lar.latestDeliveryDate
            FROM active_delivery_groups adg
            JOIN latest_active_round lar
              ON lar.material_name_key = adg.material_name_key
             AND lar.roundId = adg.roundId
            GROUP BY adg.material_name_key, lar.latestDeliveryDate
        ),
        delivery_dates AS (
            SELECT
                tmha.material_name_key,
                tmha.statDay,
                db.firstDeliveryDate,
                crb.currentRoundStartDate,
                db.latestDeliveryDate
            FROM (
                SELECT
                    material_name_key,
                    statDay
                FROM target_material_history_ads
                GROUP BY material_name_key, statDay
            ) tmha
            JOIN delivery_bounds db
              ON db.material_name_key = tmha.material_name_key
            LEFT JOIN current_round_bounds crb
              ON crb.material_name_key = tmha.material_name_key
        ),
        daily_ads AS (
            SELECT
                tmha.material_name_key,
                tmha.statDay,
                ROUND(SUM(tmha.spend), 2) AS spend,
                CAST(SUM(tmha.impressions) AS SIGNED) AS impressions,
                CAST(SUM(tmha.clicks) AS SIGNED) AS clicks,
                CAST(SUM(tmha.fans) AS SIGNED) AS fans,
                CAST(SUM(tmha.play3s) AS SIGNED) AS play3s,
                CAST(SUM(tmha.play5s) AS SIGNED) AS play5s,
                CAST(SUM(tmha.play50Percent) AS SIGNED) AS play50Percent,
                CAST(SUM(tmha.completedPlay) AS SIGNED) AS completedPlay,
                CAST(SUM(tmha.messageEntry) AS SIGNED) AS messageEntry,
                CAST(SUM(tmha.messageOpen) AS SIGNED) AS messageOpen,
                CAST(SUM(tmha.messageLead) AS SIGNED) AS messageLead,
                CAST(SUM(tmha.formSubmit) AS SIGNED) AS formSubmit,
                CAST(SUM(tmha.groupBuyingLead) AS SIGNED) AS groupBuyingLead,
                CAST(SUM(tmha.phone400) AS SIGNED) AS phone400,
                CAST(SUM(tmha.orders) AS SIGNED) AS orders
            FROM target_material_history_ads tmha
            JOIN delivery_dates dd
              ON dd.material_name_key = tmha.material_name_key
             AND dd.statDay = tmha.statDay
            GROUP BY tmha.material_name_key, tmha.statDay
        ),
        daily_leads AS (
            SELECT
                lmm.material_name_key,
                l.lead_date_std AS statDay,
                COUNT(DISTINCT CASE WHEN l.is_new_customer_lead = 1 THEN l.lead_source_row_id END) AS newLead,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            JOIN delivery_dates dd
              ON dd.material_name_key = lmm.material_name_key
             AND dd.statDay = l.lead_date_std
            GROUP BY lmm.material_name_key, l.lead_date_std
        ),
        daily_profiles AS (
            SELECT
                pmm.material_name_key,
                p.profile_date_std AS statDay,
                COUNT(DISTINCT p.profile_source_row_id) AS profileCreate,
                COUNT(
                    DISTINCT CASE
                        WHEN TRIM(COALESCE(p.has_wechat_flag, '')) = '1'
                            THEN p.profile_source_row_id
                        ELSE NULL
                    END
                ) AS addV
            FROM {PROFILES_TABLE} p
            JOIN profile_material_map pmm
              ON pmm.businessObjectId = p.card_no_std
            JOIN delivery_dates dd
              ON dd.material_name_key = pmm.material_name_key
             AND dd.statDay = p.profile_date_std
            GROUP BY pmm.material_name_key, p.profile_date_std
        ),
        daily_visits AS (
            SELECT
                vmm.material_name_key,
                DATE(v.visit_date_std) AS statDay,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS firstDeal,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_return_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS repeatDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS newRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_first_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS firstRevenue,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_return_visit_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS repeatRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            JOIN delivery_dates dd
              ON dd.material_name_key = vmm.material_name_key
             AND dd.statDay = DATE(v.visit_date_std)
            GROUP BY vmm.material_name_key, DATE(v.visit_date_std)
        )
        SELECT
            dd.firstDeliveryDate AS firstDeliveryDate,
            dd.latestDeliveryDate AS latestDeliveryDate,
            dd.currentRoundStartDate AS currentRoundStartDate,
            dd.statDay AS statDay,
            COALESCE(da.spend, 0) AS spend,
            COALESCE(da.impressions, 0) AS impressions,
            COALESCE(da.clicks, 0) AS clicks,
            COALESCE(da.fans, 0) AS fans,
            COALESCE(da.play3s, 0) AS play3s,
            COALESCE(da.play5s, 0) AS play5s,
            COALESCE(da.play50Percent, 0) AS play50Percent,
            COALESCE(da.completedPlay, 0) AS completedPlay,
            COALESCE(da.messageEntry, 0) AS messageEntry,
            COALESCE(da.messageOpen, 0) AS messageOpen,
            COALESCE(da.messageLead, 0) AS messageLead,
            COALESCE(da.formSubmit, 0) AS formSubmit,
            COALESCE(da.groupBuyingLead, 0) AS groupBuyingLead,
            COALESCE(da.phone400, 0) AS phone400,
            COALESCE(da.orders, 0) AS orders,
            COALESCE(dl.newLead, 0) AS newLead,
            COALESCE(dl.validLead, 0) AS validLead,
            COALESCE(dl.duplicateLead, 0) AS duplicateLead,
            COALESCE(dl.invalidLead, 0) AS invalidLead,
            COALESCE(dp.profileCreate, 0) AS profileCreate,
            COALESCE(dp.addV, 0) AS addV,
            COALESCE(dv.firstVisit, 0) AS firstVisit,
            COALESCE(dv.repeatVisit, 0) AS repeatVisit,
            COALESCE(dv.firstDeal, 0) AS firstDeal,
            COALESCE(dv.repeatDeal, 0) AS repeatDeal,
            COALESCE(dv.newRevenue, 0) AS newRevenue,
            COALESCE(dv.firstRevenue, 0) AS firstRevenue,
            COALESCE(dv.repeatRevenue, 0) AS repeatRevenue
        FROM delivery_dates dd
        LEFT JOIN daily_ads da
          ON da.material_name_key = dd.material_name_key
         AND da.statDay = dd.statDay
        LEFT JOIN daily_leads dl
          ON dl.material_name_key = dd.material_name_key
         AND dl.statDay = dd.statDay
        LEFT JOIN daily_profiles dp
          ON dp.material_name_key = dd.material_name_key
         AND dp.statDay = dd.statDay
        LEFT JOIN daily_visits dv
          ON dv.material_name_key = dd.material_name_key
         AND dv.statDay = dd.statDay
        ORDER BY dd.statDay ASC
    """


def build_overview_material_plan_detail_query(
    params: dict[str, Any],
    ads_columns: set[str],
) -> str:
    canonical_material_name = build_canonical_material_name_expression("a")
    ads_ad_id_expression = (
        "COALESCE(NULLIF(TRIM(a.ad_id_std), ''), NULLIF(TRIM(a.ad_id), ''))"
    )
    plan_id_expression = build_plan_id_expression("a")
    plan_name_expression = build_plan_name_expression("a")
    lead_name_source_expression = build_canonical_name_source_expression("l")
    lead_material_name_expression = f"""
                COALESCE(
                    NULLIF({build_canonical_cleanup_expression(lead_name_source_expression)}, ''),
                    {lead_name_source_expression}
                )
    """
    lead_ad_id_expression = (
        "COALESCE(NULLIF(TRIM(l.ad_id_std), ''), NULLIF(TRIM(l.ad_id), ''))"
    )
    lead_tag_expression = "COALESCE(NULLIF(TRIM(l.lead_tag), ''), '')"
    lead_tag_upper_expression = f"UPPER({lead_tag_expression})"
    lead_invalid_flag_expression = (
        "CASE WHEN "
        "COALESCE(l.is_invalid_lead, 0) = 1 "
        f"OR INSTR({lead_tag_upper_expression}, 'E-') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u65e0\u6548') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u9a9a\u6270') > 0 "
        "THEN 1 ELSE 0 END"
    )
    lead_duplicate_flag_expression = (
        "CASE WHEN "
        "COALESCE(l.is_duplicate_lead, 0) = 1 "
        f"OR INSTR({lead_tag_upper_expression}, 'D-') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u91cd\u5355') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u91cd\u590d\u63d0\u4ea4') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u8001\u5ba2') > 0 "
        "THEN 1 ELSE 0 END"
    )
    lead_new_flag_expression = (
        "CASE WHEN "
        "COALESCE(l.is_new_customer_lead, 0) = 1 "
        f"OR INSTR({lead_tag_upper_expression}, 'A-') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u65b0\u5ba2') > 0 "
        "THEN 1 ELSE 0 END"
    )
    lead_valid_flag_expression = (
        "CASE WHEN "
        "COALESCE(l.is_valid_lead, 0) = 1 "
        "THEN 1 "
        f"WHEN ({lead_invalid_flag_expression}) = 1 "
        "THEN 0 "
        f"WHEN INSTR({lead_tag_upper_expression}, 'Y-') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u6709\u6548') > 0 "
        f"OR INSTR({lead_tag_expression}, '\u6709\u610f\u5411') > 0 "
        "THEN 1 ELSE 0 END"
    )
    plan_key_expression = (
        f"COALESCE("
        f"{plan_id_expression}, "
        f"{plan_name_expression}, "
        f"NULLIF(TRIM(a.ads_delivery_row_key), ''), "
        f"'{MISSING_PROJECT_ID_PLACEHOLDER}'"
        f")"
    )

    return f"""
        WITH
        {build_creative_attr_cte()},
        target_plan_ads AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                {plan_key_expression} AS planKey,
                {plan_id_expression} AS planId,
                {plan_name_expression} AS planName,
                COALESCE(a.cost_amount_num, a.cost_amount, 0) AS spend,
                COALESCE(a.impression_count_num, a.impression_count, 0) AS impressions,
                COALESCE(a.click_count_num, a.click_count, 0) AS clicks,
                COALESCE(a.private_message_entry_count_num, a.private_message_entry_count, 0) AS messageEntry,
                COALESCE(a.message_consult_count_num, a.message_consult_count, 0) AS messageOpen,
                COALESCE(a.message_lead_count_num, a.message_lead_count, 0) AS messageLead
            FROM {ADS_TABLE} a
            WHERE {build_ads_filter_clause(
                'a',
                include_date=False,
                include_keyword=False,
                include_material_name_filter=True,
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
              AND a.stat_day_std IN (:plan_detail_date, :plan_previous_date)
        ),
        current_ads AS (
            SELECT
                planKey,
                MIN(NULLIF(TRIM(planId), '')) AS planId,
                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(planName), '')
                    ORDER BY planName SEPARATOR ' / '
                ) AS planName,
                ROUND(SUM(spend), 2) AS spend,
                CAST(SUM(impressions) AS SIGNED) AS impressions,
                CAST(SUM(clicks) AS SIGNED) AS clicks,
                CAST(SUM(messageEntry) AS SIGNED) AS messageEntry,
                CAST(SUM(messageOpen) AS SIGNED) AS messageOpen,
                CAST(SUM(messageLead) AS SIGNED) AS messageLead
            FROM target_plan_ads
            WHERE statDay = :plan_detail_date
            GROUP BY planKey
        ),
        previous_ads AS (
            SELECT
                planKey,
                MIN(NULLIF(TRIM(planId), '')) AS planId,
                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(planName), '')
                    ORDER BY planName SEPARATOR ' / '
                ) AS planName,
                ROUND(SUM(spend), 2) AS previousSpend
            FROM target_plan_ads
            WHERE statDay = :plan_previous_date
            GROUP BY planKey
        ),
        plan_keys AS (
            SELECT planKey FROM current_ads
            UNION
            SELECT planKey FROM previous_ads
        ),
        material_plan_row_map AS (
            SELECT
                a.ads_delivery_row_key,
                a.stat_day_std AS statDay,
                {plan_key_expression} AS planKey,
                {plan_id_expression} AS planId,
                {plan_name_expression} AS planName,
                {ads_ad_id_expression} AS adsAdId
            FROM {ADS_TABLE} a
            WHERE {build_ads_filter_clause(
                'a',
                include_date=False,
                include_keyword=False,
                include_material_name_filter=True,
                include_type_filter=params["selected_type"] != ALL_DIMENSION_VALUE,
                include_module_filter=params["selected_module"] != ALL_DIMENSION_VALUE,
            )}
              AND {canonical_material_name} IS NOT NULL
        ),
        lead_source_rows AS (
            SELECT
                l.lead_source_row_id AS leadSourceRowId,
                l.lead_id_std AS businessObjectId,
                {lead_ad_id_expression} AS leadAdId,
                {lead_material_name_expression} AS leadMaterialNameKey,
                {lead_new_flag_expression} AS is_new_customer_lead,
                {lead_duplicate_flag_expression} AS is_duplicate_lead,
                {lead_invalid_flag_expression} AS is_invalid_lead,
                {lead_valid_flag_expression} AS is_valid_lead
            FROM {LEADS_TABLE} l
            WHERE l.lead_date_std = :plan_detail_date
              AND {lead_material_name_expression} = :canonical_material_name
        ),
        lead_plan_candidates AS (
            SELECT
                lsr.leadSourceRowId,
                lsr.businessObjectId,
                lsr.is_new_customer_lead,
                lsr.is_duplicate_lead,
                lsr.is_invalid_lead,
                lsr.is_valid_lead,
                mprm.planKey,
                mprm.planId,
                mprm.planName,
                CASE
                    WHEN lsr.leadAdId IS NOT NULL
                     AND lsr.leadAdId = mprm.adsAdId
                     AND mprm.statDay = :plan_detail_date
                        THEN 1
                    WHEN lsr.leadAdId IS NOT NULL
                     AND lsr.leadAdId = mprm.adsAdId
                        THEN 2
                    ELSE 3
                END AS matchPriority,
                ABS(DATEDIFF(mprm.statDay, :plan_detail_date)) AS dateDistance,
                mprm.statDay AS matchedStatDay
            FROM lead_source_rows lsr
            JOIN material_plan_row_map mprm
              ON lsr.leadAdId IS NOT NULL
             AND lsr.leadAdId = mprm.adsAdId
        ),
        lead_plan_map AS (
            SELECT
                ranked.leadSourceRowId,
                ranked.businessObjectId,
                ranked.is_new_customer_lead,
                ranked.is_duplicate_lead,
                ranked.is_invalid_lead,
                ranked.is_valid_lead,
                ranked.planKey,
                ranked.planId,
                ranked.planName
            FROM (
                SELECT
                    lead_plan_candidates.*,
                    ROW_NUMBER() OVER (
                        PARTITION BY COALESCE(leadSourceRowId, businessObjectId)
                        ORDER BY
                            matchPriority ASC,
                            CASE WHEN matchedStatDay <= :plan_detail_date THEN 0 ELSE 1 END ASC,
                            dateDistance ASC,
                            matchedStatDay DESC,
                            COALESCE(planName, planId, planKey) ASC
                    ) AS planRank
                FROM lead_plan_candidates
            ) ranked
            WHERE ranked.planRank = 1
        ),
        daily_leads AS (
            SELECT
                lpm.planKey,
                MIN(NULLIF(TRIM(lpm.planId), '')) AS leadPlanId,
                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(lpm.planName), '')
                    ORDER BY lpm.planName SEPARATOR ' / '
                ) AS leadPlanName,
                COUNT(DISTINCT lpm.leadSourceRowId) AS messageLead,
                COUNT(
                    DISTINCT CASE WHEN lpm.is_new_customer_lead = 1 THEN lpm.leadSourceRowId END
                ) AS newLead,
                COUNT(
                    DISTINCT CASE WHEN lpm.is_duplicate_lead = 1 THEN lpm.leadSourceRowId END
                ) AS oldLead,
                COUNT(
                    DISTINCT CASE WHEN lpm.is_invalid_lead = 1 THEN lpm.leadSourceRowId END
                ) AS invalidLead,
                COUNT(
                    DISTINCT CASE WHEN lpm.is_valid_lead = 1 THEN lpm.leadSourceRowId END
                ) AS validLead
            FROM lead_plan_map lpm
            GROUP BY lpm.planKey
        ),
        all_plan_keys AS (
            SELECT planKey FROM plan_keys
            UNION
            SELECT planKey FROM daily_leads
        ),
        joined_plans AS (
            SELECT
                pk.planKey,
                COALESCE(ca.planId, pa.planId, dl.leadPlanId) AS planId,
                COALESCE(ca.planName, pa.planName, dl.leadPlanName) AS planName,
                COALESCE(ca.spend, 0) AS spend,
                COALESCE(pa.previousSpend, 0) AS previousSpend,
                COALESCE(ca.impressions, 0) AS impressions,
                COALESCE(ca.clicks, 0) AS clicks,
                COALESCE(ca.messageEntry, 0) AS messageEntry,
                COALESCE(ca.messageOpen, 0) AS messageOpen,
                COALESCE(ca.messageLead, dl.messageLead, 0) AS messageLead,
                COALESCE(dl.newLead, 0) AS newLead,
                COALESCE(dl.oldLead, 0) AS oldLead,
                COALESCE(dl.invalidLead, 0) AS invalidLead,
                COALESCE(dl.validLead, 0) AS validLead
            FROM all_plan_keys pk
            LEFT JOIN current_ads ca
              ON ca.planKey = pk.planKey
            LEFT JOIN previous_ads pa
              ON pa.planKey = pk.planKey
            LEFT JOIN daily_leads dl
              ON dl.planKey = pk.planKey
        ),
        ranked_plans AS (
            SELECT
                joined_plans.*,
                GREATEST(spend - previousSpend, 0) AS spendGrowth,
                GREATEST(previousSpend - spend, 0) AS spendDrop,
                ROW_NUMBER() OVER (
                    ORDER BY
                        GREATEST(spend - previousSpend, 0) DESC,
                        spend DESC,
                        COALESCE(planName, planId, planKey) ASC
                ) AS growthRank,
                ROW_NUMBER() OVER (
                    ORDER BY
                        GREATEST(previousSpend - spend, 0) DESC,
                        spend DESC,
                        COALESCE(planName, planId, planKey) ASC
                ) AS dropRank
            FROM joined_plans
        )
        SELECT
            planKey,
            planId,
            planName,
            spend,
            previousSpend,
            spend - previousSpend AS spendChange,
            impressions,
            clicks,
            messageEntry,
            messageOpen,
            messageLead,
            newLead,
            oldLead,
            invalidLead,
            validLead,
            CASE WHEN spendGrowth > 0 AND growthRank <= 3 THEN 1 ELSE 0 END AS isMainGrowthSource,
            CASE WHEN spendDrop > 0 AND dropRank <= 3 THEN 1 ELSE 0 END AS isMainDropSource
        FROM ranked_plans
        ORDER BY
            spend DESC,
            messageLead DESC,
            COALESCE(planName, planId, planKey) ASC
    """


def build_overview_material_detail_trend_query(params: dict[str, Any]) -> str:
    return f"""
        WITH
        {build_target_material_ctes(params)},
        material_row_map AS (
            SELECT DISTINCT
                ads_delivery_row_key,
                material_name_key,
                materialId
            FROM target_material_history_ads
        ),
        visit_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'VISIT'
        ),
        daily_ads AS (
            SELECT
                statDay,
                ROUND(SUM(spend), 2) AS spend,
                CAST(SUM(impressions) AS SIGNED) AS impressions,
                CAST(SUM(clicks) AS SIGNED) AS clicks,
                CAST(SUM(play3s) AS SIGNED) AS play3s,
                CAST(SUM(messageLead) AS SIGNED) AS messageLead
            FROM target_material_history_ads
            WHERE statDay >= :previous_start_date
              AND statDay <= :recent_end_date
            GROUP BY statDay
        ),
        daily_visits AS (
            SELECT
                DATE(v.visit_date_std) AS statDay,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS newCustomerDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS newCustomerRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :trend_start_datetime
              AND v.visit_date_std < :trend_end_exclusive_datetime
            GROUP BY DATE(v.visit_date_std)
        )
        SELECT
            da.statDay AS statDay,
            da.spend AS spend,
            da.impressions AS impressions,
            da.clicks AS clicks,
            da.play3s AS play3s,
            da.messageLead AS messageLead,
            COALESCE(dv.newCustomerDeal, 0) AS newCustomerDeal,
            COALESCE(dv.newCustomerRevenue, 0) AS newCustomerRevenue
        FROM daily_ads da
        LEFT JOIN daily_visits dv
          ON dv.statDay = da.statDay
        ORDER BY da.statDay ASC
    """


def build_overview_material_detail_rows_query(params: dict[str, Any]) -> str:
    return f"""
        WITH
        {build_target_material_ctes(params)},
        material_row_map AS (
            SELECT DISTINCT
                ads_delivery_row_key,
                material_name_key,
                materialId
            FROM target_material_history_ads
        ),
        lead_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'LEAD'
        ),
        profile_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'PROFILE'
        ),
        visit_material_map AS (
            SELECT DISTINCT
                ca.business_object_id AS businessObjectId,
                mrm.material_name_key,
                mrm.materialId
            FROM creative_attr ca
            JOIN material_row_map mrm
              ON mrm.ads_delivery_row_key = ca.matched_ads_delivery_row_key
            WHERE ca.business_object_type = 'VISIT'
        ),
        detail_ads AS (
            SELECT
                COALESCE(
                    NULLIF(TRIM(materialId), ''),
                    '{MISSING_MATERIAL_ID_PLACEHOLDER}'
                ) AS materialIdGroup,
                MIN(NULLIF(TRIM(materialId), '')) AS materialId,
                ROUND(SUM(spend), 2) AS spend,
                CAST(SUM(impressions) AS SIGNED) AS impressions,
                CAST(SUM(clicks) AS SIGNED) AS clicks,
                CAST(SUM(play3s) AS SIGNED) AS play3s,
                CAST(SUM(messageLead) AS SIGNED) AS messageLead
            FROM target_window_ads
            GROUP BY COALESCE(
                NULLIF(TRIM(materialId), ''),
                '{MISSING_MATERIAL_ID_PLACEHOLDER}'
            )
        ),
        detail_leads AS (
            SELECT
                COALESCE(NULLIF(TRIM(lmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}') AS materialIdGroup,
                COUNT(DISTINCT CASE WHEN l.is_valid_lead = 1 THEN l.lead_source_row_id END) AS validLead,
                COUNT(DISTINCT CASE WHEN l.is_duplicate_lead = 1 THEN l.lead_source_row_id END) AS duplicateLead,
                COUNT(DISTINCT CASE WHEN l.is_invalid_lead = 1 THEN l.lead_source_row_id END) AS invalidLead
            FROM {LEADS_TABLE} l
            JOIN lead_material_map lmm
              ON lmm.businessObjectId = l.lead_id_std
            WHERE l.lead_date_std >= :start_date
              AND l.lead_date_std <= :end_date
            GROUP BY COALESCE(NULLIF(TRIM(lmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
        ),
        detail_profiles AS (
            SELECT
                COALESCE(NULLIF(TRIM(pmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}') AS materialIdGroup,
                COUNT(DISTINCT p.profile_source_row_id) AS profileCreate
            FROM {PROFILES_TABLE} p
            JOIN profile_material_map pmm
              ON pmm.businessObjectId = p.card_no_std
            WHERE p.profile_date_std >= :start_date
              AND p.profile_date_std <= :end_date
            GROUP BY COALESCE(NULLIF(TRIM(pmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
        ),
        detail_visits AS (
            SELECT
                COALESCE(NULLIF(TRIM(vmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}') AS materialIdGroup,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_arrived_flag = 1 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS newCustomerVisit,
                COUNT(
                    DISTINCT CASE
                        WHEN v.is_first_visit_revenue_flag = 1
                         AND COALESCE(v.received_amount_num, 0) > 0 THEN v.visit_source_row_id
                        ELSE NULL
                    END
                ) AS newCustomerDeal,
                ROUND(
                    SUM(
                        CASE
                            WHEN v.is_new_customer_revenue_flag = 1
                                THEN COALESCE(v.received_amount_num, 0)
                            ELSE 0
                        END
                    ),
                    2
                ) AS newCustomerRevenue
            FROM {VISITS_TABLE} v
            JOIN visit_material_map vmm
              ON vmm.businessObjectId = v.visit_row_key
            WHERE v.visit_date_std >= :start_datetime
              AND v.visit_date_std < :end_exclusive_datetime
            GROUP BY COALESCE(NULLIF(TRIM(vmm.materialId), ''), '{MISSING_MATERIAL_ID_PLACEHOLDER}')
        )
        SELECT
            da.materialId AS materialId,
            da.spend AS spend,
            da.impressions AS impressions,
            da.clicks AS clicks,
            da.play3s AS play3s,
            da.messageLead AS messageLead,
            COALESCE(dl.validLead, 0) AS validLead,
            COALESCE(dl.duplicateLead, 0) AS duplicateLead,
            COALESCE(dl.invalidLead, 0) AS invalidLead,
            COALESCE(dp.profileCreate, 0) AS profileCreate,
            COALESCE(dv.newCustomerVisit, 0) AS newCustomerVisit,
            COALESCE(dv.newCustomerDeal, 0) AS newCustomerDeal,
            COALESCE(dv.newCustomerRevenue, 0) AS newCustomerRevenue
        FROM detail_ads da
        LEFT JOIN detail_leads dl
          ON dl.materialIdGroup = da.materialIdGroup
        LEFT JOIN detail_profiles dp
          ON dp.materialIdGroup = da.materialIdGroup
        LEFT JOIN detail_visits dv
          ON dv.materialIdGroup = da.materialIdGroup
        ORDER BY da.spend DESC, da.impressions DESC, da.materialId ASC
    """

def _normalize_overview_dataframe_dates(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df

    normalized = df.copy()
    for column in [
        "statDay",
        "firstOnlineDate",
        "lastOnlineDate",
    ]:
        if column in normalized.columns:
            normalized[column] = pd.to_datetime(normalized[column], errors="coerce").dt.date

    return normalized


def _load_overview_read_model_dataframe(
    engine: Engine,
    table_name: str,
    *,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    canonical_material_name: str | None = None,
) -> pd.DataFrame:
    query = [f"SELECT * FROM {table_name} WHERE 1 = 1"]
    sql_params: dict[str, Any] = {}

    if selected_type != ALL_DIMENSION_VALUE:
        query.append("AND typeName = :selected_type")
        sql_params["selected_type"] = selected_type

    if selected_module != ALL_DIMENSION_VALUE:
        query.append("AND moduleName = :selected_module")
        sql_params["selected_module"] = selected_module

    if canonical_material_name:
        query.append("AND canonicalMaterialName = :canonical_material_name")
        sql_params["canonical_material_name"] = canonical_material_name

    try:
        with engine.connect() as conn:
            rows = conn.execute(text("\n".join(query)), sql_params).mappings().all()
    except SQLAlchemyError as exc:
        raise OverviewDataUnavailableError(
            OVERVIEW_MESSAGE_LOAD_FAILED,
            error_code="OVERVIEW_SQL_QUERY_FAILED",
            status_code=500,
            details={
                "databaseError": serialize_exception(exc),
                "tableName": table_name,
            },
        ) from exc

    return _normalize_overview_dataframe_dates(pd.DataFrame(rows))


def _load_overview_snapshot_dataframe(
    engine: Engine,
    *,
    canonical_material_name: str | None = None,
) -> pd.DataFrame:
    query = [f"SELECT * FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE} WHERE 1 = 1"]
    sql_params: dict[str, Any] = {}

    if canonical_material_name:
        query.append("AND canonicalMaterialName = :canonical_material_name")
        sql_params["canonical_material_name"] = canonical_material_name

    try:
        with engine.connect() as conn:
            rows = conn.execute(text("\n".join(query)), sql_params).mappings().all()
    except SQLAlchemyError as exc:
        raise OverviewDataUnavailableError(
            OVERVIEW_MESSAGE_LOAD_FAILED,
            error_code="OVERVIEW_SQL_QUERY_FAILED",
            status_code=500,
            details={
                "databaseError": serialize_exception(exc),
                "tableName": PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE,
            },
        ) from exc

    return _normalize_overview_dataframe_dates(pd.DataFrame(rows))


def _execute_overview_sql_mappings(
    engine: Engine,
    query: str,
    sql_params: dict[str, Any],
    *,
    expanding_param_names: tuple[str, ...] = (),
) -> list[dict[str, Any]]:
    statement = text(query)
    for param_name in expanding_param_names:
        statement = statement.bindparams(bindparam(param_name, expanding=True))

    try:
        with engine.connect() as conn:
            rows = conn.execute(statement, sql_params).mappings().all()
    except SQLAlchemyError as exc:
        raise OverviewDataUnavailableError(
            OVERVIEW_MESSAGE_LOAD_FAILED,
            error_code="OVERVIEW_SQL_QUERY_FAILED",
            status_code=500,
            details={"databaseError": serialize_exception(exc)},
        ) from exc

    return [dict(row) for row in rows]


def _build_overview_read_model_filter_sql(
    alias: str,
    *,
    selected_type: str,
    selected_module: str,
) -> str:
    filters: list[str] = []
    if selected_type != ALL_DIMENSION_VALUE:
        filters.append(f"AND {alias}.typeName = :selected_type")
    if selected_module != ALL_DIMENSION_VALUE:
        filters.append(f"AND {alias}.moduleName = :selected_module")
    return "\n              ".join(filters)


def _build_metric_alias(column_name: str, prefix: str) -> str:
    return column_name if not prefix else f"{prefix}{column_name[0].upper()}{column_name[1:]}"


def _build_overview_metric_sum_sql(
    *,
    alias: str,
    prefix: str = "",
    condition: str | None = None,
    indent: str = "                ",
) -> str:
    expressions: list[str] = []
    for column_name in OVERVIEW_FACT_METRIC_COLUMNS:
        if column_name == "adsRowCount":
            continue

        expression = f"COALESCE({alias}.{column_name}, 0)"
        if condition:
            expression = f"CASE WHEN {condition} THEN {expression} ELSE 0 END"

        expressions.append(
            f"{indent}SUM({expression}) AS {_build_metric_alias(column_name, prefix)}"
        )

    return ",\n".join(expressions)


def _build_overview_metric_projection_sql(
    *,
    source_alias: str,
    prefix: str = "",
    indent: str = "            ",
) -> str:
    projections: list[str] = []
    for column_name in OVERVIEW_FACT_METRIC_COLUMNS:
        if column_name == "adsRowCount":
            continue

        alias_name = _build_metric_alias(column_name, prefix)
        projections.append(
            f"{indent}COALESCE({source_alias}.{alias_name}, 0) AS {alias_name}"
        )

    return ",\n".join(projections)


def _build_overview_materials_daily_aggregate_query(
    *,
    selected_type: str,
    selected_module: str,
) -> str:
    filter_sql = _build_overview_read_model_filter_sql(
        "d",
        selected_type=selected_type,
        selected_module=selected_module,
    )
    window_condition = "hm.statDay >= :start_date AND hm.statDay <= :end_date"
    recent_condition = "hm.statDay >= :recent_start_date AND hm.statDay <= :recent_end_date"
    previous_condition = "hm.statDay >= :previous_start_date AND hm.statDay <= :previous_end_date"

    return f"""
        WITH filtered_material_daily AS (
            SELECT
                d.statDay,
                d.canonicalMaterialName,
                d.primaryMaterialName,
                d.typeName,
                d.moduleName,
                d.adsRowCount,
                d.spend,
                d.impressions,
                d.clicks,
                d.fans,
                d.play3s,
                d.play5s,
                d.play50Percent,
                d.completedPlay,
                d.messageEntry,
                d.messageOpen,
                d.messageLead,
                d.formSubmit,
                d.groupBuyingLead,
                d.phone400,
                d.orders,
                d.newLead,
                d.validLead,
                d.duplicateLead,
                d.invalidLead,
                d.profileCreate,
                d.addV,
                d.firstVisit,
                d.repeatVisit,
                d.firstDeal,
                d.repeatDeal,
                d.newRevenue,
                d.firstRevenue,
                d.repeatRevenue
            FROM {PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE} d
            WHERE 1 = 1
              {filter_sql}
        ),
        window_material AS (
            SELECT *
            FROM filtered_material_daily
            WHERE statDay >= :start_date
              AND statDay <= :end_date
        ),
        window_ads AS (
            SELECT *
            FROM window_material
            WHERE COALESCE(adsRowCount, 0) > 0
        ),
        candidate_materials AS (
            SELECT DISTINCT canonicalMaterialName
            FROM window_ads
        ),
        history_material AS (
            SELECT f.*
            FROM filtered_material_daily f
            JOIN candidate_materials c
              ON c.canonicalMaterialName = f.canonicalMaterialName
        ),
        ranked_active_days AS (
            SELECT
                active_days.canonicalMaterialName,
                active_days.statDay,
                ROW_NUMBER() OVER (
                    PARTITION BY active_days.canonicalMaterialName
                    ORDER BY active_days.statDay DESC
                ) AS dayRank
            FROM (
                SELECT DISTINCT canonicalMaterialName, statDay
                FROM history_material
                WHERE COALESCE(adsRowCount, 0) > 0
            ) active_days
        ),
        recent_active_days AS (
            SELECT canonicalMaterialName, statDay
            FROM ranked_active_days
            WHERE dayRank <= 7
        ),
        recent_active_metrics AS (
            SELECT
                hm.canonicalMaterialName,
                COUNT(DISTINCT rad.statDay) AS recentActiveDayCount,
{_build_overview_metric_sum_sql(alias="hm", prefix="recentActive")}
            FROM history_material hm
            JOIN recent_active_days rad
              ON rad.canonicalMaterialName = hm.canonicalMaterialName
             AND rad.statDay = hm.statDay
            GROUP BY hm.canonicalMaterialName
        ),
        window_ads_dimensions AS (
            SELECT
                canonicalMaterialName,
                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(typeName), '')
                    ORDER BY NULLIF(TRIM(typeName), '')
                    SEPARATOR ' / '
                ) AS typeName,
                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(moduleName), '')
                    ORDER BY NULLIF(TRIM(moduleName), '')
                    SEPARATOR ' / '
                ) AS moduleName
            FROM window_ads
            GROUP BY canonicalMaterialName
        ),
        material_rollup AS (
            SELECT
                hm.canonicalMaterialName,
                MIN(CASE WHEN COALESCE(hm.adsRowCount, 0) > 0 THEN hm.statDay END) AS firstOnlineDate,
                MAX(CASE WHEN COALESCE(hm.adsRowCount, 0) > 0 THEN hm.statDay END) AS lastOnlineDate,
                COUNT(DISTINCT CASE WHEN COALESCE(hm.adsRowCount, 0) > 0 THEN hm.statDay END) AS actualOnlineDays,
                MAX(
                    CASE
                        WHEN hm.statDay = :reference_prev_date
                         AND COALESCE(hm.adsRowCount, 0) > 0
                            THEN 1
                        ELSE 0
                    END
                ) AS activeOnReferencePrevDay,
{_build_overview_metric_sum_sql(alias="hm", condition=window_condition)},
{_build_overview_metric_sum_sql(alias="hm", prefix="score")},
{_build_overview_metric_sum_sql(alias="hm", prefix="recent", condition=recent_condition)},
{_build_overview_metric_sum_sql(alias="hm", prefix="previous", condition=previous_condition)}
            FROM history_material hm
            GROUP BY hm.canonicalMaterialName
        )
        SELECT
            mr.canonicalMaterialName,
            mr.firstOnlineDate,
            mr.lastOnlineDate,
            COALESCE(mr.actualOnlineDays, 0) AS actualOnlineDays,
            COALESCE(mr.activeOnReferencePrevDay, 0) AS activeOnReferencePrevDay,
            NULLIF(wad.typeName, '') AS typeName,
            NULLIF(wad.moduleName, '') AS moduleName,
{_build_overview_metric_projection_sql(source_alias="mr")},
{_build_overview_metric_projection_sql(source_alias="mr", prefix="score")},
{_build_overview_metric_projection_sql(source_alias="mr", prefix="recent")},
{_build_overview_metric_projection_sql(source_alias="mr", prefix="previous")},
            COALESCE(ram.recentActiveDayCount, 0) AS recentActiveDayCount,
{_build_overview_metric_projection_sql(source_alias="ram", prefix="recentActive")}
        FROM material_rollup mr
        LEFT JOIN window_ads_dimensions wad
          ON wad.canonicalMaterialName = mr.canonicalMaterialName
        LEFT JOIN recent_active_metrics ram
          ON ram.canonicalMaterialName = mr.canonicalMaterialName
        ORDER BY mr.canonicalMaterialName
    """


def _query_overview_materials_daily_aggregates(
    engine: Engine,
    params: dict[str, Any],
) -> list[dict[str, Any]]:
    query = _build_overview_materials_daily_aggregate_query(
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
    )
    sql_params = {
        "start_date": params["start_date"],
        "end_date": params["end_date"],
        "recent_start_date": params["recent_start_date"],
        "recent_end_date": params["recent_end_date"],
        "previous_start_date": params["previous_start_date"],
        "previous_end_date": params["previous_end_date"],
        "reference_prev_date": params["reference_prev_date"],
        "selected_type": params["selected_type"],
        "selected_module": params["selected_module"],
    }
    return _execute_overview_sql_mappings(engine, query, sql_params)


def _query_overview_material_id_counts(
    engine: Engine,
    params: dict[str, Any],
    candidate_materials: list[str],
) -> dict[str, dict[str, int]]:
    if not candidate_materials:
        return {}

    filter_sql = _build_overview_read_model_filter_sql(
        "mi",
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
    )
    query = f"""
        SELECT
            mi.canonicalMaterialName,
            COUNT(
                DISTINCT CASE
                    WHEN mi.statDay >= :start_date
                     AND mi.statDay <= :end_date
                     AND COALESCE(mi.adsRowCount, 0) > 0
                        THEN NULLIF(TRIM(mi.materialId), '')
                    ELSE NULL
                END
            ) AS materialIdCount,
            COUNT(
                DISTINCT CASE
                    WHEN COALESCE(mi.adsRowCount, 0) > 0
                        THEN NULLIF(TRIM(mi.materialId), '')
                    ELSE NULL
                END
            ) AS historicalMaterialIdCount
        FROM {PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE} mi
        WHERE mi.canonicalMaterialName IN :candidate_materials
          {filter_sql}
        GROUP BY mi.canonicalMaterialName
    """
    rows = _execute_overview_sql_mappings(
        engine,
        query,
        {
            "candidate_materials": candidate_materials,
            "start_date": params["start_date"],
            "end_date": params["end_date"],
            "selected_type": params["selected_type"],
            "selected_module": params["selected_module"],
        },
        expanding_param_names=("candidate_materials",),
    )
    return {
        str(row["canonicalMaterialName"]): {
            "materialIdCount": to_int(row.get("materialIdCount")),
            "historicalMaterialIdCount": to_int(row.get("historicalMaterialIdCount")),
        }
        for row in rows
        if row.get("canonicalMaterialName")
    }


def _query_overview_material_plan_counts(
    engine: Engine,
    params: dict[str, Any],
    candidate_materials: list[str],
) -> dict[str, int]:
    if not candidate_materials:
        return {}

    filter_sql = _build_overview_read_model_filter_sql(
        "mp",
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
    )
    query = f"""
        SELECT
            mp.canonicalMaterialName,
            COUNT(
                DISTINCT CASE
                    WHEN COALESCE(mp.adsRowCount, 0) > 0
                        THEN NULLIF(TRIM(mp.{STABLE_PLAN_IDENTIFIER_COLUMN}), '')
                    ELSE NULL
                END
            ) AS historicalPlanCount
        FROM {PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE} mp
        WHERE mp.canonicalMaterialName IN :candidate_materials
          {filter_sql}
        GROUP BY mp.canonicalMaterialName
    """
    rows = _execute_overview_sql_mappings(
        engine,
        query,
        {
            "candidate_materials": candidate_materials,
            "selected_type": params["selected_type"],
            "selected_module": params["selected_module"],
        },
        expanding_param_names=("candidate_materials",),
    )
    return {
        str(row["canonicalMaterialName"]): to_int(row.get("historicalPlanCount"))
        for row in rows
        if row.get("canonicalMaterialName")
    }


def _query_overview_material_delivery_dates(
    engine: Engine,
    params: dict[str, Any],
    candidate_materials: list[str],
) -> dict[str, dict[str, str | None]]:
    if not candidate_materials:
        return {}

    filter_sql = _build_overview_read_model_filter_sql(
        "d",
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
    )
    query = f"""
        WITH active_delivery AS (
            SELECT
                d.canonicalMaterialName,
                d.statDay
            FROM {PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE} d
            WHERE d.canonicalMaterialName IN :candidate_materials
              AND COALESCE(d.adsRowCount, 0) > 0
              {filter_sql}
        ),
        active_delivery_with_breaks AS (
            SELECT
                canonicalMaterialName,
                statDay,
                CASE
                    WHEN LAG(statDay) OVER (
                        PARTITION BY canonicalMaterialName
                        ORDER BY statDay
                    ) = DATE_SUB(statDay, INTERVAL 1 DAY)
                        THEN 0
                    ELSE 1
                END AS roundStartFlag
            FROM active_delivery
        ),
        active_delivery_groups AS (
            SELECT
                canonicalMaterialName,
                statDay,
                SUM(roundStartFlag) OVER (
                    PARTITION BY canonicalMaterialName
                    ORDER BY statDay
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
                ) AS roundId
            FROM active_delivery_with_breaks
        ),
        latest_active_delivery AS (
            SELECT
                canonicalMaterialName,
                MAX(statDay) AS latestDeliveryDate
            FROM active_delivery
            GROUP BY canonicalMaterialName
        ),
        latest_active_round AS (
            SELECT
                adg.canonicalMaterialName,
                adg.roundId
            FROM active_delivery_groups adg
            JOIN latest_active_delivery lad
              ON lad.canonicalMaterialName = adg.canonicalMaterialName
             AND lad.latestDeliveryDate = adg.statDay
        ),
        current_round_bounds AS (
            SELECT
                adg.canonicalMaterialName,
                MIN(adg.statDay) AS currentRoundStartDate
            FROM active_delivery_groups adg
            JOIN latest_active_round lar
              ON lar.canonicalMaterialName = adg.canonicalMaterialName
             AND lar.roundId = adg.roundId
            GROUP BY adg.canonicalMaterialName
        )
        SELECT
            ad.canonicalMaterialName,
            MIN(ad.statDay) AS firstOnlineDate,
            MAX(ad.statDay) AS lastOnlineDate,
            crb.currentRoundStartDate AS currentRoundStartDate
        FROM active_delivery ad
        LEFT JOIN current_round_bounds crb
          ON crb.canonicalMaterialName = ad.canonicalMaterialName
        GROUP BY ad.canonicalMaterialName, crb.currentRoundStartDate
    """
    rows = _execute_overview_sql_mappings(
        engine,
        query,
        {
            "candidate_materials": candidate_materials,
            "selected_type": params["selected_type"],
            "selected_module": params["selected_module"],
        },
        expanding_param_names=("candidate_materials",),
    )
    return {
        str(row["canonicalMaterialName"]): {
            "firstOnlineDate": serialize_value(row.get("firstOnlineDate")),
            "lastOnlineDate": serialize_value(row.get("lastOnlineDate")),
            "currentRoundStartDate": serialize_value(row.get("currentRoundStartDate")),
        }
        for row in rows
        if row.get("canonicalMaterialName")
    }


def _query_overview_material_snapshots(
    engine: Engine,
    *,
    candidate_materials: list[str],
    keyword: str,
) -> dict[str, dict[str, Any]]:
    if not candidate_materials:
        return {}

    query = f"""
        SELECT
            canonicalMaterialName,
            primaryMaterialName,
            rawMaterialNameList,
            materialIdList
        FROM {PAGE_OVERVIEW_MATERIAL_SNAPSHOT_TABLE}
        WHERE canonicalMaterialName IN :candidate_materials
    """
    sql_params: dict[str, Any] = {
        "candidate_materials": candidate_materials,
    }

    if keyword:
        query += """
          AND (
              LOWER(COALESCE(canonicalMaterialName, '')) LIKE :keyword
              OR LOWER(COALESCE(primaryMaterialName, '')) LIKE :keyword
              OR LOWER(COALESCE(rawMaterialNameList, '')) LIKE :keyword
              OR LOWER(COALESCE(materialIdList, '')) LIKE :keyword
          )
        """
        sql_params["keyword"] = f"%{keyword.lower()}%"

    rows = _execute_overview_sql_mappings(
        engine,
        query,
        sql_params,
        expanding_param_names=("candidate_materials",),
    )
    return {
        str(row["canonicalMaterialName"]): row
        for row in rows
        if row.get("canonicalMaterialName")
    }


def _log_overview_materials_timings(
    *,
    material_daily_seconds: float,
    material_daily_rows: int,
    material_id_seconds: float,
    material_id_rows: int,
    material_plan_seconds: float,
    material_plan_rows: int,
    snapshot_seconds: float,
    snapshot_rows: int,
    aggregate_seconds: float,
    material_count: int,
    total_seconds: float,
) -> None:
    _OVERVIEW_PERF_LOGGER.info(
        (
            "overview materials timings | "
            "load material daily fact=%.3fs(%s rows) | "
            "load material id fact=%.3fs(%s rows) | "
            "load material plan fact=%.3fs(%s rows) | "
            "load snapshot=%.3fs(%s rows) | "
            "aggregate/build response=%.3fs(%s materials) | "
            "materials total=%.3fs"
        ),
        material_daily_seconds,
        material_daily_rows,
        material_id_seconds,
        material_id_rows,
        material_plan_seconds,
        material_plan_rows,
        snapshot_seconds,
        snapshot_rows,
        aggregate_seconds,
        material_count,
        total_seconds,
    )


def _filter_by_date_window(
    df: pd.DataFrame,
    *,
    start_date: date,
    end_date: date,
    column_name: str = "statDay",
) -> pd.DataFrame:
    if df.empty or column_name not in df.columns:
        return df.copy()

    return df[
        df[column_name].notna()
        & (df[column_name] >= start_date)
        & (df[column_name] <= end_date)
    ].copy()


def _filter_ads_fact_rows(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty or "adsRowCount" not in df.columns:
        return df.copy()
    return df[pd.to_numeric(df["adsRowCount"], errors="coerce").fillna(0) > 0].copy()


def _join_unique_fact_values(series: pd.Series) -> str | None:
    values = [str(value).strip() for value in series if value is not None and not pd.isna(value) and str(value).strip()]
    if not values:
        return None
    return " / ".join(dict.fromkeys(values))


def _sum_fact_metrics(df: pd.DataFrame) -> dict[str, float]:
    if df.empty:
        return {column: 0.0 for column in OVERVIEW_FACT_METRIC_COLUMNS}

    result: dict[str, float] = {}
    for column in OVERVIEW_FACT_METRIC_COLUMNS:
        if column not in df.columns:
            result[column] = 0.0
        else:
            result[column] = float(pd.to_numeric(df[column], errors="coerce").fillna(0).sum())
    return result


def _apply_prefixed_metric_columns(
    target: dict[str, Any],
    prefix: str,
    df: pd.DataFrame,
) -> None:
    metric_totals = _sum_fact_metrics(df)
    for column, value in metric_totals.items():
        if column == "adsRowCount":
            continue
        target[f"{prefix}{column[0].upper()}{column[1:]}"] = value


def _build_material_response(
    row: dict[str, Any],
    lifecycle: dict[str, Any],
) -> dict[str, Any]:
    canonical_material_name = row["canonicalMaterialName"] or ""
    return {
        "canonicalMaterialName": canonical_material_name,
        "primaryMaterialName": row["primaryMaterialName"] or canonical_material_name,
        "materialIdCount": to_int(row["materialIdCount"]),
        "typeName": row["typeName"],
        "moduleName": row["moduleName"],
        "firstOnlineDate": serialize_value(row["firstOnlineDate"]),
        "lastOnlineDate": serialize_value(row["lastOnlineDate"]),
        "currentRoundStartDate": serialize_value(row.get("currentRoundStartDate")),
        "historicalPlanCount": to_int(row.get("historicalPlanCount")),
        "status": lifecycle["status"],
        "tag": lifecycle["tag"],
        "tagHoverReason": lifecycle["tagHoverReason"],
        "decisionAction": lifecycle["decisionAction"],
        "decisionConclusion": lifecycle["decisionConclusion"],
        "evaluationStage": lifecycle["evaluationStage"],
        "frontlineScore": lifecycle["frontlineScore"],
        "scaleScore": lifecycle["scaleScore"],
        "finalScore": lifecycle["finalScore"],
        "spend": lifecycle["spend"],
        "impressions": to_int(row["impressions"]),
        "messageEntry": to_int(row["messageEntry"]),
        "cpm": lifecycle["cpm"],
        "threeSecondRate": lifecycle["threeSecondRate"],
        "play5s": to_int(row["play5s"]),
        "play50Percent": to_int(row["play50Percent"]),
        "completePlayRate": lifecycle["completePlayRate"],
        "ctr": lifecycle["ctr"],
        "conversionRate": lifecycle["conversionRate"],
        "entryRate": lifecycle["entryRate"],
        "openRate": lifecycle["openRate"],
        "messageOpen": to_int(row["messageOpen"]),
        "messageLead": to_int(row["messageLead"]),
        "totalLead": lifecycle["totalLead"],
        "newLead": to_int(row["newLead"]),
        "validLead": to_int(row["validLead"]),
        "duplicateLead": to_int(row["duplicateLead"]),
        "invalidLead": to_int(row["invalidLead"]),
        "profileCreate": to_int(row["profileCreate"]),
        "addV": to_int(row["addV"]),
        "firstVisit": to_int(row["firstVisit"]),
        "repeatVisit": to_int(row["repeatVisit"]),
        "firstDeal": to_int(row["firstDeal"]),
        "repeatDeal": to_int(row["repeatDeal"]),
        "firstRevenue": lifecycle["firstRevenue"],
        "repeatRevenue": lifecycle["repeatRevenue"],
        "newRevenue": lifecycle["newRevenue"],
        "newCustomerVisit": lifecycle["newCustomerVisit"],
        "newCustomerDeal": lifecycle["newCustomerDeal"],
        "newCustomerRevenue": lifecycle["newCustomerRevenue"],
        "dealUnitPrice": lifecycle["dealUnitPrice"],
        "leadRate": lifecycle["leadRate"],
        "validRate": lifecycle["validRate"],
        "invalidRate": lifecycle["invalidRate"],
        "addVRate": lifecycle["addVRate"],
        "duplicateRate": lifecycle["duplicateRate"],
        "visitRate": lifecycle["visitRate"],
        "dealRate": lifecycle["dealRate"],
        "clickCost": lifecycle["clickCost"],
        "costPerLead": lifecycle["leadCost"],
        "costPerValidLead": lifecycle["validLeadCost"],
        "profileCost": lifecycle["profileCost"],
        "costPerAddV": lifecycle["costPerAddV"],
        "costPerVisit": lifecycle["costPerVisit"],
        "costPerDeal": lifecycle["costPerDeal"],
        "roi": lifecycle["roi"],
    }


def _build_material_summary_row_from_read_models(
    *,
    canonical_material_name: str,
    history_material_df: pd.DataFrame,
    window_material_df: pd.DataFrame,
    history_id_df: pd.DataFrame,
    window_id_df: pd.DataFrame,
    history_plan_df: pd.DataFrame,
    snapshot_row: dict[str, Any] | None,
    params: dict[str, Any],
) -> dict[str, Any]:
    ads_history_df = _filter_ads_fact_rows(history_material_df)
    window_ads_df = _filter_ads_fact_rows(window_material_df)
    ads_history_id_df = _filter_ads_fact_rows(history_id_df)
    ads_window_id_df = _filter_ads_fact_rows(window_id_df)
    ads_history_plan_df = _filter_ads_fact_rows(history_plan_df)

    reference_prev_date = parse_iso_date(str(params["reference_prev_date"]), "referencePrevDate")
    recent_start_date = parse_iso_date(str(params["recent_start_date"]), "recentStartDate")
    recent_end_date = parse_iso_date(str(params["recent_end_date"]), "recentEndDate")
    previous_start_date = parse_iso_date(str(params["previous_start_date"]), "previousStartDate")
    previous_end_date = parse_iso_date(str(params["previous_end_date"]), "previousEndDate")

    row: dict[str, Any] = {
        "canonicalMaterialName": canonical_material_name,
        "primaryMaterialName": (
            _join_unique_fact_values(window_ads_df.get("primaryMaterialName", pd.Series(dtype="object")))
            or _join_unique_fact_values(ads_history_df.get("primaryMaterialName", pd.Series(dtype="object")))
            or (snapshot_row or {}).get("primaryMaterialName")
            or canonical_material_name
        ),
        "materialIdCount": int(
            count_distinct_nonblank_series(
                ads_window_id_df.get("materialId", pd.Series(dtype="object"))
            )
        )
        if not ads_window_id_df.empty
        else 0,
        "typeName": _join_unique_fact_values(window_ads_df.get("typeName", pd.Series(dtype="object"))),
        "moduleName": _join_unique_fact_values(window_ads_df.get("moduleName", pd.Series(dtype="object"))),
        "firstOnlineDate": ads_history_df["statDay"].min() if not ads_history_df.empty else (snapshot_row or {}).get("firstOnlineDate"),
        "lastOnlineDate": ads_history_df["statDay"].max() if not ads_history_df.empty else (snapshot_row or {}).get("lastOnlineDate"),
        "actualOnlineDays": int(ads_history_df["statDay"].nunique()) if not ads_history_df.empty else 0,
        "historicalPlanCount": int(
            count_distinct_nonblank_series(
                ads_history_plan_df.get(STABLE_PLAN_IDENTIFIER_COLUMN, pd.Series(dtype="object"))
            )
        )
        if not ads_history_plan_df.empty
        else 0,
        "historicalMaterialIdCount": int(
            count_distinct_nonblank_series(
                ads_history_id_df.get("materialId", pd.Series(dtype="object"))
            )
        )
        if not ads_history_id_df.empty
        else 0,
        "activeOnReferencePrevDay": int(
            not ads_history_df[
                ads_history_df.get("statDay", pd.Series(dtype="object")) == reference_prev_date
            ].empty
        ),
    }

    row.update(_sum_fact_metrics(window_material_df))

    _apply_prefixed_metric_columns(row, "score", history_material_df)
    _apply_prefixed_metric_columns(
        row,
        "recent",
        _filter_by_date_window(
            history_material_df,
            start_date=recent_start_date,
            end_date=recent_end_date,
        ),
    )
    _apply_prefixed_metric_columns(
        row,
        "previous",
        _filter_by_date_window(
            history_material_df,
            start_date=previous_start_date,
            end_date=previous_end_date,
        ),
    )

    recent_active_days = sorted(
        [item for item in ads_history_df.get("statDay", pd.Series(dtype="object")).dropna().unique()]
    )[-7:]
    row["recentActiveDayCount"] = len(recent_active_days)
    recent_active_df = history_material_df[
        history_material_df["statDay"].isin(recent_active_days)
    ].copy()
    _apply_prefixed_metric_columns(row, "recentActive", recent_active_df)

    return row


def _snapshot_matches_keyword(snapshot_row: dict[str, Any], keyword: str) -> bool:
    normalized_keyword = keyword.strip().lower()
    if not normalized_keyword:
        return True

    for column in [
        "canonicalMaterialName",
        "primaryMaterialName",
        "rawMaterialNameList",
        "materialIdList",
    ]:
        value = snapshot_row.get(column)
        if value and normalized_keyword in str(value).lower():
            return True
    return False


def execute_overview_materials_query(
    engine: Engine,
    params: dict[str, Any],
) -> list[dict[str, Any]]:
    keyword = str(params.get("keyword", "") or "").strip()
    total_start = monotonic()

    material_daily_start = monotonic()
    material_daily_rows = _query_overview_materials_daily_aggregates(engine, params)
    material_daily_seconds = monotonic() - material_daily_start
    if not material_daily_rows:
        total_seconds = monotonic() - total_start
        _log_overview_materials_timings(
            material_daily_seconds=material_daily_seconds,
            material_daily_rows=0,
            material_id_seconds=0.0,
            material_id_rows=0,
            material_plan_seconds=0.0,
            material_plan_rows=0,
            snapshot_seconds=0.0,
            snapshot_rows=0,
            aggregate_seconds=0.0,
            material_count=0,
            total_seconds=total_seconds,
        )
        return []

    candidate_materials = [
        str(row["canonicalMaterialName"])
        for row in material_daily_rows
        if row.get("canonicalMaterialName")
    ]

    material_id_start = monotonic()
    material_id_map = _query_overview_material_id_counts(engine, params, candidate_materials)
    material_id_seconds = monotonic() - material_id_start

    material_plan_start = monotonic()
    material_plan_map = _query_overview_material_plan_counts(engine, params, candidate_materials)
    material_plan_seconds = monotonic() - material_plan_start

    material_delivery_start = monotonic()
    material_delivery_map = _query_overview_material_delivery_dates(
        engine,
        params=params,
        candidate_materials=candidate_materials,
    )
    material_delivery_seconds = monotonic() - material_delivery_start

    snapshot_start = monotonic()
    snapshot_map = _query_overview_material_snapshots(
        engine,
        candidate_materials=candidate_materials,
        keyword=keyword,
    )
    snapshot_seconds = monotonic() - snapshot_start

    materials: list[dict[str, Any]] = []
    window_day_count = get_window_day_count(params)
    aggregate_start = monotonic()
    for summary_row in material_daily_rows:
        canonical_material_name = str(summary_row.get("canonicalMaterialName") or "")
        snapshot_row = snapshot_map.get(canonical_material_name)
        if keyword and not snapshot_row:
            continue

        id_counts = material_id_map.get(canonical_material_name, {})
        summary_row["primaryMaterialName"] = (
            (snapshot_row or {}).get("primaryMaterialName")
            or summary_row.get("primaryMaterialName")
            or canonical_material_name
        )
        summary_row["materialIdCount"] = to_int(id_counts.get("materialIdCount"))
        summary_row["historicalMaterialIdCount"] = to_int(
            id_counts.get("historicalMaterialIdCount")
        )
        summary_row["historicalPlanCount"] = to_int(
            material_plan_map.get(canonical_material_name)
        )
        delivery_dates = material_delivery_map.get(canonical_material_name, {})
        summary_row["firstOnlineDate"] = (
            summary_row.get("firstOnlineDate")
            or delivery_dates.get("firstOnlineDate")
        )
        summary_row["lastOnlineDate"] = (
            summary_row.get("lastOnlineDate")
            or delivery_dates.get("lastOnlineDate")
        )
        summary_row["currentRoundStartDate"] = delivery_dates.get("currentRoundStartDate")
        lifecycle = derive_lifecycle(
            summary_row,
            reference_date=str(params["reference_date"]),
            reference_prev_date=str(params["reference_prev_date"]),
            window_day_count=window_day_count,
        )
        materials.append(_build_material_response(summary_row, lifecycle))

    aggregate_seconds = monotonic() - aggregate_start
    total_seconds = monotonic() - total_start
    _log_overview_materials_timings(
        material_daily_seconds=material_daily_seconds,
        material_daily_rows=len(material_daily_rows),
        material_id_seconds=material_id_seconds,
        material_id_rows=len(material_id_map),
        material_plan_seconds=material_plan_seconds,
        material_plan_rows=len(material_plan_map),
        snapshot_seconds=snapshot_seconds + material_delivery_seconds,
        snapshot_rows=len(snapshot_map),
        aggregate_seconds=aggregate_seconds,
        material_count=len(materials),
        total_seconds=total_seconds,
    )

    return materials


def build_material_detail_rows(
    rows: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    details: list[dict[str, Any]] = []
    for row in rows:
        metrics = derive_material_metrics(row)
        details.append(
            {
                "materialId": row["materialId"] or "",
                "spend": metrics["spend"],
                "impressions": to_int(row["impressions"]),
                "clicks": to_int(row["clicks"]),
                "cpm": metrics["cpm"],
                "threeSecondRate": metrics["threeSecondRate"],
                "ctr": metrics["ctr"],
                "conversionRate": metrics["conversionRate"],
                "messageLead": to_int(row["messageLead"]),
                "validLead": to_int(row["validLead"]),
                "duplicateLead": to_int(row["duplicateLead"]),
                "invalidLead": to_int(row["invalidLead"]),
                "profileCreate": to_int(row["profileCreate"]),
                "newCustomerVisit": to_int(row["newCustomerVisit"]),
                "newCustomerDeal": to_int(row["newCustomerDeal"]),
                "newCustomerRevenue": metrics["newCustomerRevenue"],
                "roi": metrics["roi"],
            }
        )

    return details


def build_material_trend_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    trend_rows: list[dict[str, Any]] = []
    for row in rows:
        metrics = derive_material_metrics(row)
        trend_rows.append(
            {
                "date": serialize_value(row["statDay"]),
                "spend": metrics["spend"],
                "threeSecondRate": metrics["threeSecondRate"],
                "ctr": metrics["ctr"],
                "conversionRate": metrics["conversionRate"],
                "messageLead": to_int(row["messageLead"]),
                "newCustomerDeal": to_int(row["newCustomerDeal"]),
                "roi": metrics["roi"],
            }
        )
    return trend_rows


def build_delivery_monitoring_trend_rows(
    rows: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    trend_rows: list[dict[str, Any]] = []
    for row in rows:
        metrics = derive_metric_bundle(
            spend=to_float(row["spend"]),
            impressions=to_float(row["impressions"]),
            clicks=to_float(row["clicks"]),
            fans=to_float(row["fans"]),
            play_3s=to_float(row["play3s"]),
            play_5s=to_float(row["play5s"]),
            play_50_percent=to_float(row["play50Percent"]),
            completed_play=to_float(row["completedPlay"]),
            message_entry=to_float(row["messageEntry"]),
            message_open=to_float(row["messageOpen"]),
            message_lead=to_float(row["messageLead"]),
            form_submit=to_float(row["formSubmit"]),
            group_buying_lead=to_float(row["groupBuyingLead"]),
            phone_400=to_float(row["phone400"]),
            orders=to_float(row["orders"]),
            new_lead=to_float(row["newLead"]),
            valid_lead=to_float(row["validLead"]),
            duplicate_lead=to_float(row["duplicateLead"]),
            invalid_lead=to_float(row["invalidLead"]),
            profile_create=to_float(row["profileCreate"]),
            add_v=to_float(row["addV"]),
            first_visit=to_float(row["firstVisit"]),
            repeat_visit=to_float(row["repeatVisit"]),
            first_deal=to_float(row["firstDeal"]),
            repeat_deal=to_float(row["repeatDeal"]),
            new_revenue=to_float(row["newRevenue"]),
            first_revenue=to_float(row["firstRevenue"]),
            repeat_revenue=to_float(row["repeatRevenue"]),
        )
        trend_rows.append(
            {
                "date": serialize_value(row["statDay"]),
                "spend": round(metrics["spend"], 2),
                "impressions": round(metrics["impressions"], 2),
                "clicks": round(metrics["clicks"], 2),
                "fans": round(metrics["fans"], 2),
                "cpm": round(metrics["cpm"], 6),
                "ctr": round(metrics["ctr"], 6),
                "clickCost": round(metrics["clickCost"], 6),
                "costPerFan": round(metrics["costPerFan"], 6),
                "conversionRate": round(metrics["conversionRate"], 6),
                "play3s": round(metrics["play3s"], 2),
                "threeSecondRate": round(metrics["threeSecondRate"], 6),
                "play5s": round(metrics["play5s"], 2),
                "fiveSecondRate": round(metrics["fiveSecondRate"], 6),
                "play50Percent": round(metrics["play50Percent"], 2),
                "play50Rate": round(metrics["play50Rate"], 6),
                "completedPlay": round(metrics["completedPlay"], 2),
                "completePlayRate": round(metrics["completePlayRate"], 6),
                "messageEntry": round(metrics["messageEntry"], 2),
                "messageOpen": round(metrics["messageOpen"], 2),
                "messageLead": round(metrics["messageLead"], 2),
                "formSubmit": round(metrics["formSubmit"], 2),
                "groupBuyingLead": round(metrics["groupBuyingLead"], 2),
                "phone400": round(metrics["phone400"], 2),
                "orders": round(metrics["orders"], 2),
                "entryRate": round(metrics["entryRate"], 6),
                "openRate": round(metrics["openRate"], 6),
                "leadRate": round(metrics["leadRate"], 6),
                "costPerEntry": round(metrics["costPerEntry"], 6),
                "costPerOpen": round(metrics["costPerOpen"], 6),
                "costPerPhone": round(metrics["costPerPhone"], 6),
                "totalLead": round(metrics["totalLead"], 2),
                "newLead": round(metrics["newLead"], 2),
                "validLead": round(metrics["validLead"], 2),
                "duplicateLead": round(metrics["duplicateLead"], 2),
                "invalidLead": round(metrics["invalidLead"], 2),
                "validRate": round(metrics["validRate"], 6),
                "duplicateRate": round(metrics["duplicateRate"], 6),
                "invalidRate": round(metrics["invalidRate"], 6),
                "profileCreate": round(metrics["profileCreate"], 2),
                "profileRate": round(metrics["profileRate"], 6),
                "addV": round(metrics["addV"], 2),
                "addVRate": round(metrics["addVRate"], 6),
                "firstVisit": round(metrics["firstVisit"], 2),
                "repeatVisit": round(metrics["repeatVisit"], 2),
                "totalVisit": round(metrics["totalVisit"], 2),
                "newCustomerVisit": round(metrics["newCustomerVisit"], 2),
                "firstDeal": round(metrics["firstDeal"], 2),
                "repeatDeal": round(metrics["repeatDeal"], 2),
                "totalDeal": round(metrics["totalDeal"], 2),
                "newCustomerDeal": round(metrics["newCustomerDeal"], 2),
                "firstRevenue": round(metrics["firstRevenue"], 2),
                "repeatRevenue": round(metrics["repeatRevenue"], 2),
                "totalRevenue": round(metrics["totalRevenue"], 2),
                "newCustomerRevenue": round(metrics["newCustomerRevenue"], 2),
                "newRevenue": round(metrics["newRevenue"], 2),
                "visitRate": round(metrics["visitRate"], 6),
                "dealRate": round(metrics["dealRate"], 6),
                "firstDealRate": round(metrics["firstDealRate"], 6),
                "repeatDealRate": round(metrics["repeatDealRate"], 6),
                "newCustomerDealRate": round(metrics["newCustomerDealRate"], 6),
                "costPerMessageLead": round(
                    safe_ratio(metrics["spend"], metrics["messageLead"]),
                    6,
                ),
                "costPerLead": round(metrics["leadCost"], 6),
                "costPerValidLead": round(metrics["validLeadCost"], 6),
                "profileCost": round(metrics["profileCost"], 6),
                "costPerAddV": round(metrics["costPerAddV"], 6),
                "costPerVisit": round(metrics["costPerVisit"], 6),
                "costPerDeal": round(metrics["costPerDeal"], 6),
                "dealUnitPrice": round(metrics["dealUnitPrice"], 6),
                "firstUnitPrice": round(metrics["firstUnitPrice"], 6),
                "repeatUnitPrice": round(metrics["repeatUnitPrice"], 6),
                "newCustomerUnitPrice": round(metrics["newCustomerUnitPrice"], 6),
                "roi": round(metrics["roi"], 6),
            }
        )

    return trend_rows


def has_delivery_monitoring_activity(row: dict[str, Any]) -> bool:
    return any(
        to_float(row.get(key)) > 0
        for key in (
            "spend",
            "impressions",
            "clicks",
            "messageEntry",
            "messageOpen",
            "messageLead",
        )
    )


def resolve_delivery_monitoring_bounds(
    rows: list[dict[str, Any]],
) -> tuple[str | None, str | None, str | None]:
    if not rows:
        return None, None, None

    first_delivery_date = serialize_value(
        rows[0].get("firstDeliveryDate")
    ) or serialize_value(rows[0].get("statDay"))
    current_round_start_date = serialize_value(rows[0].get("currentRoundStartDate"))
    latest_delivery_date = serialize_value(
        rows[-1].get("latestDeliveryDate")
    ) or serialize_value(rows[-1].get("statDay"))
    if current_round_start_date:
        return first_delivery_date, current_round_start_date, latest_delivery_date

    latest_active_index: int | None = None
    for index in range(len(rows) - 1, -1, -1):
        if has_delivery_monitoring_activity(rows[index]):
            latest_active_index = index
            break

    if latest_active_index is None:
        return first_delivery_date, None, latest_delivery_date

    round_start_index = latest_active_index
    while (
        round_start_index > 0
        and has_delivery_monitoring_activity(rows[round_start_index - 1])
    ):
        round_start_index -= 1

    return (
        first_delivery_date,
        serialize_value(rows[round_start_index]["statDay"]),
        latest_delivery_date,
    )


def build_delivery_monitoring_payload(rows: list[dict[str, Any]]) -> dict[str, Any]:
    first_delivery_date, current_round_start_date, latest_delivery_date = (
        resolve_delivery_monitoring_bounds(rows)
    )
    trend_rows = build_delivery_monitoring_trend_rows(rows)

    return {
        "firstDeliveryDate": first_delivery_date,
        "latestDeliveryDate": latest_delivery_date,
        "currentRoundStartDate": current_round_start_date,
        "defaultDays": DELIVERY_MONITORING_DEFAULT_DAYS,
        "maxLookbackDays": len(trend_rows),
        "trend": trend_rows,
    }


def build_delivery_monitoring_plan_detail_payload(
    rows: list[dict[str, Any]],
    detail_date: str,
) -> dict[str, Any]:
    plans: list[dict[str, Any]] = []
    total_spend = 0.0
    total_previous_spend = 0.0
    counted_plan_identifiers: set[str] = set()
    active_plan_identifiers: set[str] = set()

    for row in rows:
        metrics = derive_metric_bundle(
            spend=to_float(row["spend"]),
            impressions=to_float(row["impressions"]),
            clicks=to_float(row["clicks"]),
            fans=0.0,
            play_3s=0.0,
            play_5s=0.0,
            play_50_percent=0.0,
            completed_play=0.0,
            message_entry=to_float(row["messageEntry"]),
            message_open=to_float(row["messageOpen"]),
            message_lead=to_float(row["messageLead"]),
            form_submit=0.0,
            group_buying_lead=0.0,
            phone_400=0.0,
            orders=0.0,
            new_lead=to_float(row["newLead"]),
            valid_lead=to_float(row["validLead"]),
            duplicate_lead=to_float(row["oldLead"]),
            invalid_lead=to_float(row["invalidLead"]),
            profile_create=0.0,
            add_v=0.0,
            first_visit=0.0,
            repeat_visit=0.0,
            first_deal=0.0,
            repeat_deal=0.0,
            new_revenue=0.0,
            first_revenue=0.0,
            repeat_revenue=0.0,
        )
        spend = metrics["spend"]
        previous_spend = to_float(row["previousSpend"])
        spend_change = to_float(row["spendChange"])
        is_main_growth_source = to_int(row["isMainGrowthSource"]) == 1
        is_main_drop_source = to_int(row["isMainDropSource"]) == 1
        has_spend = spend > 0
        stable_plan_identifier = normalize_optional_text(
            row.get(STABLE_PLAN_IDENTIFIER_COLUMN)
        )
        plan_group_identifier = (
            stable_plan_identifier
            or normalize_optional_text(row.get("planGroupKey"))
            or normalize_optional_text(row.get("planKey"))
            or normalize_optional_text(row.get("planId"))
            or normalize_optional_text(row.get("planName"))
        )
        total_spend += spend
        total_previous_spend += previous_spend
        if plan_group_identifier:
            counted_plan_identifiers.add(plan_group_identifier)
            if has_spend:
                active_plan_identifiers.add(plan_group_identifier)

        plans.append(
            {
                STABLE_PLAN_IDENTIFIER_COLUMN: stable_plan_identifier,
                "planGroupKey": row.get("planGroupKey") or row.get("planKey") or plan_group_identifier,
                "planId": row["planId"] or "",
                "planName": row["planName"] or "",
                "hasSpend": has_spend,
                "spend": round(spend, 2),
                "previousSpend": round(previous_spend, 2),
                "spendChange": round(spend_change, 2),
                "spendChangeRate": round(change_ratio(spend, previous_spend), 6),
                "impressions": round(metrics["impressions"], 2),
                "cpm": round(metrics["cpm"], 6),
                "clicks": round(metrics["clicks"], 2),
                "ctr": round(metrics["ctr"], 6),
                "messageEntry": round(metrics["messageEntry"], 2),
                "messageOpen": round(metrics["messageOpen"], 2),
                "messageLead": round(metrics["messageLead"], 2),
                "newLead": round(metrics["newLead"], 2),
                "oldLead": round(metrics["duplicateLead"], 2),
                "invalidLead": round(metrics["invalidLead"], 2),
                "validLead": round(metrics["validLead"], 2),
                "costPerOpen": round(metrics["costPerOpen"], 6),
                "costPerMessageLead": round(
                    safe_ratio(metrics["spend"], metrics["messageLead"]),
                    6,
                ),
                "costPerValidLead": round(metrics["validLeadCost"], 6),
                "isMainGrowthSource": is_main_growth_source,
                "isMainDropSource": is_main_drop_source,
            }
        )

    spend_change = total_spend - total_previous_spend
    sorted_plans = sorted(
        plans,
        key=lambda plan: (
            -to_float(plan["spend"]),
            -to_float(plan["messageLead"]),
            plan["planName"] or plan["planId"],
        ),
    )
    response_plans = [
        {
            key: value
            for key, value in plan.items()
            if key not in {
                "previousSpend",
                "spendChange",
                "spendChangeRate",
                "clicks",
                "isMainGrowthSource",
                "isMainDropSource",
                STABLE_PLAN_IDENTIFIER_COLUMN,
                "planGroupKey",
            }
        }
        for plan in sorted_plans
    ]
    plan_count = len(counted_plan_identifiers)
    active_plan_count = len(active_plan_identifiers)

    return {
        "date": detail_date,
        "summary": {
            "spend": round(total_spend, 2),
            "previousSpend": round(total_previous_spend, 2),
            "spendChange": round(spend_change, 2),
            "spendChangeRate": round(change_ratio(total_spend, total_previous_spend), 6),
            "planCount": plan_count,
            "activePlanCount": active_plan_count,
            "inactivePlanCount": max(plan_count - active_plan_count, 0),
        },
        "plans": response_plans,
    }


def _build_material_id_detail_source_rows(
    window_id_df: pd.DataFrame,
) -> list[dict[str, Any]]:
    ads_window_id_df = _filter_ads_fact_rows(window_id_df)
    if ads_window_id_df.empty:
        return []

    valid_groups = ads_window_id_df["materialIdGroup"].dropna().unique().tolist()
    scoped_df = window_id_df[window_id_df["materialIdGroup"].isin(valid_groups)].copy()
    if scoped_df.empty:
        return []

    rows: list[dict[str, Any]] = []
    for material_id_group, group_df in scoped_df.groupby("materialIdGroup", dropna=False):
        metric_totals = _sum_fact_metrics(group_df)
        material_id_value = _join_unique_fact_values(group_df.get("materialId", pd.Series(dtype="object")))
        rows.append(
            {
                "materialIdGroup": material_id_group,
                "materialId": material_id_value,
                **metric_totals,
                "newCustomerVisit": metric_totals["firstVisit"],
                "newCustomerDeal": metric_totals["firstDeal"],
                "newCustomerRevenue": metric_totals["newRevenue"],
            }
        )

    rows.sort(
        key=lambda row: (
            -to_float(row["spend"]),
            -to_float(row["impressions"]),
            row["materialId"] or "",
        )
    )
    return rows


def _build_delivery_monitoring_source_rows(
    history_material_df: pd.DataFrame,
) -> list[dict[str, Any]]:
    ads_history_df = _filter_ads_fact_rows(history_material_df)
    if ads_history_df.empty:
        return []

    valid_dates = ads_history_df["statDay"].dropna().unique().tolist()
    scoped_df = history_material_df[history_material_df["statDay"].isin(valid_dates)].copy()
    if scoped_df.empty:
        return []

    rows: list[dict[str, Any]] = []
    for stat_day, group_df in scoped_df.groupby("statDay", dropna=False):
        metric_totals = _sum_fact_metrics(group_df)
        rows.append(
            {
                "statDay": stat_day,
                **metric_totals,
            }
        )

    rows.sort(key=lambda row: row["statDay"] or date.min)
    return rows


def _build_trend_source_rows(
    history_material_df: pd.DataFrame,
    *,
    start_date: date,
    end_date: date,
) -> list[dict[str, Any]]:
    ranged_df = _filter_by_date_window(
        history_material_df,
        start_date=start_date,
        end_date=end_date,
    )
    ads_ranged_df = _filter_ads_fact_rows(ranged_df)
    if ads_ranged_df.empty:
        return []

    valid_dates = ads_ranged_df["statDay"].dropna().unique().tolist()
    scoped_df = ranged_df[ranged_df["statDay"].isin(valid_dates)].copy()

    rows: list[dict[str, Any]] = []
    for stat_day, group_df in scoped_df.groupby("statDay", dropna=False):
        metric_totals = _sum_fact_metrics(group_df)
        rows.append(
            {
                "statDay": stat_day,
                **metric_totals,
                "newCustomerDeal": metric_totals["firstDeal"],
                "newCustomerRevenue": metric_totals["newRevenue"],
            }
        )

    rows.sort(key=lambda row: row["statDay"] or date.min)
    return rows


def _build_plan_detail_rows_from_read_models(
    plan_df: pd.DataFrame,
    *,
    detail_date: date,
    previous_date: date,
) -> list[dict[str, Any]]:
    if plan_df.empty:
        return []

    current_df = _filter_by_date_window(plan_df, start_date=detail_date, end_date=detail_date)
    previous_df = _filter_by_date_window(plan_df, start_date=previous_date, end_date=previous_date)
    current_df = current_df.copy()
    previous_df = previous_df.copy()
    current_df["_planGroupKey"] = current_df.get(
        STABLE_PLAN_IDENTIFIER_COLUMN,
        pd.Series(index=current_df.index, dtype="object"),
    ).map(normalize_optional_text)
    previous_df["_planGroupKey"] = previous_df.get(
        STABLE_PLAN_IDENTIFIER_COLUMN,
        pd.Series(index=previous_df.index, dtype="object"),
    ).map(normalize_optional_text)
    current_df["_planGroupKey"] = current_df["_planGroupKey"].where(
        current_df["_planGroupKey"].notna(),
        current_df.get("planKey", pd.Series(index=current_df.index, dtype="object")).map(
            normalize_optional_text
        ),
    )
    previous_df["_planGroupKey"] = previous_df["_planGroupKey"].where(
        previous_df["_planGroupKey"].notna(),
        previous_df.get("planKey", pd.Series(index=previous_df.index, dtype="object")).map(
            normalize_optional_text
        ),
    )

    current_rows: dict[str, dict[str, Any]] = {}
    for plan_group_key, group_df in current_df.groupby("_planGroupKey", dropna=False):
        metric_totals = {column: 0.0 for column in OVERVIEW_PLAN_FACT_METRIC_COLUMNS}
        for column in OVERVIEW_PLAN_FACT_METRIC_COLUMNS:
            if column in group_df.columns:
                metric_totals[column] = float(pd.to_numeric(group_df[column], errors="coerce").fillna(0).sum())

        current_rows[str(plan_group_key)] = {
            "planGroupKey": plan_group_key,
            "planKey": _join_unique_fact_values(group_df.get("planKey", pd.Series(dtype="object"))),
            STABLE_PLAN_IDENTIFIER_COLUMN: _join_unique_fact_values(
                group_df.get(STABLE_PLAN_IDENTIFIER_COLUMN, pd.Series(dtype="object"))
            ),
            "planId": _join_unique_fact_values(group_df.get("planId", pd.Series(dtype="object"))),
            "planName": _join_unique_fact_values(group_df.get("planName", pd.Series(dtype="object"))),
            **metric_totals,
        }

    previous_rows: dict[str, dict[str, Any]] = {}
    for plan_group_key, group_df in previous_df.groupby("_planGroupKey", dropna=False):
        previous_rows[str(plan_group_key)] = {
            "planGroupKey": plan_group_key,
            "planKey": _join_unique_fact_values(group_df.get("planKey", pd.Series(dtype="object"))),
            STABLE_PLAN_IDENTIFIER_COLUMN: _join_unique_fact_values(
                group_df.get(STABLE_PLAN_IDENTIFIER_COLUMN, pd.Series(dtype="object"))
            ),
            "planId": _join_unique_fact_values(group_df.get("planId", pd.Series(dtype="object"))),
            "planName": _join_unique_fact_values(group_df.get("planName", pd.Series(dtype="object"))),
            "spend": float(
                pd.to_numeric(group_df.get("spend", pd.Series(dtype="float64")), errors="coerce")
                .fillna(0)
                .sum()
            ),
        }

    all_plan_keys = list(dict.fromkeys([*current_rows.keys(), *previous_rows.keys()]))
    rows: list[dict[str, Any]] = []
    for plan_key in all_plan_keys:
        current_row = current_rows.get(plan_key, {})
        previous_row = previous_rows.get(plan_key, {})
        spend = to_float(current_row.get("spend"))
        previous_spend = to_float(previous_row.get("spend"))
        rows.append(
            {
                "planGroupKey": current_row.get("planGroupKey")
                or previous_row.get("planGroupKey", plan_key),
                "planKey": current_row.get("planKey") or previous_row.get("planKey", plan_key),
                STABLE_PLAN_IDENTIFIER_COLUMN: current_row.get(
                    STABLE_PLAN_IDENTIFIER_COLUMN
                )
                or previous_row.get(STABLE_PLAN_IDENTIFIER_COLUMN),
                "planId": current_row.get("planId") or previous_row.get("planId"),
                "planName": current_row.get("planName") or previous_row.get("planName"),
                "spend": spend,
                "previousSpend": previous_spend,
                "spendChange": spend - previous_spend,
                "impressions": to_float(current_row.get("impressions")),
                "clicks": to_float(current_row.get("clicks")),
                "messageEntry": to_float(current_row.get("messageEntry")),
                "messageOpen": to_float(current_row.get("messageOpen")),
                "messageLead": to_float(current_row.get("messageLead")),
                "newLead": to_float(current_row.get("newLead")),
                "oldLead": to_float(current_row.get("oldLead")),
                "invalidLead": to_float(current_row.get("invalidLead")),
                "validLead": to_float(current_row.get("validLead")),
            }
        )

    growth_sorted = sorted(
        rows,
        key=lambda row: (
            -max(to_float(row["spend"]) - to_float(row["previousSpend"]), 0.0),
            -to_float(row["spend"]),
            (row["planName"] or row["planId"] or row["planKey"] or ""),
        ),
    )
    drop_sorted = sorted(
        rows,
        key=lambda row: (
            -max(to_float(row["previousSpend"]) - to_float(row["spend"]), 0.0),
            -to_float(row["spend"]),
            (row["planName"] or row["planId"] or row["planKey"] or ""),
        ),
    )
    growth_rank_map = {str(row["planGroupKey"]): index + 1 for index, row in enumerate(growth_sorted)}
    drop_rank_map = {str(row["planGroupKey"]): index + 1 for index, row in enumerate(drop_sorted)}

    for row in rows:
        spend_growth = max(to_float(row["spend"]) - to_float(row["previousSpend"]), 0.0)
        spend_drop = max(to_float(row["previousSpend"]) - to_float(row["spend"]), 0.0)
        row["isMainGrowthSource"] = int(
            spend_growth > 0 and growth_rank_map.get(str(row["planGroupKey"]), 99) <= 3
        )
        row["isMainDropSource"] = int(
            spend_drop > 0 and drop_rank_map.get(str(row["planGroupKey"]), 99) <= 3
        )

    return rows


def execute_overview_material_detail_query(
    engine: Engine,
    params: dict[str, Any],
) -> dict[str, Any]:
    canonical_material_name = str(params["canonical_material_name"])
    start_date = parse_iso_date(str(params["start_date"]), "startDate")
    end_date = parse_iso_date(str(params["end_date"]), "endDate")
    previous_start_date = parse_iso_date(str(params["previous_start_date"]), "previousStartDate")
    recent_end_date = parse_iso_date(str(params["recent_end_date"]), "recentEndDate")

    history_material_df = _load_overview_read_model_dataframe(
        engine,
        PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
        canonical_material_name=canonical_material_name,
    )
    history_id_df = _load_overview_read_model_dataframe(
        engine,
        PAGE_OVERVIEW_MATERIAL_ID_DAILY_FACT_TABLE,
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
        canonical_material_name=canonical_material_name,
    )
    history_plan_df = _load_overview_read_model_dataframe(
        engine,
        PAGE_OVERVIEW_MATERIAL_PLAN_DAILY_FACT_TABLE,
        selected_type=str(params["selected_type"]),
        selected_module=str(params["selected_module"]),
        canonical_material_name=canonical_material_name,
    )
    snapshot_df = _load_overview_snapshot_dataframe(
        engine,
        canonical_material_name=canonical_material_name,
    )

    window_material_df = _filter_by_date_window(
        history_material_df,
        start_date=start_date,
        end_date=end_date,
    )
    if _filter_ads_fact_rows(window_material_df).empty:
        raise OverviewDataUnavailableError(
            OVERVIEW_MESSAGE_MATERIAL_DETAIL_UNAVAILABLE,
            error_code="OVERVIEW_MATERIAL_NOT_FOUND",
            status_code=404,
            details={"canonicalMaterialName": params["canonical_material_name"]},
        )

    window_id_df = _filter_by_date_window(
        history_id_df,
        start_date=start_date,
        end_date=end_date,
    )
    snapshot_row = snapshot_df.to_dict("records")[0] if not snapshot_df.empty else None

    summary_row = _build_material_summary_row_from_read_models(
        canonical_material_name=canonical_material_name,
        history_material_df=history_material_df,
        window_material_df=window_material_df,
        history_id_df=history_id_df,
        window_id_df=window_id_df,
        history_plan_df=history_plan_df,
        snapshot_row=snapshot_row,
        params=params,
    )

    lifecycle = derive_lifecycle(
        summary_row,
        reference_date=str(params["reference_date"]),
        reference_prev_date=str(params["reference_prev_date"]),
        window_day_count=get_window_day_count(params),
    )

    canonical_material_name = summary_row["canonicalMaterialName"] or canonical_material_name
    delivery_monitoring_rows = _build_delivery_monitoring_source_rows(history_material_df)
    trend_rows = _build_trend_source_rows(
        history_material_df,
        start_date=previous_start_date,
        end_date=recent_end_date,
    )
    detail_rows = _build_material_id_detail_source_rows(window_id_df)

    return {
        "canonicalMaterialName": canonical_material_name,
        "primaryMaterialName": summary_row["primaryMaterialName"] or canonical_material_name,
        "materialIdCount": to_int(summary_row["materialIdCount"]),
        "typeName": summary_row["typeName"],
        "moduleName": summary_row["moduleName"],
        "firstOnlineDate": serialize_value(summary_row["firstOnlineDate"]),
        "lastOnlineDate": serialize_value(summary_row["lastOnlineDate"]),
        "actualOnlineDays": lifecycle["actualOnlineDays"],
        "historicalPlanCount": lifecycle["historicalPlanCount"],
        "historicalMaterialIdCount": lifecycle["historicalMaterialIdCount"],
        "historicalSummary": lifecycle["historicalSummary"],
        "deliveryMonitoring": build_delivery_monitoring_payload(delivery_monitoring_rows),
        "historicalComparison": lifecycle["historicalComparison"],
        "diagnosis": lifecycle["diagnosis"],
        "status": lifecycle["status"],
        "statusReason": lifecycle["statusReason"],
        "tag": lifecycle["tag"],
        "tagHoverReason": lifecycle["tagHoverReason"],
        "tagReasonSummary": lifecycle["tagReasonSummary"],
        "tagReasonDetails": lifecycle["tagReasonDetails"],
        "resultReasonDetails": lifecycle["resultReasonDetails"],
        "causeReasonDetails": lifecycle["causeReasonDetails"],
        "diagnosisSummary": lifecycle["diagnosisSummary"],
        "decisionAction": lifecycle["decisionAction"],
        "decisionConclusion": lifecycle["decisionConclusion"],
        "evaluationStage": lifecycle["evaluationStage"],
        "frontlineScore": lifecycle["frontlineScore"],
        "scaleScore": lifecycle["scaleScore"],
        "finalScore": lifecycle["finalScore"],
        "scoreSummary": lifecycle["scoreSummary"],
        "scoreRuleNotes": lifecycle["scoreRuleNotes"],
        "scoreBreakdown": lifecycle["scoreBreakdown"],
        "frontlineScoreBreakdown": lifecycle["frontlineScoreBreakdown"],
        "scaleScoreBreakdown": lifecycle["scaleScoreBreakdown"],
        "scoreHighlights": lifecycle["scoreHighlights"],
        "scoreRisks": lifecycle["scoreRisks"],
        "offlineWindowEvaluationStage": lifecycle["offlineWindowEvaluationStage"],
        "offlineWindowFinalScore": lifecycle["offlineWindowFinalScore"],
        "offlineWindowScoreSummary": lifecycle["offlineWindowScoreSummary"],
        "offlineWindowScoreRuleNotes": lifecycle["offlineWindowScoreRuleNotes"],
        "offlineWindowScoreBreakdown": lifecycle["offlineWindowScoreBreakdown"],
        "offlineWindowDays": lifecycle["offlineWindowDays"],
        "spend": lifecycle["spend"],
        "impressions": to_int(summary_row["impressions"]),
        "messageEntry": to_int(summary_row["messageEntry"]),
        "cpm": lifecycle["cpm"],
        "threeSecondRate": lifecycle["threeSecondRate"],
        "play5s": to_int(summary_row["play5s"]),
        "play50Percent": to_int(summary_row["play50Percent"]),
        "completePlayRate": lifecycle["completePlayRate"],
        "ctr": lifecycle["ctr"],
        "conversionRate": lifecycle["conversionRate"],
        "entryRate": lifecycle["entryRate"],
        "openRate": lifecycle["openRate"],
        "messageOpen": to_int(summary_row["messageOpen"]),
        "messageLead": to_int(summary_row["messageLead"]),
        "totalLead": lifecycle["totalLead"],
        "newLead": to_int(summary_row["newLead"]),
        "validLead": to_int(summary_row["validLead"]),
        "duplicateLead": to_int(summary_row["duplicateLead"]),
        "invalidLead": to_int(summary_row["invalidLead"]),
        "profileCreate": to_int(summary_row["profileCreate"]),
        "addV": to_int(summary_row["addV"]),
        "firstVisit": to_int(summary_row["firstVisit"]),
        "repeatVisit": to_int(summary_row["repeatVisit"]),
        "firstDeal": to_int(summary_row["firstDeal"]),
        "repeatDeal": to_int(summary_row["repeatDeal"]),
        "firstRevenue": lifecycle["firstRevenue"],
        "repeatRevenue": lifecycle["repeatRevenue"],
        "newRevenue": lifecycle["newRevenue"],
        "newCustomerVisit": lifecycle["newCustomerVisit"],
        "newCustomerDeal": lifecycle["newCustomerDeal"],
        "newCustomerRevenue": lifecycle["newCustomerRevenue"],
        "dealUnitPrice": lifecycle["dealUnitPrice"],
        "leadRate": lifecycle["leadRate"],
        "validRate": lifecycle["validRate"],
        "invalidRate": lifecycle["invalidRate"],
        "addVRate": lifecycle["addVRate"],
        "duplicateRate": lifecycle["duplicateRate"],
        "visitRate": lifecycle["visitRate"],
        "dealRate": lifecycle["dealRate"],
        "clickCost": lifecycle["clickCost"],
        "costPerLead": lifecycle["leadCost"],
        "costPerValidLead": lifecycle["validLeadCost"],
        "profileCost": lifecycle["profileCost"],
        "costPerAddV": lifecycle["costPerAddV"],
        "costPerVisit": lifecycle["costPerVisit"],
        "costPerDeal": lifecycle["costPerDeal"],
        "roi": lifecycle["roi"],
        "comparison": lifecycle["comparison"],
        "trend": build_material_trend_rows(trend_rows),
        "materialIdDetails": build_material_detail_rows(detail_rows),
    }


def _get_overview_manual_metadata(
    engine: Engine,
    canonical_material_name: str,
) -> dict[str, str | None]:
    empty_metadata: dict[str, str | None] = {
        field_name: None for field_name in OVERVIEW_MANUAL_METADATA_FIELD_COLUMN_MAP
    }

    try:
        inspector = inspect(engine)
        existing_tables = set(inspector.get_table_names())
        if PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE not in existing_tables:
            return empty_metadata

        existing_columns = {
            str(column.get("name") or "")
            for column in inspector.get_columns(PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE)
        }
        selected_columns = [
            (
                f"`{column_name}` AS `{field_name}`"
                if column_name in existing_columns
                else f"NULL AS `{field_name}`"
            )
            for field_name, column_name in OVERVIEW_MANUAL_METADATA_FIELD_COLUMN_MAP.items()
        ]
        statement = text(
            f"""
            SELECT {", ".join(selected_columns)}
            FROM `{PAGE_MATERIAL_MANUAL_CLASSIFICATION_TABLE}`
            WHERE canonicalMaterialName = :canonicalMaterialName
            LIMIT 1
            """
        )
        with engine.connect() as connection:
            row = connection.execute(
                statement,
                {"canonicalMaterialName": canonical_material_name},
            ).mappings().first()
    except SQLAlchemyError:
        return empty_metadata

    if row is None:
        return empty_metadata

    return {
        field_name: normalize_optional_text(row.get(field_name))
        for field_name in OVERVIEW_MANUAL_METADATA_FIELD_COLUMN_MAP
    }


def _attach_overview_manual_metadata(
    engine: Engine,
    detail: dict[str, Any],
) -> dict[str, Any]:
    enriched_detail = deepcopy(detail)
    enriched_detail.update(
        _get_overview_manual_metadata(
            engine,
            canonical_material_name=str(enriched_detail.get("canonicalMaterialName") or ""),
        )
    )
    return enriched_detail


def get_table_column_names(engine: Engine, table_name: str) -> set[str]:
    inspector = inspect(engine)
    return {column["name"] for column in inspector.get_columns(table_name)}


def execute_overview_material_plan_detail_query(
    engine: Engine,
    params: dict[str, Any],
) -> dict[str, Any]:
    ads_columns = get_table_column_names(engine, ADS_TABLE)
    rows = _execute_overview_sql_mappings(
        engine,
        build_overview_material_plan_detail_query(params, ads_columns),
        params,
    )

    return build_delivery_monitoring_plan_detail_payload(
        rows,
        str(params["plan_detail_date"]),
    )


def get_overview_table_presence(engine: Engine) -> dict[str, bool]:
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    return {
        table_name: table_name in existing_tables
        for table_name in REQUIRED_OVERVIEW_TABLES
    }


def ensure_overview_tables_available(engine: Engine) -> None:
    table_presence = get_overview_table_presence(engine)
    missing_tables = [
        table_name for table_name, exists in table_presence.items() if not exists
    ]
    if not missing_tables:
        return

    raise OverviewDataUnavailableError(
        OVERVIEW_MESSAGE_READ_MODEL_NOT_READY,
        error_code="MISSING_OVERVIEW_READ_MODELS",
        details={"missingTables": missing_tables},
    )


def get_overview_materials(
    engine: Engine,
    start_date: str,
    end_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    keyword: str | None = None,
    reference_date: str | None = None,
) -> list[dict[str, Any]]:
    _, _, _, params = build_overview_query_params(
        start_date=start_date,
        end_date=end_date,
        selected_type=selected_type,
        selected_module=selected_module,
        keyword=keyword,
        reference_date=reference_date,
    )

    ensure_overview_tables_available(engine)
    read_model_version = get_overview_read_model_version(engine)
    cache_key = build_overview_materials_cache_key(params, read_model_version)
    cached_materials = get_cached_overview_materials(cache_key)
    if cached_materials is not None:
        return cached_materials

    materials = execute_overview_materials_query(engine, params)
    set_cached_overview_materials(cache_key, materials)
    return materials


def get_overview_material_detail(
    engine: Engine,
    start_date: str,
    end_date: str,
    canonical_material_name: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    reference_date: str | None = None,
) -> dict[str, Any]:
    params = build_overview_material_detail_params(
        start_date=start_date,
        end_date=end_date,
        canonical_material_name=canonical_material_name,
        selected_type=selected_type,
        selected_module=selected_module,
        reference_date=reference_date,
    )

    ensure_overview_tables_available(engine)
    read_model_version = get_overview_read_model_version(engine)
    cache_key = build_overview_material_detail_cache_key(params, read_model_version)
    cached_detail = get_cached_overview_material_detail(cache_key)
    if cached_detail is not None:
        return _attach_overview_manual_metadata(engine, cached_detail)

    detail = execute_overview_material_detail_query(engine, params)
    set_cached_overview_material_detail(cache_key, detail)
    return _attach_overview_manual_metadata(engine, detail)


def get_overview_material_plan_detail(
    engine: Engine,
    start_date: str,
    end_date: str,
    canonical_material_name: str,
    delivery_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    reference_date: str | None = None,
) -> dict[str, Any]:
    params = build_overview_material_plan_detail_params(
        start_date=start_date,
        end_date=end_date,
        canonical_material_name=canonical_material_name,
        delivery_date=delivery_date,
        selected_type=selected_type,
        selected_module=selected_module,
        reference_date=reference_date,
    )

    ensure_overview_tables_available(engine)
    return execute_overview_material_plan_detail_query(engine, params)


def build_overview_debug(
    engine: Engine,
    start_date: str,
    end_date: str,
    selected_type: str = ALL_DIMENSION_VALUE,
    selected_module: str = ALL_DIMENSION_VALUE,
    keyword: str | None = None,
    reference_date: str | None = None,
) -> dict[str, Any]:
    start, end, reference, params = build_overview_query_params(
        start_date=start_date,
        end_date=end_date,
        selected_type=selected_type,
        selected_module=selected_module,
        keyword=keyword,
        reference_date=reference_date,
    )
    table_presence = get_overview_table_presence(engine)
    missing_tables = [
        table_name for table_name, exists in table_presence.items() if not exists
    ]

    debug_payload: dict[str, Any] = {
        "requiredTables": list(REQUIRED_OVERVIEW_TABLES),
        "missingTables": missing_tables,
        "tableStats": {
            table_name: {"exists": exists}
            for table_name, exists in table_presence.items()
        },
        "filters": {
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "judgmentDate": reference.isoformat(),
            "referenceDate": reference.isoformat(),
            "selectedType": params["selected_type"],
            "selectedModule": params["selected_module"],
            "keyword": params["keyword"],
        },
        "filterWindow": {
            "filteredMaterialFactRows": 0,
            "materialGroupCount": 0,
            "materialRows": 0,
            "hitRecords": False,
        },
        "queryCheck": {
            "status": "not_run",
        },
    }

    try:
        with engine.connect() as conn:
            for table_name in REQUIRED_OVERVIEW_TABLES:
                if not table_presence[table_name]:
                    continue

                table_stats = conn.execute(
                    text(f"SELECT COUNT(*) AS rowCount FROM {table_name}")
                ).mappings().one()
                debug_payload["tableStats"][table_name].update(
                    {
                        "rowCount": to_int(table_stats["rowCount"]),
                    }
                )
    except SQLAlchemyError as exc:
        debug_payload["queryCheck"] = {
            "status": "failed",
            "errorCode": "OVERVIEW_SQL_QUERY_FAILED",
            "message": f"SQL query failed: {serialize_exception(exc)}",
            "details": {"databaseError": serialize_exception(exc)},
        }
        return debug_payload

    if missing_tables:
        debug_payload["queryCheck"] = {
            "status": "blocked",
            "message": "overview query blocked by missing read-model tables.",
        }
        return debug_payload

    try:
        material_daily_df = _load_overview_read_model_dataframe(
            engine,
            PAGE_OVERVIEW_MATERIAL_DAILY_FACT_TABLE,
            selected_type=params["selected_type"],
            selected_module=params["selected_module"],
        )
        filtered_window_df = _filter_by_date_window(
            material_daily_df,
            start_date=start,
            end_date=end,
        )
        filtered_ads_df = _filter_ads_fact_rows(filtered_window_df)
        materials = execute_overview_materials_query(engine, params)
    except OverviewDataUnavailableError as exc:
        debug_payload["queryCheck"] = {
            "status": "failed",
            "errorCode": exc.error_code,
            "message": str(exc),
            "details": exc.details,
        }
        return debug_payload

    debug_payload["filterWindow"].update(
        {
            "filteredMaterialFactRows": int(len(filtered_window_df)),
            "materialRows": len(materials),
            "materialGroupCount": int(filtered_ads_df["canonicalMaterialName"].nunique())
            if not filtered_ads_df.empty
            else 0,
            "hitRecords": len(materials) > 0,
        }
    )
    debug_payload["queryCheck"] = {
        "status": "ok",
        "message": "overview query succeeded.",
    }
    debug_payload["sampleMaterials"] = materials[:3]
    return debug_payload
