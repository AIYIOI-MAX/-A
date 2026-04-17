# backend/clean_visits.py
from __future__ import annotations

from typing import Any, Dict, List, Optional

import pandas as pd
from sqlalchemy.engine import Engine

try:
    from .etl_utils import (
        add_audit_columns,
        build_attribution_capability_status,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_text,
        normalize_time_series,
        read_table,
        safe_refresh_table,
        validate_dataframe_columns_against_table,
    )
except ImportError:
    from etl_utils import (  # type: ignore
        add_audit_columns,
        build_attribution_capability_status,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_text,
        normalize_time_series,
        read_table,
        safe_refresh_table,
        validate_dataframe_columns_against_table,
    )

SOURCE_TABLE = "ods_visits"
TARGET_TABLE = "visits_clean_detail"

REQUIRED_SOURCE_COLUMNS: List[str] = [
    "id",
    "visit_date",
    "customer_info",
    "customer_card_no",
    "visit_type",
    "channel_name",
    "owned_service_staff",
    "developer_name",
    "first_demand",
    "first_intent",
    "is_deal_closed",
    "received_amount",
    "department_revenue",
    "deal_project",
    "profile_created_at",
    "creative_type",
    "visit_creative",
    "visit_plan",
    "visit_region",
    "visit_cycle",
    "creative_name",
    "stat_time",
]


def _load_source(engine: Engine) -> pd.DataFrame:
    df = read_table(
        engine=engine,
        table_name=SOURCE_TABLE,
        cast_to_text_columns=[
            "customer_card_no",
            "visit_plan",
            "visit_creative",
        ],
    )
    df = ensure_columns(df, REQUIRED_SOURCE_COLUMNS)
    return df


def _normalize_visit_cycle_days(value: Any) -> Optional[int]:
    """
    已锁定规则：
    - -1 -> 0天上门
    - 0 -> 0天上门
    - 其他数字 -> 建档后 X 天上门
    """
    if value is None or pd.isna(value):
        return None

    try:
        num = int(float(value))
    except Exception:
        return None

    if num in (-1, 0):
        return 0
    return num


def _parse_visit_type_flags(value: Any) -> Dict[str, bool]:
    """
    已锁定规则：
    - 初诊 = 到院
    - 复诊 = 到院
    - 未上门 = 也算到院
    - 未上门归入初诊到院
    - 新客到院 = 未上门 + 初诊 + 复诊
    - 新客业绩 = 初诊 + 复诊 + 未上门
    - 未上门归入初诊业绩
    """
    raw = normalize_text(value)
    if raw is None:
        return {
            "is_arrived_flag": False,
            "is_first_visit_arrived_flag": False,
            "is_return_visit_arrived_flag": False,
            "is_new_customer_visit_flag": False,
            "is_first_visit_revenue_flag": False,
            "is_return_visit_revenue_flag": False,
            "is_new_customer_revenue_flag": False,
        }

    is_first_like = raw in {"初诊", "未上门"}
    is_return = raw == "复诊"
    is_arrived = raw in {"初诊", "复诊", "未上门"}
    is_new_customer_visit = raw in {"初诊", "复诊", "未上门"}
    is_new_customer_revenue = raw in {"初诊", "复诊", "未上门"}

    return {
        "is_arrived_flag": is_arrived,
        "is_first_visit_arrived_flag": is_first_like,
        "is_return_visit_arrived_flag": is_return,
        "is_new_customer_visit_flag": is_new_customer_visit,
        "is_first_visit_revenue_flag": is_first_like,
        "is_return_visit_revenue_flag": is_return,
        "is_new_customer_revenue_flag": is_new_customer_revenue,
    }


