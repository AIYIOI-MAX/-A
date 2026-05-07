"""
公共 ETL 工具模块。

目录与导入说明：
- 本文件放在 backend/ 目录下：
    backend/etl_utils.py
- 建议同时创建一个空文件：
    backend/__init__.py

这样可以兼容两种运行方式：
1) 作为包调用：
   python -m backend.clean_leads
2) 在 backend 目录下直接运行：
   python clean_leads.py

其他模块统一建议采用：
    try:
        from .etl_utils import ...
    except ImportError:
        from etl_utils import ...
"""

from __future__ import annotations

import logging
import math
import re
from datetime import datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from time import monotonic
from typing import Any, Dict, Iterable, Optional

import numpy as np
import pandas as pd
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.types import String

try:
    from .database import get_engine as get_shared_engine
except ImportError:
    from database import get_engine as get_shared_engine  # type: ignore


STRING_IDENTIFIER_BASE_LENGTH = 64
STRING_BRIDGE_BASE_LENGTH = 255
STRING_VARCHAR_CANDIDATES = (64, 128, 255, 512, 1024, 2048)
COLUMN_METADATA_CACHE_TTL_SECONDS = 60.0

_TABLE_COLUMNS_METADATA_CACHE: dict[tuple[str, str], dict[str, Any]] = {}

EXACT_IDENTIFIER_STRING_COLUMNS = {
    "lead_id",
    "lead_id_std",
    "advertiser_id",
    "advertiser_id_std",
    "ad_id",
    "ad_id_std",
    "ad_plan_id",
    "ad_plan_id_std",
    "content_id",
    "content_id_std",
    "video_id",
    "video_id_std",
    "image_text_id",
    "image_text_id_std",
    "creative_id",
    "creative_id_std",
    "project_id",
    "project_id_std",
    "matched_lead_id",
    "matched_lead_id_std",
    "matched_lead_ad_id_raw",
    "matched_lead_ad_id_std",
    "matched_creative_id_std",
    "matched_ad_id_std",
    "matched_project_id_std",
    "matched_ads_delivery_row_key",
    "ads_delivery_row_key",
    "visit_row_key",
    "card_no",
    "card_no_std",
    "customer_card_no",
    "customer_card_no_std",
    "business_object_id",
    "plan_source",
    "plan_source_std",
    "visit_plan",
    "visit_plan_std",
    "creative_source",
    "creative_source_std",
    "visit_creative",
    "visit_creative_std",
}

EXACT_BRIDGE_STRING_COLUMNS = {
    "bridge_value_raw",
    "bridge_value_std",
}

EXACT_RAW_STRING_COLUMNS = {
    "bridge_value_raw",
    "bridge_value_std",
}


# =========================
# Logging helpers
# =========================
def get_logger(name: str = "etl") -> logging.Logger:
    """
    获取可复用 logger。
    """
    logger = logging.getLogger(name)
    if not logger.handlers:
        logger.setLevel(logging.INFO)

        handler = logging.StreamHandler()
        handler.setLevel(logging.INFO)

        formatter = logging.Formatter(
            fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)

    return logger


