# backend/clean_ads_delivery.py
from __future__ import annotations

from typing import List

import pandas as pd
from sqlalchemy.engine import Engine

try:
    from .etl_utils import (
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_text,
        read_table,
        safe_refresh_table,
        validate_dataframe_columns_against_table,
    )
except ImportError:
    from etl_utils import (  # type: ignore
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        normalize_datetime_series,
        normalize_id,
        normalize_identifier_text,
        normalize_text,
        read_table,
        safe_refresh_table,
        validate_dataframe_columns_against_table,
    )

SOURCE_TABLE = "ods_ads_delivery"
TARGET_TABLE = "ads_delivery_clean_detail"

REQUIRED_SOURCE_COLUMNS: List[str] = [
    "id",
    "creative_id",
    "creative_name",
    "stat_date",
    "project_id",
    "project_name",
    "ad_id",
    "ad_name",
    "ad_type",
    "cost_amount",
    "impression_count",
    "click_count",
    "conversion_count",
    "form_submit_count",
    "group_buying_lead_count",
    "message_lead_count",
    "phone_call_count",
    "answered_call_count",
    "message_consult_count",
    "total_order_count",
    "total_order_amount",
    "like_count",
    "comment_count",
    "share_count",
    "favorite_count",
    "play_count",
    "play_3s_count",
    "play_5s_count",
    "play_50_percent_count",
    "new_fans_count",
    "profile_visit_count",
    "completed_play_count",
    "private_message_entry_count",
    "module_name",
    "type_name",
    "ownership",
]


def _load_source(engine: Engine) -> pd.DataFrame:
    df = read_table(
        engine=engine,
        table_name=SOURCE_TABLE,
        cast_to_text_columns=["creative_id", "project_id", "ad_id"],
    )
    df = ensure_columns(df, REQUIRED_SOURCE_COLUMNS)
    return df


def _build_standard_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 技术行键，方便后续归因和排错
    result["ads_delivery_source_row_id"] = result["id"]
    result["ads_delivery_row_key"] = result["id"].apply(normalize_id)

    # 核心来源桥标准化
    result["creative_id"] = result["creative_id"].apply(normalize_identifier_text)
    result["project_id"] = result["project_id"].apply(normalize_identifier_text)
    result["ad_id"] = result["ad_id"].apply(normalize_identifier_text)

    result["creative_id_std"] = result["creative_id"].apply(normalize_id)
    result["project_id_std"] = result["project_id"].apply(normalize_id)
    result["ad_id_std"] = result["ad_id"].apply(normalize_id)

    # 时间字段
    result["stat_date_std"] = normalize_datetime_series(result["stat_date"])
    result["stat_day_std"] = result["stat_date_std"].dt.date

    # 文本字段标准化（保留原值，同时给出标准值）
    result["creative_name_std"] = result["creative_name"].apply(normalize_text)
    result["project_name_std"] = result["project_name"].apply(normalize_text)
    result["ad_name_std"] = result["ad_name"].apply(normalize_text)
    result["ad_type_std"] = result["ad_type"].apply(normalize_text)
    result["module_name_std"] = result["module_name"].apply(normalize_text)
    result["type_name_std"] = result["type_name"].apply(normalize_text)
    result["ownership_std"] = result["ownership"].apply(normalize_text)

    # 数值字段标准化
    numeric_cols = [
        "cost_amount",
        "impression_count",
        "click_count",
        "conversion_count",
        "form_submit_count",
        "group_buying_lead_count",
        "message_lead_count",
        "phone_call_count",
        "answered_call_count",
        "message_consult_count",
        "total_order_count",
        "total_order_amount",
        "like_count",
        "comment_count",
        "share_count",
        "favorite_count",
        "play_count",
        "play_3s_count",
        "play_5s_count",
        "play_50_percent_count",
        "new_fans_count",
        "profile_visit_count",
        "completed_play_count",
        "private_message_entry_count",
    ]
    for col in numeric_cols:
        result[f"{col}_num"] = pd.to_numeric(result[col], errors="coerce")

    return result


def _build_status_fields(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 来源桥完整性状态
    result["has_ad_bridge_flag"] = result["ad_id_std"].notna()
    result["has_creative_bridge_flag"] = result["creative_id_std"].notna()
    result["has_project_bridge_flag"] = result["project_id_std"].notna()

    # ownership 不是核心业务分析字段，只保留状态信息
    result["ownership_status"] = result["ownership_std"].apply(
        lambda x: "OWNERSHIP_DONE" if x == "完毕" else ("OWNERSHIP_PRESENT" if pd.notna(x) else "OWNERSHIP_MISSING")
    )

    return result


def build_ads_delivery_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_ads_delivery")

    df = _load_source(engine)
    log_dataframe_summary(logger, df, SOURCE_TABLE, {"stage": "source_loaded"})

    df = _build_standard_fields(df)
    df = _build_status_fields(df)
    df = add_audit_columns(df, source_table=SOURCE_TABLE, process_name="clean_ads_delivery")

    df = df.sort_values(
        by=["stat_date_std", "ad_id_std", "creative_id_std", "ads_delivery_row_key"],
        ascending=[True, True, True, True],
        na_position="last",
    ).reset_index(drop=True)

    log_dataframe_summary(logger, df, TARGET_TABLE, {"stage": "clean_done"})
    return df


def save_ads_delivery_clean_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("clean_ads_delivery")
    df = build_ads_delivery_clean_detail(engine)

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
    save_ads_delivery_clean_detail(engine=engine)


if __name__ == "__main__":
    main()