def _build_standard_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 技术行键，后续匹配和排错用
    result["visit_source_row_id"] = result["id"]
    result["visit_row_key"] = result["id"].apply(normalize_id)

    # 主桥 / 来源桥
    result["customer_card_no"] = result["customer_card_no"].apply(normalize_identifier_text)
    result["visit_plan"] = result["visit_plan"].apply(normalize_identifier_text)
    result["visit_creative"] = result["visit_creative"].apply(normalize_identifier_text)

    result["customer_card_no_std"] = result["customer_card_no"].apply(normalize_id)
    result["visit_plan_std"] = result["visit_plan"].apply(normalize_id)
    result["visit_creative_std"] = result["visit_creative"].apply(normalize_id)

    # 时间字段
    result["visit_date_std"] = normalize_datetime_series(result["visit_date"])
    result["profile_created_at_std"] = normalize_datetime_series(result["profile_created_at"])
    result["stat_time"] = normalize_time_series(result["stat_time"])
    result["stat_time_std"] = normalize_time_series(result["stat_time"])

    # 数值字段
    result["received_amount_num"] = pd.to_numeric(result["received_amount"], errors="coerce")
    result["department_revenue_num"] = pd.to_numeric(result["department_revenue"], errors="coerce")

    # 业务要求里正式业绩字段认 received_amount
    result["received_amount_std"] = result["received_amount_num"]

    # 周期标准化
    result["visit_cycle_days_std"] = result["visit_cycle"].apply(_normalize_visit_cycle_days)

    # 文本字段标准化（用于分析 / 排错 / 后续归因）
    result["visit_type_std"] = result["visit_type"].apply(normalize_text)
    result["creative_name_std"] = result["creative_name"].apply(normalize_text)
    result["channel_name_std"] = result["channel_name"].apply(lambda x: normalize_text(x, lower=True))
    result["visit_region_std"] = result["visit_region"].apply(normalize_text)

    return result


def _split_visit_type_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()
    flags_df = result["visit_type"].apply(_parse_visit_type_flags).apply(pd.Series)
    result = pd.concat([result, flags_df], axis=1)
    return result


def _build_status_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 向建档匹配能力：customer_card_no 是主桥
    result["can_match_profile_flag"] = result["customer_card_no_std"].notna()
    result["profile_match_capability_status"] = result["can_match_profile_flag"].apply(
        lambda x: "MATCHABLE_TO_PROFILE" if bool(x) else "NO_MATCHABLE_PROFILE_BRIDGE"
    )

    # 来源归因能力：visit_plan / visit_creative
    result["has_ad_attribution_bridge_flag"] = result["visit_plan_std"].notna()
    result["has_creative_attribution_bridge_flag"] = result["visit_creative_std"].notna()
    result["has_any_attribution_bridge_flag"] = (
        result["has_ad_attribution_bridge_flag"] | result["has_creative_attribution_bridge_flag"]
    )
    result["attribution_capability_status"] = result["has_any_attribution_bridge_flag"].apply(
        build_attribution_capability_status
    )

    # 金额可计算状态
    result["amount_status"] = result["received_amount_std"].apply(
        lambda x: "HAS_RECEIVED_AMOUNT" if pd.notna(x) else "NO_RECEIVED_AMOUNT"
    )

    return result


def build_visits_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_visits")

    df = _load_source(engine)
    log_dataframe_summary(logger, df, SOURCE_TABLE, {"stage": "source_loaded"})

    df = _build_standard_fields(df)
    df = _split_visit_type_fields(df)
    df = _build_status_fields(df)
    df = add_audit_columns(df, source_table=SOURCE_TABLE, process_name="clean_visits")

    df = df.sort_values(
        by=["visit_date_std", "visit_row_key"],
        ascending=[True, True],
        na_position="last",
    ).reset_index(drop=True)

    log_dataframe_summary(logger, df, TARGET_TABLE, {"stage": "clean_done"})
    return df


def save_visits_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_visits")
    df = build_visits_clean_detail(engine)

    validate_dataframe_columns_against_table(
        engine=engine,
        table_name=TARGET_TABLE,
        df=df,
        logger=logger,
        strict=True,
    )
    safe_refresh_table(df=df, engine=engine, table_name=TARGET_TABLE, logger=logger)
    logger.info("Saved table: %s", TARGET_TABLE)
    return df


def main() -> None:
    engine = get_engine_from_env()
    save_visits_clean_detail(engine=engine)


if __name__ == "__main__":
    main()
