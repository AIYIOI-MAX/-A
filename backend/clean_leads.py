# backend/clean_leads.py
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
        normalize_wechat,
        read_table,
        safe_refresh_table,
        split_lead_tag_flags,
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
        normalize_wechat,
        read_table,
        safe_refresh_table,
        split_lead_tag_flags,
        validate_dataframe_columns_against_table,
    )

SOURCE_TABLE = "ods_leads"
TARGET_TABLE = "leads_clean_detail"

# 当前阶段说明：
# - 线索 -> 建档匹配在代码实现中只启用两层：
#   1. phone
#   2. wechat
# - 第三层 channel_name 兜底匹配因当前源表条件不足，暂时关闭。
# - 因此本文件不再为 channel_name 匹配做兼容准备。

REQUIRED_SOURCE_COLUMNS: List[str] = [
    "id",
    "lead_id",
    "customer_name",
    "phone",
    "wechat",
    "lead_tag",
    "lead_created_at",
    "latest_lead_submit_at",
    "lead_updated_at",
    "lead_assigned_at",
    "latest_call_at",
    "ad_id",
    "advertiser_id",
    "ad_plan_id",
    "content_id",
    "video_id",
    "image_text_id",
    "ad_name",
    "creative_name",
    "call_status",
    "lead_stage",
    "assignment_status",
    "conversion_status",
    "traffic_type",
    "interaction_scene",
    "component_type",
    "traffic_entry",
    "lead_page",
    "lead_situation",
]


def _load_source(engine: Engine) -> pd.DataFrame:
    df = read_table(
        engine=engine,
        table_name=SOURCE_TABLE,
        cast_to_text_columns=[
            "lead_id",
            "advertiser_id",
            "ad_id",
            "ad_plan_id",
            "content_id",
            "video_id",
            "image_text_id",
        ],
    )
    df = ensure_columns(df, REQUIRED_SOURCE_COLUMNS)
    return df


def _build_standard_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 技术行标识，方便后续排错
    result["lead_source_row_id"] = result["id"]

    # 核心标准化字段
    result["lead_id"] = result["lead_id"].apply(normalize_identifier_text)
    result["advertiser_id"] = result["advertiser_id"].apply(normalize_identifier_text)
    result["ad_id"] = result["ad_id"].apply(normalize_identifier_text)
    result["ad_plan_id"] = result["ad_plan_id"].apply(normalize_identifier_text)
    result["content_id"] = result["content_id"].apply(normalize_identifier_text)
    result["video_id"] = result["video_id"].apply(normalize_identifier_text)
    result["image_text_id"] = result["image_text_id"].apply(normalize_identifier_text)

    result["lead_id_std"] = result["lead_id"].apply(normalize_id)
    result["phone_std"] = result["phone"].apply(normalize_phone)
    result["wechat_std"] = result["wechat"].apply(normalize_wechat)

    result["ad_id_std"] = result["ad_id"].apply(normalize_id)
    result["advertiser_id_std"] = result["advertiser_id"].apply(normalize_id)
    result["ad_plan_id_std"] = result["ad_plan_id"].apply(normalize_id)
    result["content_id_std"] = result["content_id"].apply(normalize_id)
    result["video_id_std"] = result["video_id"].apply(normalize_id)
    result["image_text_id_std"] = result["image_text_id"].apply(normalize_id)

    # 时间字段标准化
    result["lead_created_at_std"] = normalize_datetime_series(result["lead_created_at"])
    result["latest_lead_submit_at_std"] = normalize_datetime_series(result["latest_lead_submit_at"])
    result["lead_updated_at_std"] = normalize_datetime_series(result["lead_updated_at"])
    result["lead_assigned_at_std"] = normalize_datetime_series(result["lead_assigned_at"])
    result["latest_call_at_std"] = normalize_datetime_series(result["latest_call_at"])

    result["lead_date_std"] = result["lead_created_at_std"].dt.date

    # 来源文本字段标准化（用于归因与排错，不用于当前匹配）
    result["creative_name_std"] = result["creative_name"].apply(normalize_text)
    result["ad_name_std"] = result["ad_name"].apply(normalize_text)

    return result


def _split_lead_tag_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()
    tag_flags_df = result["lead_tag"].apply(split_lead_tag_flags).apply(pd.Series)
    result = pd.concat([result, tag_flags_df], axis=1)
    return result


def _attach_type_name(df: pd.DataFrame, engine: Engine, logger) -> pd.DataFrame:
    result = df.copy()
    result["type_name"] = map_type_name_from_ads_delivery(
        series=result["lead_situation"],
        engine=engine,
        logger=logger,
        source_column_name="lead_situation",
    )
    return insert_column_before(result, column_name="type_name", before_column="lead_situation")


def _build_status_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 当前实际启用的匹配桥只有 phone / wechat
    result["has_phone_bridge_flag"] = result["phone_std"].notna()
    result["has_wechat_bridge_flag"] = result["wechat_std"].notna()

    result["can_match_profile_flag"] = (
        result["has_phone_bridge_flag"]
        | result["has_wechat_bridge_flag"]
    )

    result["match_capability_status"] = result["can_match_profile_flag"].apply(
        lambda x: "MATCHABLE" if bool(x) else "NO_MATCHABLE_BRIDGE"
    )

    # 来源桥可用性（归因能力）
    result["has_ad_bridge_flag"] = result["ad_id_std"].notna()
    result["has_creative_bridge_flag"] = result["creative_name_std"].notna()
    result["has_any_attribution_bridge_flag"] = (
        result["has_ad_bridge_flag"] | result["has_creative_bridge_flag"]
    )

    result["attribution_capability_status"] = result["has_any_attribution_bridge_flag"].apply(
        build_attribution_capability_status
    )

    return result


def build_leads_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_leads")

    df = _load_source(engine)
    log_dataframe_summary(logger, df, SOURCE_TABLE, {"stage": "source_loaded"})

    df = _build_standard_fields(df)
    df = _attach_type_name(df, engine=engine, logger=logger)
    df = _split_lead_tag_fields(df)
    df = _build_status_fields(df)
    df = add_audit_columns(df, source_table=SOURCE_TABLE, process_name="clean_leads")

    # 排序有助于后续匹配模块在同时间情况下更稳定
    df = df.sort_values(
        by=["lead_created_at_std", "lead_id_std"],
        ascending=[True, True],
        na_position="last",
    ).reset_index(drop=True)

    log_dataframe_summary(logger, df, TARGET_TABLE, {"stage": "clean_done"})
    return df


def save_leads_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_leads")
    df = build_leads_clean_detail(engine)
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
    save_leads_clean_detail(engine=engine)


if __name__ == "__main__":
    main()
