# backend/build_ad_attribution.py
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
        project_dataframe_to_table_columns,
        read_table,
        safe_refresh_table,
        series_distribution,
        validate_dataframe_columns_against_table,
    )
except ImportError:
    from etl_utils import (  # type: ignore
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_logger,
        log_dataframe_summary,
        project_dataframe_to_table_columns,
        read_table,
        safe_refresh_table,
        series_distribution,
        validate_dataframe_columns_against_table,
    )

ADS_TABLE = "ads_delivery_clean_detail"
LEADS_TABLE = "leads_clean_detail"
PROFILES_TABLE = "profiles_clean_detail"
VISITS_TABLE = "visits_clean_detail"
CUSTOMER_CHAIN_TABLE = "customer_chain_main_result"
TARGET_TABLE = "ad_attribution_detail"

REQUIRED_ADS_COLUMNS: List[str] = [
    "ads_delivery_source_row_id",
    "ads_delivery_row_key",
    "ad_id",
    "ad_id_std",
    "ad_name",
    "ad_name_std",
    "creative_id",
    "creative_id_std",
    "creative_name",
    "creative_name_std",
    "project_id",
    "project_id_std",
    "project_name",
    "project_name_std",
    "stat_date",
    "stat_date_std",
]

REQUIRED_LEAD_COLUMNS: List[str] = [
    "lead_source_row_id",
    "lead_id",
    "lead_id_std",
    "ad_id",
    "ad_id_std",
    "ad_name",
    "creative_name",
]

REQUIRED_PROFILE_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "plan_source",
    "plan_source_std",
    "creative_source",
    "creative_source_std",
]

REQUIRED_VISIT_COLUMNS: List[str] = [
    "visit_source_row_id",
    "visit_row_key",
    "customer_card_no",
    "customer_card_no_std",
    "visit_plan",
    "visit_plan_std",
    "visit_creative",
    "visit_creative_std",
    "visit_type",
    "visit_date",
    "visit_date_std",
    "received_amount",
    "received_amount_std",
]

REQUIRED_CHAIN_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "matched_lead_id",
    "lead_match_status",
]


def _load_inputs(engine: Engine) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    ads = read_table(engine=engine, table_name=ADS_TABLE)
    leads = read_table(engine=engine, table_name=LEADS_TABLE)
    profiles = read_table(engine=engine, table_name=PROFILES_TABLE)
    visits = read_table(engine=engine, table_name=VISITS_TABLE)
    customer_chain = read_table(engine=engine, table_name=CUSTOMER_CHAIN_TABLE)

    ads = ensure_columns(ads, REQUIRED_ADS_COLUMNS)
    leads = ensure_columns(leads, REQUIRED_LEAD_COLUMNS)
    profiles = ensure_columns(profiles, REQUIRED_PROFILE_COLUMNS)
    visits = ensure_columns(visits, REQUIRED_VISIT_COLUMNS)
    customer_chain = ensure_columns(customer_chain, REQUIRED_CHAIN_COLUMNS)

    return ads, leads, profiles, visits, customer_chain


def _build_ad_lookup(ads: pd.DataFrame) -> pd.DataFrame:
    """
    当前实现建议：
    ads_delivery_clean_detail 可能存在同一个 ad_id_std 多天多行的情况。
    为了让“每条业务记录在广告层最多保留 1 条归因结果”，
    这里先按 ad_id_std 压成唯一查找底座：
    - 同 ad_id_std 多行时，取最早 stat_date_std 的那条作为代表行
    - 同时保留 candidate_count 供排错
    """
    valid = ads[ads["ad_id_std"].notna()].copy()
    if valid.empty:
        return pd.DataFrame(
            columns=[
                "ad_id_std",
                "matched_ads_delivery_row_key",
                "matched_ads_delivery_source_row_id",
                "matched_ad_name_raw",
                "matched_creative_id_std",
                "matched_creative_name_raw",
                "matched_project_id_std",
                "matched_project_name_raw",
                "ads_lookup_candidate_count",
                "ads_lookup_has_multiple_rows_flag",
            ]
        )

    counts = (
        valid.groupby("ad_id_std", as_index=False)
        .size()
        .rename(columns={"size": "ads_lookup_candidate_count"})
    )

    chosen = valid.sort_values(
        by=["ad_id_std", "stat_date_std", "ads_delivery_row_key"],
        ascending=[True, True, True],
        na_position="last",
    ).drop_duplicates(subset=["ad_id_std"], keep="first")

    chosen = chosen.merge(counts, on="ad_id_std", how="left")
    chosen["ads_lookup_has_multiple_rows_flag"] = chosen["ads_lookup_candidate_count"] > 1

    chosen = chosen.rename(
        columns={
            "ads_delivery_row_key": "matched_ads_delivery_row_key",
            "ads_delivery_source_row_id": "matched_ads_delivery_source_row_id",
            "ad_name": "matched_ad_name_raw",
            "creative_id_std": "matched_creative_id_std",
            "creative_name": "matched_creative_name_raw",
            "project_id_std": "matched_project_id_std",
            "project_name": "matched_project_name_raw",
        }
    )

    return chosen[[
        "ad_id_std",
        "matched_ads_delivery_row_key",
        "matched_ads_delivery_source_row_id",
        "matched_ad_name_raw",
        "matched_creative_id_std",
        "matched_creative_name_raw",
        "matched_project_id_std",
        "matched_project_name_raw",
        "ads_lookup_candidate_count",
        "ads_lookup_has_multiple_rows_flag",
    ]]