def log_dataframe_summary(
    logger: logging.Logger,
    df: pd.DataFrame,
    table_name: str,
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    """
    输出 DataFrame 轻量摘要，方便排错和审计。
    """
    payload = {
        "table_name": table_name,
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
    }
    if extra:
        payload.update(extra)

    logger.info("DataFrame summary: %s", payload)


def series_distribution(series: pd.Series) -> Dict[str, int]:
    """
    将单列值分布格式化为稳定、可日志输出的 dict。
    """
    if series.empty:
        return {}

    normalized = series.map(lambda value: "<NA>" if pd.isna(value) else str(value))
    counts = normalized.value_counts(dropna=False)
    return {str(key): int(value) for key, value in counts.items()}


# =========================
# DB helpers
# =========================
def get_engine_from_env(env_name: str = "DATABASE_URL") -> Engine:
    """
    从环境变量读取 SQLAlchemy 数据库连接。

    示例：
    mysql+pymysql://user:password@127.0.0.1:3306/dashboard_db?charset=utf8mb4
    """
    return get_shared_engine(env_name=env_name)


def get_engine_cache_key(engine: Engine) -> str:
    return str(engine.url)


def get_cached_table_columns_metadata(
    engine: Engine,
    table_name: str,
) -> list[dict[str, Any]]:
    cache_key = (get_engine_cache_key(engine), table_name)
    now = monotonic()
    cached = _TABLE_COLUMNS_METADATA_CACHE.get(cache_key)
    if cached and (now - float(cached["timestamp"])) < COLUMN_METADATA_CACHE_TTL_SECONDS:
        return list(cached["value"])

    inspector = inspect(engine)
    columns = inspector.get_columns(table_name)
    _TABLE_COLUMNS_METADATA_CACHE[cache_key] = {
        "timestamp": now,
        "value": list(columns),
    }
    return list(columns)


def invalidate_cached_table_columns_metadata(
    engine: Engine,
    table_name: str,
) -> None:
    cache_key = (get_engine_cache_key(engine), table_name)
    _TABLE_COLUMNS_METADATA_CACHE.pop(cache_key, None)


def is_identifier_string_column(column_name: str) -> bool:
    """
    识别必须以字符串保真的标识类字段。
    """
    column_key = column_name.lower()
    return (
        column_key in EXACT_IDENTIFIER_STRING_COLUMNS
        or column_key.endswith("_id")
        or column_key.endswith("_id_std")
        or column_key.endswith("_id_raw")
        or column_key.endswith("_row_key")
    )


def is_bridge_string_column(column_name: str) -> bool:
    """
    识别非 *_id 命名、但同样需要按字符串处理的桥接字段。
    """
    return column_name.lower() in EXACT_BRIDGE_STRING_COLUMNS


def is_raw_string_column(column_name: str) -> bool:
    """
    所有 raw 字段都需要保真为文本，不允许再被数值化。
    """
    column_key = column_name.lower()
    return column_key in EXACT_RAW_STRING_COLUMNS or column_key.endswith("_raw")


def is_string_contract_column(column_name: str) -> bool:
    """
    统一识别“读取强制 text / pandas 强制 string / 落库强制 VARCHAR”的字段。
    """
    return (
        is_identifier_string_column(column_name)
        or is_bridge_string_column(column_name)
        or is_raw_string_column(column_name)
    )


def pick_varchar_length(base_length: int, observed_max_length: int = 0) -> int:
    """
    根据字段类别和当前数据长度选择安全的 VARCHAR 长度。
    """
    required = max(int(base_length), int(observed_max_length or 0))
    for candidate in STRING_VARCHAR_CANDIDATES:
        if required <= candidate:
            return candidate
    return max(required, STRING_VARCHAR_CANDIDATES[-1])


def get_string_contract_varchar_length(column_name: str, observed_max_length: int = 0) -> int:
    """
    为字符串保真字段提供稳定的 VARCHAR 长度。
    """
    column_key = column_name.lower()
    base_length = STRING_IDENTIFIER_BASE_LENGTH
    if (
        is_raw_string_column(column_key)
        or column_key in {
            "business_object_id",
            "plan_source",
            "plan_source_std",
            "visit_plan",
            "visit_plan_std",
            "creative_source",
            "creative_source_std",
            "visit_creative",
            "visit_creative_std",
        }
    ):
        base_length = STRING_BRIDGE_BASE_LENGTH

    return pick_varchar_length(base_length=base_length, observed_max_length=observed_max_length)


def stringify_raw_text(value: Any) -> Optional[str]:
    """
    raw 字段保真输出：
    - 保留原始字符串表达
    - 避免科学计数法
    - 避免 float / Decimal 直接落库成数值类型
    """
    if value is None:
        return None

    try:
        if pd.isna(value):
            return None
    except Exception:
        pass

    if isinstance(value, (int, np.integer)):
        return str(int(value))

    if isinstance(value, Decimal):
        text_value = format(value, "f").rstrip("0").rstrip(".")
        return text_value or "0"

    if isinstance(value, (float, np.floating)):
        if math.isnan(value):
            return None
        if float(value).is_integer():
            return format(value, ".0f")
        return format(value, "f").rstrip("0").rstrip(".")

    text_value = str(value)
    if text_value.strip() == "":
        return None

    if re.fullmatch(r"[-+]?\d+(\.\d+)?[eE][+-]?\d+", text_value.strip()):
        try:
            decimal_value = Decimal(text_value.strip())
            normalized = format(decimal_value, "f").rstrip("0").rstrip(".")
            return normalized or "0"
        except InvalidOperation:
            return text_value

    return text_value


def enforce_string_contract(df: pd.DataFrame) -> pd.DataFrame:
    """
    在 pandas 层统一锁死字符串保真规则。
    """
    result = df.copy()

    for column_name in result.columns:
        if not is_string_contract_column(column_name):
            continue

        if is_identifier_string_column(column_name):
            result[column_name] = result[column_name].apply(normalize_identifier_text)
        else:
            result[column_name] = result[column_name].apply(stringify_raw_text)

        result[column_name] = result[column_name].astype("string")

    return result


def build_string_contract_dtype_map(df: pd.DataFrame) -> dict[str, String]:
    """
    为 to_sql 提供显式 VARCHAR 映射，避免目标表首次创建时被 pandas 推断成 TEXT / 数值。
    """
    dtype_map: dict[str, String] = {}

    for column_name in df.columns:
        if not is_string_contract_column(column_name):
            continue

        observed_max_length = 0
        non_null_series = df[column_name].dropna()
        if not non_null_series.empty:
            observed_max_length = int(non_null_series.astype(str).map(len).max())

        dtype_map[column_name] = String(
            length=get_string_contract_varchar_length(
                column_name=column_name,
                observed_max_length=observed_max_length,
            )
        )

    return dtype_map


def get_observed_max_text_length(series: pd.Series) -> int:
    non_null_series = series.dropna()
    if non_null_series.empty:
        return 0
    return int(non_null_series.astype(str).map(len).max())


def is_text_like_series(series: pd.Series) -> bool:
    dtype_name = str(series.dtype)
    return dtype_name in {"object", "str"} or dtype_name.startswith("string")


def is_decimal_like_value(value: Any) -> bool:
    if value is None:
        return True

    try:
        if pd.isna(value):
            return True
    except Exception:
        pass

    if isinstance(value, (int, np.integer, float, np.floating, Decimal)):
        return True

    normalized = normalize_text(value)
    if normalized is None:
        return True

    return bool(re.fullmatch(r"[-+]?\d+(\.\d+)?", normalized))


def ensure_string_contract_varchar_schema(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    logger: Optional[logging.Logger] = None,
) -> list[dict[str, Any]]:
    """
    如果结果表中的字符串保真字段不是 VARCHAR，则在写入前自动修正。
    """
    logger = logger or get_logger("etl_utils")
    inspector = inspect(engine)

    if table_name not in inspector.get_table_names():
        logger.info(
            "Target table does not exist yet, skipping pre-write VARCHAR enforcement: %s",
            table_name,
        )
        return []

    table_columns = {
        column["name"]: column for column in get_cached_table_columns_metadata(engine, table_name)
    }
    alter_statements: list[str] = []
    altered_columns: list[dict[str, Any]] = []

    for column_name in df.columns:
        if column_name not in table_columns or not is_string_contract_column(column_name):
            continue

        column_meta = table_columns[column_name]
        current_type_name = column_meta["type"].__class__.__name__.upper()
        current_length = getattr(column_meta["type"], "length", None)

        observed_max_length = 0
        non_null_series = df[column_name].dropna()
        if not non_null_series.empty:
            observed_max_length = int(non_null_series.astype(str).map(len).max())

        target_length = get_string_contract_varchar_length(
            column_name=column_name,
            observed_max_length=observed_max_length,
        )
        needs_alter = current_type_name != "VARCHAR" or (
            current_length is not None and int(current_length) < target_length
        )

        if not needs_alter:
            continue

        nullable_sql = "NULL" if bool(column_meta.get("nullable", True)) else "NOT NULL"
        alter_statements.append(
            f"MODIFY COLUMN `{column_name}` VARCHAR({target_length}) {nullable_sql}"
        )
        altered_columns.append(
            {
                "column_name": column_name,
                "from_type": str(column_meta["type"]),
                "to_type": f"VARCHAR({target_length})",
            }
        )

    if alter_statements:
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE `{table_name}` " + ", ".join(alter_statements)))
        invalidate_cached_table_columns_metadata(engine=engine, table_name=table_name)
        logger.info(
            "Enforced VARCHAR schema for string-contract columns: %s",
            {"table_name": table_name, "altered_columns": altered_columns},
        )

    return altered_columns


def ensure_dataframe_text_schema(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    logger: Optional[logging.Logger] = None,
) -> list[dict[str, Any]]:
    logger = logger or get_logger("etl_utils")
    inspector = inspect(engine)

    if table_name not in inspector.get_table_names():
        return []

    table_columns = get_table_columns_metadata_map(engine=engine, table_name=table_name)
    alter_statements: list[str] = []
    altered_columns: list[dict[str, Any]] = []

    for column_name in df.columns:
        column_meta = table_columns.get(column_name)
        if not column_meta:
            continue

        series = df[column_name]
        if not is_text_like_series(series):
            continue

        observed_max_length = get_observed_max_text_length(series)
        current_type_name = column_meta["type"].__class__.__name__.upper()
        current_length = getattr(column_meta["type"], "length", None)
        nullable_sql = "NULL" if bool(column_meta.get("nullable", True)) else "NOT NULL"

        if current_type_name == "VARCHAR":
            if current_length is None or observed_max_length <= int(current_length):
                continue

            target_length = pick_varchar_length(
                base_length=int(current_length),
                observed_max_length=observed_max_length,
            )
            alter_statements.append(
                f"MODIFY COLUMN `{column_name}` VARCHAR({target_length}) {nullable_sql}"
            )
            altered_columns.append(
                {
                    "column_name": column_name,
                    "from_type": str(column_meta["type"]),
                    "to_type": f"VARCHAR({target_length})",
                    "observed_max_length": observed_max_length,
                }
            )
            continue

        if current_type_name in {"DECIMAL", "NUMERIC", "FLOAT", "DOUBLE"}:
            non_null_series = series.dropna()
            if non_null_series.empty or all(is_decimal_like_value(value) for value in non_null_series.tolist()):
                continue

            target_length = pick_varchar_length(base_length=128, observed_max_length=observed_max_length)
            bad_samples = [repr(value) for value in non_null_series.tolist()[:5]]
            alter_statements.append(
                f"MODIFY COLUMN `{column_name}` VARCHAR({target_length}) {nullable_sql}"
            )
            altered_columns.append(
                {
                    "column_name": column_name,
                    "from_type": str(column_meta["type"]),
                    "to_type": f"VARCHAR({target_length})",
                    "observed_max_length": observed_max_length,
                    "reason": "text_values_not_compatible_with_numeric_target",
                    "sample_values": bad_samples,
                }
            )

    if alter_statements:
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE `{table_name}` " + ", ".join(alter_statements)))
        invalidate_cached_table_columns_metadata(engine=engine, table_name=table_name)
        logger.info(
            "Expanded VARCHAR columns to fit observed DataFrame text lengths: %s",
            {"table_name": table_name, "altered_columns": altered_columns},
        )

    return altered_columns


def get_table_columns_metadata_map(engine: Engine, table_name: str) -> dict[str, dict[str, Any]]:
    return {
        column["name"]: column
        for column in get_cached_table_columns_metadata(engine=engine, table_name=table_name)
    }


def normalize_mysql_integer_like_value(value: Any) -> Any:
    if value is None:
        return None

    try:
        if pd.isna(value):
            return None
    except Exception:
        pass

    if isinstance(value, (bool, np.bool_)):
        return int(value)

    if isinstance(value, (int, np.integer)):
        return int(value)

    if isinstance(value, Decimal):
        if value == value.to_integral_value():
            return int(value)
        raise ValueError(f"non-integer decimal value: {value}")

    if isinstance(value, (float, np.floating)):
        if math.isnan(value):
            return None
        if float(value).is_integer():
            return int(value)
        raise ValueError(f"non-integer float value: {value}")

    normalized = normalize_text(value, lower=True)
    if normalized is None:
        return None

    boolean_mapping = {
        "1": 1,
        "0": 0,
        "true": 1,
        "false": 0,
        "yes": 1,
        "no": 0,
        "y": 1,
        "n": 0,
        "是": 1,
        "否": 0,
        "有": 1,
        "无": 0,
        "有效": 1,
        "无效": 0,
        "已加微": 1,
        "未加微": 0,
        "已添加": 1,
        "未添加": 0,
        "可匹配": 1,
        "不可匹配": 0,
    }
    if normalized in boolean_mapping:
        return boolean_mapping[normalized]

    if re.fullmatch(r"[-+]?\d+", normalized):
        return int(normalized)

    if re.fullmatch(r"[-+]?\d+\.\d+", normalized):
        decimal_value = Decimal(normalized)
        if decimal_value == decimal_value.to_integral_value():
            return int(decimal_value)
        raise ValueError(f"non-integer decimal string value: {value}")

    raise ValueError(f"unsupported integer-like value: {value!r}")


def align_dataframe_to_target_schema(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    logger: Optional[logging.Logger] = None,
) -> pd.DataFrame:
    logger = logger or get_logger("etl_utils")
    table_columns = get_table_columns_metadata_map(engine=engine, table_name=table_name)
    result = df.copy()
    coercion_summary: list[dict[str, Any]] = []

    for column_name in result.columns:
        column_meta = table_columns.get(column_name)
        if not column_meta:
            continue

        type_name = column_meta["type"].__class__.__name__.upper()
        if type_name not in {"TINYINT", "SMALLINT", "INTEGER", "INT", "BIGINT"}:
            continue

        original_series = result[column_name]
        coerced_values = []
        bad_samples: list[str] = []

        for value in original_series.tolist():
            try:
                coerced_values.append(normalize_mysql_integer_like_value(value))
            except ValueError:
                if len(bad_samples) < 5:
                    bad_samples.append(repr(value))
                coerced_values.append(value)

        if bad_samples:
            raise ValueError(
                f"Failed to coerce integer-like column '{column_name}' for table '{table_name}'. "
                f"type={type_name}, bad_samples={bad_samples}"
            )

        result[column_name] = pd.Series(coerced_values, index=result.index, dtype="Int64")

        changed_count = int((original_series.astype("string") != result[column_name].astype("string")).fillna(False).sum())
        if changed_count:
            coercion_summary.append(
                {
                    "column_name": column_name,
                    "target_type": type_name,
                    "changed_rows": changed_count,
                }
            )

    if coercion_summary:
        logger.info(
            "Aligned DataFrame values to target schema before write: %s",
            {"table_name": table_name, "coercions": coercion_summary},
        )

    return result


def get_table_row_count(engine: Engine, table_name: str) -> int:
    with engine.connect() as conn:
        return int(conn.execute(text(f"SELECT COUNT(*) FROM `{table_name}`")).scalar() or 0)


def read_table(
    engine: Engine,
    table_name: str,
    columns: Optional[Iterable[str]] = None,
    cast_to_text_columns: Optional[Iterable[str]] = None,
) -> pd.DataFrame:
    """
    从 MySQL 读取整张表到 pandas DataFrame。
    """
    column_meta = {
        col["name"]: col for col in get_cached_table_columns_metadata(engine, table_name)
    }
    selected_columns = list(columns) if columns else list(column_meta.keys())
    cast_to_text_set = set(cast_to_text_columns or [])
    cast_to_text_set.update(
        {
            col
            for col in selected_columns
            if col in column_meta and is_string_contract_column(col)
        }
    )

    sql_columns = []
    for col in selected_columns:
        if col not in column_meta:
            continue

        col_type_name = column_meta[col]["type"].__class__.__name__.upper()
        if col in cast_to_text_set or col_type_name == "TIME":
            sql_columns.append(f"CAST(`{col}` AS CHAR) AS `{col}`")
        else:
            sql_columns.append(f"`{col}`")

    safe_cols = ", ".join(sql_columns) if sql_columns else "*"

    sql = f"SELECT {safe_cols} FROM `{table_name}`"
    df = pd.read_sql(sql, engine)
    return enforce_string_contract(df)


def get_table_columns(engine: Engine, table_name: str) -> list[str]:
    """
    读取目标表列名。
    要求目标表已由 DBA / 初始化 SQL 提前建好。
    """
    inspector = inspect(engine)
    table_names = inspector.get_table_names()

    if table_name not in table_names:
        raise ValueError(f"Target table '{table_name}' does not exist in current database.")

    columns = get_cached_table_columns_metadata(engine, table_name)
    return [col["name"] for col in columns]


def project_dataframe_to_table_columns(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    logger: Optional[logging.Logger] = None,
) -> pd.DataFrame:
    logger = logger or get_logger("etl_utils")

    target_columns = get_table_columns(engine=engine, table_name=table_name)
    target_set = set(target_columns)
    extra_in_df = [col for col in df.columns if col not in target_set]
    missing_in_df = [col for col in target_columns if col not in df.columns]
    common_columns = [col for col in target_columns if col in df.columns]

    if extra_in_df or missing_in_df:
        logger.info(
            "Projected DataFrame columns to target table before validation: %s",
            {
                "table_name": table_name,
                "dropped_extra_columns": extra_in_df,
                "missing_columns_after_projection": missing_in_df,
            },
        )

    return df[common_columns].copy()


def validate_dataframe_columns_against_table(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    logger: Optional[logging.Logger] = None,
    strict: bool = True,
) -> dict[str, list[str]]:
    """
    校验 DataFrame 字段是否与目标表字段对齐。

    返回：
    {
        "missing_in_df": [...],   # 目标表有，但 DataFrame 缺失
        "extra_in_df": [...],     # DataFrame 有，但目标表没有
        "common_columns": [...],  # 两边共有
    }

    strict=True 时：
    - 只要存在 missing_in_df 或 extra_in_df，就抛异常

    strict=False 时：
    - 只记录日志，不抛异常
    """
    logger = logger or get_logger("etl_utils")

    target_columns = get_table_columns(engine=engine, table_name=table_name)
    df_columns = list(df.columns)

    target_set = set(target_columns)
    df_set = set(df_columns)

    missing_in_df = sorted(list(target_set - df_set))
    extra_in_df = sorted(list(df_set - target_set))
    common_columns = [col for col in target_columns if col in df_set]

    payload = {
        "table_name": table_name,
        "missing_in_df": missing_in_df,
        "extra_in_df": extra_in_df,
        "common_columns": common_columns,
    }

    if missing_in_df or extra_in_df:
        logger.warning("Target table schema validation mismatch: %s", payload)
        if strict:
            raise ValueError(
                f"DataFrame columns do not match target table '{table_name}'. "
                f"missing_in_df={missing_in_df}, extra_in_df={extra_in_df}"
            )
    else:
        logger.info("Target table schema validation passed: %s", {"table_name": table_name})

    return payload


def truncate_or_delete_table(
    engine: Engine,
    table_name: str,
    logger: Optional[logging.Logger] = None,
) -> str:
    """
    安全清空目标表：
    1. 优先 TRUNCATE TABLE
    2. 如果失败，再 fallback 到 DELETE FROM

    返回：
    - "TRUNCATE"
    - "DELETE"
    """
    logger = logger or get_logger("etl_utils")

    try:
        with engine.begin() as conn:
            conn.execute(text(f"TRUNCATE TABLE `{table_name}`"))
        logger.info("Table cleared by TRUNCATE: %s", table_name)
        return "TRUNCATE"
    except Exception as truncate_error:
        logger.warning(
            "TRUNCATE failed for %s, fallback to DELETE. reason=%s",
            table_name,
            truncate_error,
        )
        with engine.begin() as conn:
            conn.execute(text(f"DELETE FROM `{table_name}`"))
        logger.info("Table cleared by DELETE: %s", table_name)
        return "DELETE"


def safe_refresh_table(
    df: pd.DataFrame,
    engine: Engine,
    table_name: str,
    logger: Optional[logging.Logger] = None,
    chunk_size: int = 5000,
    validate_schema: bool = False,
    strict_schema: bool = True,
) -> None:
    """
    安全刷新结果表，禁止使用 if_exists='replace' 破坏数据库元数据。

    流程：
    1. 可选：先校验 DataFrame 字段和目标表字段是否一致
    2. 先尝试 TRUNCATE
    3. 失败则 DELETE
    4. 再 append 写入新数据

    假设：
    - 目标表结构、主键、索引已由 DBA / SQL 初始化好
    """
    logger = logger or get_logger("etl_utils")
    df_to_write = enforce_string_contract(df)

    if validate_schema:
        validate_dataframe_columns_against_table(
            engine=engine,
            table_name=table_name,
            df=df_to_write,
            logger=logger,
            strict=strict_schema,
        )

    ensure_string_contract_varchar_schema(
        engine=engine,
        table_name=table_name,
        df=df_to_write,
        logger=logger,
    )
    ensure_dataframe_text_schema(
        engine=engine,
        table_name=table_name,
        df=df_to_write,
        logger=logger,
    )

    df_to_write = align_dataframe_to_target_schema(
        engine=engine,
        table_name=table_name,
        df=df_to_write,
        logger=logger,
    )

    clear_mode = truncate_or_delete_table(engine=engine, table_name=table_name, logger=logger)

    total_rows = int(len(df_to_write))
    batch_size = max(int(chunk_size), 1)
    total_batches = max(math.ceil(total_rows / batch_size), 1)
    write_strategy = {
        "if_exists": "append",
        "batch_writer": "explicit_batches",
        "method": None,
        "batch_size": batch_size,
        "total_rows": total_rows,
        "total_batches": total_batches,
        "clear_mode": clear_mode,
    }
    logger.info(
        "Write plan prepared: %s",
        {"table_name": table_name, **write_strategy},
    )

    if total_rows == 0:
        final_count = get_table_row_count(engine=engine, table_name=table_name)
        if final_count != 0:
            raise RuntimeError(
                f"Target table '{table_name}' expected 0 rows after empty refresh, but found {final_count}."
            )
        logger.info("Write completed: %s, rows=0", table_name)
        return

    dtype_map = build_string_contract_dtype_map(df_to_write)
    written_rows = 0

    try:
        with engine.begin() as conn:
            for batch_index, start in enumerate(range(0, total_rows, batch_size), start=1):
                batch_df = df_to_write.iloc[start : start + batch_size].copy()
                batch_row_count = int(len(batch_df))
                logger.info(
                    "Writing batch: %s",
                    {
                        "table_name": table_name,
                        "batch_index": batch_index,
                        "total_batches": total_batches,
                        "batch_rows": batch_row_count,
                        "written_rows_before_batch": written_rows,
                        "write_method": None,
                        "batch_size": batch_size,
                    },
                )
                try:
                    batch_df.to_sql(
                        name=table_name,
                        con=conn,
                        if_exists="append",
                        index=False,
                        chunksize=batch_row_count,
                        method=None,
                        dtype=dtype_map,
                    )
                except Exception as batch_error:
                    logger.exception(
                        "Batch write failed: %s",
                        {
                            "table_name": table_name,
                            "batch_index": batch_index,
                            "total_batches": total_batches,
                            "batch_rows": batch_row_count,
                            "written_rows_before_batch": written_rows,
                            "exception_type": type(batch_error).__name__,
                            "exception_summary": str(batch_error)[:1000],
                        },
                    )
                    raise

                written_rows += batch_row_count
                logger.info(
                    "Batch write succeeded: %s",
                    {
                        "table_name": table_name,
                        "batch_index": batch_index,
                        "total_batches": total_batches,
                        "batch_rows": batch_row_count,
                        "written_rows_total": written_rows,
                    },
                )
    except Exception:
        try:
            with engine.begin() as cleanup_conn:
                cleanup_conn.execute(text(f"DELETE FROM `{table_name}`"))
            logger.warning(
                "Cleared partial data after write failure: %s",
                {"table_name": table_name, "written_rows_before_failure": written_rows},
            )
        except Exception as cleanup_error:
            logger.exception(
                "Failed to clear partial data after write failure: %s",
                {
                    "table_name": table_name,
                    "written_rows_before_failure": written_rows,
                    "cleanup_exception_type": type(cleanup_error).__name__,
                    "cleanup_exception_summary": str(cleanup_error)[:1000],
                },
            )
        raise

    final_count = get_table_row_count(engine=engine, table_name=table_name)
    logger.info(
        "Write row-count verification: %s",
        {
            "table_name": table_name,
            "expected_rows": total_rows,
            "written_rows_total": written_rows,
            "table_row_count": final_count,
        },
    )
    if written_rows != total_rows or final_count != total_rows:
        try:
            with engine.begin() as cleanup_conn:
                cleanup_conn.execute(text(f"DELETE FROM `{table_name}`"))
            logger.warning(
                "Cleared table after row-count mismatch: %s",
                {
                    "table_name": table_name,
                    "expected_rows": total_rows,
                    "written_rows_total": written_rows,
                    "table_row_count": final_count,
                },
            )
        except Exception as cleanup_error:
            logger.exception(
                "Failed to clear table after row-count mismatch: %s",
                {
                    "table_name": table_name,
                    "cleanup_exception_type": type(cleanup_error).__name__,
                    "cleanup_exception_summary": str(cleanup_error)[:1000],
                },
            )
        raise RuntimeError(
            f"Row-count verification failed for table '{table_name}': "
            f"expected_rows={total_rows}, written_rows_total={written_rows}, table_row_count={final_count}"
        )

    logger.info("Write completed: %s, rows=%s", table_name, total_rows)


# =========================
# Generic helpers
# =========================
def is_blank(value: Any) -> bool:
    """
    通用空值判断：
    - None
    - NaN / NaT / pd.NA
    - 空字符串
    - 常见无意义占位值
    """
    if value is None:
        return True

    try:
        if pd.isna(value):
            return True
    except Exception:
        pass

    text_value = str(value).strip()
    return text_value == "" or text_value.lower() in {
        "none",
        "null",
        "nan",
        "nat",
        "<na>",
        "未填写",
        "未提供",
        "无",
        "-",
        "--",
    }


def normalize_text(value: Any, lower: bool = False) -> Optional[str]:
    """
    通用文本标准化：
    - 去前后空格
    - 折叠多余空白
    - 去掉不可见字符
    """
    if is_blank(value):
        return None

    text_value = str(value)
    text_value = text_value.replace("\u3000", " ")
    text_value = text_value.replace("\xa0", " ")
    text_value = re.sub(r"[\r\n\t]+", " ", text_value)
    text_value = re.sub(r"\s+", " ", text_value).strip()

    if not text_value:
        return None

    if lower:
        text_value = text_value.lower()

    return text_value


def normalize_id(value: Any) -> Optional[str]:
    """
    标准化 ID 字段为稳定字符串键。

    例如：
    - 123.0 -> "123"
    - " 00123 " -> "00123"
    """
    return normalize_identifier_text(value)


def normalize_identifier_text(value: Any) -> Optional[str]:
    """
    保真处理 ID / bridge / raw 标识字段，避免科学计数法和浮点展示污染。
    """
    if is_blank(value):
        return None

    if isinstance(value, (int, np.integer)):
        return str(int(value))

    if isinstance(value, Decimal):
        text_value = format(value, "f").rstrip("0").rstrip(".")
        return text_value or "0"

    if isinstance(value, (float, np.floating)):
        if math.isnan(value):
            return None
        if float(value).is_integer():
            return format(value, ".0f")
        return format(value, "f").rstrip("0").rstrip(".")

    text_value = normalize_text(value)
    if text_value is None:
        return None

    if re.fullmatch(r"[-+]?\d+(\.\d+)?[eE][+-]?\d+", text_value):
        try:
            decimal_value = Decimal(text_value)
            normalized = format(decimal_value, "f").rstrip("0").rstrip(".")
            return normalized or "0"
        except InvalidOperation:
            return text_value

    if re.fullmatch(r"\d+\.0+", text_value):
        return text_value.split(".")[0]

    return text_value


def normalize_phone(value: Any) -> Optional[str]:
    """
    手机号标准化：
    - 仅保留数字
    - 识别并去除明显的中国区号 86
    - 太短的号码判为不可用
    """
    if is_blank(value):
        return None

    digits = re.sub(r"\D+", "", str(value))
    if not digits:
        return None

    if digits.startswith("86") and len(digits) == 13 and digits[2] == "1":
        digits = digits[2:]

    if len(digits) < 6:
        return None

    return digits


def normalize_wechat(value: Any) -> Optional[str]:
    """
    微信字段标准化：
    - 去空格
    - 转小写
    - 去无效占位值
    """
    if is_blank(value):
        return None

    text_value = normalize_text(value, lower=True)
    if text_value is None:
        return None

    text_value = re.sub(r"\s+", "", text_value)
    if text_value in {"none", "null", "nan", "无", "未填", "未填写", "-", "--"}:
        return None

    return text_value


def normalize_datetime_value(value: Any) -> pd.Timestamp:
    """
    单个时间值标准化。
    无法解析时返回 pd.NaT。
    """
    if is_blank(value):
        return pd.NaT
    return pd.to_datetime(value, errors="coerce")


def normalize_datetime_series(series: pd.Series) -> pd.Series:
    """
    整列时间字段标准化。
    """
    return pd.to_datetime(series, errors="coerce")


def normalize_time_value(value: Any) -> Optional[str]:
    """
    将 TIME / timedelta 等值统一格式化为可读 HH:MM:SS，NULL 保持为 NULL。
    """
    if is_blank(value):
        return None

    if isinstance(value, str):
        text_value = normalize_text(value)
        if text_value is None:
            return None
        if re.fullmatch(r"\d{1,2}:\d{2}:\d{2}(\.\d+)?", text_value):
            return text_value.split(".")[0]

        datetime_value = pd.to_datetime(text_value, errors="coerce")
        if not pd.isna(datetime_value):
            return datetime_value.strftime("%H:%M:%S")

        timedelta_value = pd.to_timedelta(text_value, errors="coerce")
        if not pd.isna(timedelta_value):
            total_seconds = int(timedelta_value.total_seconds())
            hours, remainder = divmod(total_seconds, 3600)
            minutes, seconds = divmod(remainder, 60)
            return f"{hours:02d}:{minutes:02d}:{seconds:02d}"

        return text_value

    if isinstance(value, (pd.Timedelta, timedelta, np.timedelta64)):
        timedelta_value = pd.to_timedelta(value, errors="coerce")
        if pd.isna(timedelta_value):
            return None
        total_seconds = int(timedelta_value.total_seconds())
        hours, remainder = divmod(total_seconds, 3600)
        minutes, seconds = divmod(remainder, 60)
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"

    if isinstance(value, (pd.Timestamp, datetime)):
        if pd.isna(value):
            return None
        return value.strftime("%H:%M:%S")

    if isinstance(value, time):
        return value.strftime("%H:%M:%S")

    text_value = normalize_text(value)
    if text_value is None:
        return None
    return text_value


def normalize_time_series(series: pd.Series) -> pd.Series:
    """
    整列 TIME 字段标准化为可读字符串。
    """
    return series.apply(normalize_time_value)


def ensure_columns(df: pd.DataFrame, required_columns: Iterable[str]) -> pd.DataFrame:
    """
    确保 DataFrame 含有指定列。
    缺失列自动补为 pd.NA，避免源表字段波动导致程序报错。
    """
    for col in required_columns:
        if col not in df.columns:
            df[col] = pd.NA
    return df


def add_audit_columns(
    df: pd.DataFrame,
    source_table: str,
    process_name: str,
) -> pd.DataFrame:
    """
    增加轻量审计字段，方便追溯。
    """
    result = df.copy()
    now_ts = pd.Timestamp(datetime.now())
    result["etl_source_table"] = source_table
    result["etl_process_name"] = process_name
    result["etl_loaded_at"] = now_ts
    return result


def insert_column_before(
    df: pd.DataFrame,
    column_name: str,
    before_column: str,
    default_value: Any = pd.NA,
) -> pd.DataFrame:
    """
    将列稳定插入到指定列之前；若列已存在则仅调整顺序。
    """
    result = df.copy()
    if column_name not in result.columns:
        result[column_name] = default_value

    reordered_columns = [col for col in result.columns if col != column_name]
    if before_column in reordered_columns:
        insert_at = reordered_columns.index(before_column)
        reordered_columns.insert(insert_at, column_name)
    else:
        reordered_columns.append(column_name)

    return result.loc[:, reordered_columns]


def build_module_type_name_mapping(
    engine: Engine,
    logger: Optional[logging.Logger] = None,
    source_table: str = "ods_ads_delivery",
) -> dict[str, str]:
    """
    从 ods_ads_delivery 构建稳定的 module_name -> type_name 映射：
    - module_name / type_name 先做 normalize_text
    - 空值与无效值剔除
    - 同一 module 对多个 type 时，优先取出现频次最高者
    - 若频次并列，取标准化后 type_name 字典序最小者
    """
    logger = logger or get_logger("etl_utils")

    try:
        source_df = read_table(
            engine=engine,
            table_name=source_table,
            columns=["module_name", "type_name"],
            cast_to_text_columns=["module_name", "type_name"],
        )
        source_df = ensure_columns(source_df, ["module_name", "type_name"])
    except Exception as exc:
        logger.warning(
            "Failed to build module->type mapping from source table, fallback to empty mapping: %s",
            {
                "source_table": source_table,
                "exception_type": type(exc).__name__,
                "exception_summary": str(exc)[:500],
            },
        )
        return {}

    normalized_df = pd.DataFrame(
        {
            "module_name_norm": source_df["module_name"].apply(normalize_text),
            "type_name_norm": source_df["type_name"].apply(normalize_text),
        }
    )
    normalized_df = normalized_df.dropna(subset=["module_name_norm", "type_name_norm"]).reset_index(
        drop=True
    )

    if normalized_df.empty:
        logger.info(
            "Built module->type mapping: %s",
            {
                "source_table": source_table,
                "mapping_total": 0,
                "conflict_module_count": 0,
                "source_row_count": int(len(source_df)),
                "valid_pair_row_count": 0,
            },
        )
        return {}

    pair_counts = (
        normalized_df.groupby(["module_name_norm", "type_name_norm"], dropna=False)
        .size()
        .reset_index(name="pair_count")
    )
    conflict_module_count = int(
        pair_counts.groupby("module_name_norm")["type_name_norm"].nunique().gt(1).sum()
    )

    ranked_pairs = pair_counts.sort_values(
        by=["module_name_norm", "pair_count", "type_name_norm"],
        ascending=[True, False, True],
    )
    selected_pairs = ranked_pairs.drop_duplicates(subset=["module_name_norm"], keep="first")

    mapping = dict(
        zip(
            selected_pairs["module_name_norm"].tolist(),
            selected_pairs["type_name_norm"].tolist(),
        )
    )
    logger.info(
        "Built module->type mapping: %s",
        {
            "source_table": source_table,
            "mapping_total": int(len(mapping)),
            "conflict_module_count": conflict_module_count,
            "source_row_count": int(len(source_df)),
            "valid_pair_row_count": int(len(normalized_df)),
        },
    )
    return mapping


def map_type_name_from_ads_delivery(
    series: pd.Series,
    engine: Engine,
    logger: Optional[logging.Logger] = None,
    source_table: str = "ods_ads_delivery",
    source_column_name: Optional[str] = None,
) -> pd.Series:
    """
    使用 ods_ads_delivery 的稳定映射，将模块列映射为 type_name。
    找不到映射或源值为空时返回 NULL。
    """
    logger = logger or get_logger("etl_utils")
    mapping = build_module_type_name_mapping(
        engine=engine,
        logger=logger,
        source_table=source_table,
    )
    normalized_source = series.apply(normalize_text)
    mapped_series = normalized_source.map(mapping)

    mapped_count = int(mapped_series.notna().sum())
    unmapped_count = int(len(mapped_series) - mapped_count)
    logger.info(
        "Applied module->type mapping: %s",
        {
            "source_table": source_table,
            "source_column": source_column_name or getattr(series, "name", None),
            "row_count": int(len(mapped_series)),
            "mapped_count": mapped_count,
            "unmapped_count": unmapped_count,
        },
    )
    return mapped_series


# =========================
# Business tag splitters
# =========================
def split_lead_tag_flags(value: Any) -> Dict[str, bool]:
    """
    按已锁定业务规则拆 lead_tag：
    - A- = 新客
    - Y- = 有效线索
    - D- = 重单
    - E- = 无效线索
    """
    raw = normalize_text(value)
    if raw is None:
        return {
            "is_new_customer_lead": False,
            "is_valid_lead": False,
            "is_invalid_lead": False,
            "is_duplicate_lead": False,
        }

    tag_upper = raw.upper()
    invalid_keywords = (
        "\u65e0\u6548",
        "\u9a9a\u6270",
    )
    duplicate_keywords = (
        "\u91cd\u5355",
        "\u91cd\u590d\u63d0\u4ea4",
        "\u8001\u5ba2",
    )
    valid_keywords = (
        "\u6709\u6548",
        "\u6709\u610f\u5411",
    )

    is_invalid = "E-" in tag_upper or any(keyword in raw for keyword in invalid_keywords)
    is_duplicate = "D-" in tag_upper or any(keyword in raw for keyword in duplicate_keywords)
    is_valid = (
        "Y-" in tag_upper
        or (
            not is_invalid
            and any(keyword in raw for keyword in valid_keywords)
        )
    )

    return {
        "is_new_customer_lead": "A-" in tag_upper,
        "is_valid_lead": is_valid,
        "is_invalid_lead": is_invalid,
        "is_duplicate_lead": is_duplicate,
    }


def parse_has_wechat_flag(value: Any) -> Optional[bool]:
    """
    按已锁定业务含义解析 wechat_name：
    wechat_name = 是否加V / 是否加微
    """
    raw = normalize_text(value, lower=True)
    if raw is None:
        return None

    true_tokens = {
        "是", "有", "已加", "已加v", "已加微", "加v", "加微",
        "true", "yes", "y", "1"
    }
    false_tokens = {
        "否", "无", "未加", "未加v", "未加微", "没有",
        "false", "no", "n", "0"
    }

    if raw in true_tokens:
        return True
    if raw in false_tokens:
        return False

    return None


# =========================
# Status helpers
# =========================
def build_yes_no_unknown_status(
    value: Optional[bool],
    true_value: str,
    false_value: str,
    unknown_value: str = "UNKNOWN",
) -> str:
    """
    三态状态字段辅助函数。
    """
    if value is True:
        return true_value
    if value is False:
        return false_value
    return unknown_value


def build_match_capability_status(has_primary_bridge: bool, has_secondary_bridge: bool) -> str:
    """
    通用匹配能力状态函数。
    """
    if has_primary_bridge or has_secondary_bridge:
        return "MATCHABLE"
    return "NOT_MATCHABLE"


def build_attribution_capability_status(has_any_bridge: bool) -> str:
    """
    通用归因能力状态函数。
    """
    return "ATTRIBUTABLE" if has_any_bridge else "NOT_ATTRIBUTABLE"
