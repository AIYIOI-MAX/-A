# backend/clean_profiles.py
from __future__ import annotations

from typing import List

import pandas as pd
from sqlalchemy.engine import Engine

try:
    from .etl_utils import (
        add_audit_columns,
        build_attribution_capability_status,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        insert_column_before,
        log_dataframe_summary,
        map_type_name_from_ads_delivery,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_phone,
        normalize_text,
        normalize_time_series,
        normalize_wechat,
        parse_has_wechat_flag,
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
        insert_column_before,
        log_dataframe_summary,
        map_type_name_from_ads_delivery,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_phone,
        normalize_text,
        normalize_time_series,
        normalize_wechat,
        parse_has_wechat_flag,
        read_table,
        safe_refresh_table,
        validate_dataframe_columns_against_table,
    )

SOURCE_TABLE = "ods_profiles"
TARGET_TABLE = "profiles_clean_detail"

# 当前阶段说明：
# - 向前匹配线索的实际启用桥只保留：
#   1. mobile_phone_std
#   2. wechat_id_std
# - channel_name 当前仅保留原值 / 标准值用于后续分析与排错，
#   不参与本轮第一批匹配实现。

REQUIRED_SOURCE_COLUMNS: List[str] = [
    "id",
    "customer_info",
    "card_no",
    "channel_name",
    "developer_name",
    "first_demand",
    "first_intent",
    "profile_creator",
    "profile_created_at",
    "ad_type",
    "is_valid",
    "wechat_id",
    "mobile_phone",
    "creative_source",
    "plan_source",
    "traffic_source",
    "time_slot",
    "region_name",
    "wechat_name",
    "source_creative",
    "lead_time_slot",
    "stat_time",
]


def _load_source(engine: Engine) -> pd.DataFrame:
    df = read_table(
        engine=engine,
        table_name=SOURCE_TABLE,
        cast_to_text_columns=[
            "card_no",
            "wechat_id",
            "creative_source",
            "plan_source",
        ],
    )
    df = ensure_columns(df, REQUIRED_SOURCE_COLUMNS)
    return df


def _build_standard_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 技术行标识，方便后续排错
    result["profile_source_row_id"] = result["id"]

    # 主桥 / 向前桥 / 来源桥
    result["card_no"] = result["card_no"].apply(normalize_identifier_text)
    result["creative_source"] = result["creative_source"].apply(normalize_identifier_text)
    result["plan_source"] = result["plan_source"].apply(normalize_identifier_text)

    result["card_no_std"] = result["card_no"].apply(normalize_id)
    result["mobile_phone_std"] = result["mobile_phone"].apply(normalize_phone)
    result["wechat_id_std"] = result["wechat_id"].apply(normalize_wechat)

    result["plan_source_std"] = result["plan_source"].apply(normalize_id)
    result["creative_source_std"] = result["creative_source"].apply(normalize_id)
    result["source_creative_std"] = result["source_creative"].apply(normalize_text)

    # channel_name 本轮不参与匹配，但保留标准值用于后续分析 / 排错 / 未来扩展
    result["channel_name_std"] = result["channel_name"].apply(lambda x: normalize_text(x, lower=True))

    # 时间字段
    result["profile_created_at_std"] = normalize_datetime_series(result["profile_created_at"])
    result["profile_date_std"] = result["profile_created_at_std"].dt.date
    result["stat_time"] = normalize_time_series(result["stat_time"])
    result["stat_time_std"] = normalize_time_series(result["stat_time"])

    return result


def _split_business_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # wechat_name 的锁死业务含义：是否加V / 是否加微
    result["has_wechat_flag"] = result["wechat_name"].apply(parse_has_wechat_flag)

    return result


def _attach_type_name(df: pd.DataFrame, engine: Engine, logger) -> pd.DataFrame:
    result = df.copy()
    result["type_name"] = map_type_name_from_ads_delivery(
        series=result["ad_type"],
        engine=engine,
        logger=logger,
        source_column_name="ad_type",
    )
    return insert_column_before(result, column_name="type_name", before_column="ad_type")


def _build_status_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 当前实际启用的向前匹配桥只有 phone / wechat
    result["can_match_lead_by_phone_flag"] = result["mobile_phone_std"].notna()
    result["can_match_lead_by_wechat_flag"] = result["wechat_id_std"].notna()

    # channel_name 当前不参与本轮匹配实现，只保留分析字段
    result["can_match_lead_by_channel_flag"] = False

    result["can_match_lead_flag"] = (
        result["can_match_lead_by_phone_flag"]
        | result["can_match_lead_by_wechat_flag"]
    )

    result["lead_match_capability_status"] = result["can_match_lead_flag"].apply(
        lambda x: "MATCHABLE_TO_LEAD" if bool(x) else "NO_MATCHABLE_LEAD_BRIDGE"
    )

    # 向后匹配到院能力：card_no 是主桥
    result["can_match_visit_flag"] = result["card_no_std"].notna()
    result["visit_match_capability_status"] = result["can_match_visit_flag"].apply(
        lambda x: "MATCHABLE_TO_VISIT" if bool(x) else "NO_MATCHABLE_VISIT_BRIDGE"
    )

    # 来源归因能力：plan_source / creative_source 是来源桥
    result["has_ad_attribution_bridge_flag"] = result["plan_source_std"].notna()
    result["has_creative_attribution_bridge_flag"] = result["creative_source_std"].notna()
    result["has_any_attribution_bridge_flag"] = (
        result["has_ad_attribution_bridge_flag"]
        | result["has_creative_attribution_bridge_flag"]
    )
    result["attribution_capability_status"] = result["has_any_attribution_bridge_flag"].apply(
        build_attribution_capability_status
    )

    # 主桥状态
    result["profile_main_bridge_status"] = result["card_no_std"].apply(
        lambda x: "HAS_CARD_NO_MAIN_BRIDGE" if pd.notna(x) else "NO_CARD_NO_MAIN_BRIDGE"
    )

    return result


def build_profiles_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_profiles")

    df = _load_source(engine)
    log_dataframe_summary(logger, df, SOURCE_TABLE, {"stage": "source_loaded"})

    df = _build_standard_fields(df)
    df = _attach_type_name(df, engine=engine, logger=logger)
    df = _split_business_fields(df)
    df = _build_status_fields(df)
    df = add_audit_columns(df, source_table=SOURCE_TABLE, process_name="clean_profiles")

    df = df.sort_values(
        by=["profile_created_at_std", "card_no_std"],
        ascending=[True, True],
        na_position="last",
    ).reset_index(drop=True)

    log_dataframe_summary(logger, df, TARGET_TABLE, {"stage": "clean_done"})
    return df


def save_profiles_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_profiles")
    df = build_profiles_clean_detail(engine)
    validate_dataframe_columns_against_table(
        engine=engine,
        table_name=TARGET_TABLE,
        df=df,
        logger=logger,
        strict=True,
    )
    safe_refresh_table(
        df=df,
        engine=engine,
        table_name=TARGET_TABLE,
        logger=logger,
        validate_schema=True,
        strict_schema=True,
    )
    logger.info("Saved table: %s", TARGET_TABLE)
    return df


def main() -> None:
    engine = get_engine_from_env()
    save_profiles_clean_detail(engine=engine)


if __name__ == "__main__":
    main()