def _attach_ad_attribution(
    base_df: pd.DataFrame,
    object_type: str,
    object_id_col: str,
    bridge_raw_col: str,
    bridge_std_col: str,
    bridge_type_name: str,
    ad_lookup: pd.DataFrame,
) -> pd.DataFrame:
    """
    通用广告层归因：
    - 每条业务记录最多 1 条广告层归因结果
    - 必须保留成功归因与不可归因状态
    """
    base = base_df.copy()

    base["business_object_type"] = object_type
    base["business_object_id"] = base[object_id_col]
    base["attribution_bridge_type"] = bridge_type_name
    base["bridge_value_raw"] = base[bridge_raw_col]
    base["bridge_value_std"] = base[bridge_std_col]

    result = base.merge(ad_lookup, on="ad_id_std", how="left") if bridge_std_col == "ad_id_std" else base.merge(
        ad_lookup,
        left_on=bridge_std_col,
        right_on="ad_id_std",
        how="left",
    )

    bridge_missing_mask = result["bridge_value_std"].isna()
    matched_mask = result["matched_ads_delivery_row_key"].notna()

    result["attribution_status"] = "NO_ATTRIBUTION"
    result.loc[matched_mask, "attribution_status"] = "ATTRIBUTED"

    result["no_attribution_reason"] = pd.NA
    result.loc[bridge_missing_mask, "no_attribution_reason"] = "NO_AD_BRIDGE_VALUE"
    result.loc[(~bridge_missing_mask) & (~matched_mask), "no_attribution_reason"] = "AD_BRIDGE_NOT_FOUND_IN_ADS_BASE"

    return result


def _build_lead_ad_attribution(leads: pd.DataFrame, ad_lookup: pd.DataFrame) -> pd.DataFrame:
    base = leads.copy()
    base["ad_id_std"] = base["ad_id_std"]
    result = _attach_ad_attribution(
        base_df=base,
        object_type="LEAD",
        object_id_col="lead_id_std",
        bridge_raw_col="ad_id",
        bridge_std_col="ad_id_std",
        bridge_type_name="LEAD_AD_ID",
        ad_lookup=ad_lookup,
    )
    return result


def _build_profile_ad_attribution(
    profiles: pd.DataFrame,
    customer_chain: pd.DataFrame,
    ad_lookup: pd.DataFrame,
) -> pd.DataFrame:
    # 以 customer_chain_main_result 为主轴，保证 profile 对象是一客一行
    base = customer_chain.merge(
        profiles[["profile_source_row_id", "plan_source", "plan_source_std"]],
        on="profile_source_row_id",
        how="left",
        suffixes=("", "_profile"),
    )

    result = _attach_ad_attribution(
        base_df=base,
        object_type="PROFILE",
        object_id_col="card_no_std",
        bridge_raw_col="plan_source",
        bridge_std_col="plan_source_std",
        bridge_type_name="PROFILE_PLAN_SOURCE_TO_AD_ID",
        ad_lookup=ad_lookup,
    )
    return result


def _build_visit_ad_attribution(visits: pd.DataFrame, ad_lookup: pd.DataFrame) -> pd.DataFrame:
    base = visits.copy()
    result = _attach_ad_attribution(
        base_df=base,
        object_type="VISIT",
        object_id_col="visit_row_key",
        bridge_raw_col="visit_plan",
        bridge_std_col="visit_plan_std",
        bridge_type_name="VISIT_PLAN_TO_AD_ID",
        ad_lookup=ad_lookup,
    )
    return result


def _finalize_output(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

    # 统一挑一批核心输出字段，既满足归因也方便排错
    keep_cols = [
        "business_object_type",
        "business_object_id",
        "attribution_status",
        "attribution_bridge_type",
        "no_attribution_reason",
        "bridge_value_raw",
        "bridge_value_std",
        "matched_ads_delivery_row_key",
        "matched_ads_delivery_source_row_id",
        "matched_ad_name_raw",
        "matched_creative_id_std",
        "matched_creative_name_raw",
        "matched_project_id_std",
        "matched_project_name_raw",
        "ads_lookup_candidate_count",
        "ads_lookup_has_multiple_rows_flag",
    ]

    # 不同对象附带各自关键原始排错字段
    optional_cols = [
        "lead_source_row_id",
        "lead_id",
        "lead_id_std",
        "ad_id",
        "ad_id_std",
        "ad_name",
        "creative_name",
        "profile_source_row_id",
        "card_no",
        "card_no_std",
        "matched_lead_id",
        "lead_match_status",
        "plan_source",
        "plan_source_std",
        "visit_source_row_id",
        "visit_row_key",
        "customer_card_no",
        "customer_card_no_std",
        "visit_type",
        "visit_date",
        "visit_date_std",
        "received_amount",
        "received_amount_std",
        "visit_plan",
        "visit_plan_std",
    ]
    keep_cols.extend([c for c in optional_cols if c in result.columns])

    result = result[keep_cols].copy()
    return result


def build_ad_attribution_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_ad_attribution")

    ads, leads, profiles, visits, customer_chain = _load_inputs(engine)
    log_dataframe_summary(logger, ads, ADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, leads, LEADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, visits, VISITS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, customer_chain, CUSTOMER_CHAIN_TABLE, {"stage": "input_loaded"})

    ad_lookup = _build_ad_lookup(ads)

    lead_attr = _build_lead_ad_attribution(leads, ad_lookup)
    profile_attr = _build_profile_ad_attribution(profiles, customer_chain, ad_lookup)
    visit_attr = _build_visit_ad_attribution(visits, ad_lookup)

    result = pd.concat([lead_attr, profile_attr, visit_attr], ignore_index=True, sort=False)
    result = _finalize_output(result)
    result = add_audit_columns(result, source_table="MULTI_SOURCE", process_name="build_ad_attribution")
    result = project_dataframe_to_table_columns(
        engine=engine,
        table_name=TARGET_TABLE,
        df=result,
        logger=logger,
    )

    log_dataframe_summary(
        logger,
        result,
        TARGET_TABLE,
        {
            "stage": "build_done",
            "attributed_count": int((result["attribution_status"] == "ATTRIBUTED").sum()),
            "no_attribution_count": int((result["attribution_status"] == "NO_ATTRIBUTION").sum()),
        },
    )
    bridge_missing_mask = result["bridge_value_std"].isna()
    unmatched_mask = result["attribution_status"].eq("NO_ATTRIBUTION") & (~bridge_missing_mask)
    logger.info(
        "Attribution summary: %s",
        {
            "input_rows": {
                "ads": int(len(ads)),
                "leads": int(len(leads)),
                "profiles": int(len(profiles)),
                "visits": int(len(visits)),
                "customer_chain": int(len(customer_chain)),
            },
            "output_rows": int(len(result)),
            "business_object_type_distribution": series_distribution(result["business_object_type"]),
            "attribution_status_distribution": series_distribution(result["attribution_status"]),
            "no_attribution_reason_distribution": series_distribution(result["no_attribution_reason"]),
            "hit_counts": {
                "attributed_total": int(result["attribution_status"].eq("ATTRIBUTED").sum()),
                "unmatched_total": int(unmatched_mask.sum()),
                "not_attributable_total": int(bridge_missing_mask.sum()),
            },
        },
    )
    return result


def save_ad_attribution_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_ad_attribution")
    df = build_ad_attribution_detail(engine)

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
    save_ad_attribution_detail(engine=engine)


if __name__ == "__main__":
    main()
