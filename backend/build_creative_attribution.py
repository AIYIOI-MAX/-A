# backend/build_creative_attribution.py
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
        normalize_text,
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
        normalize_text,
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
TARGET_TABLE = "creative_attribution_detail"

REQUIRED_ADS_COLUMNS: List[str] = [
    "ads_delivery_source_row_id",
    "ads_delivery_row_key",
    "creative_id",
    "creative_id_std",
    "creative_name",
    "creative_name_std",
    "ad_id",
    "ad_id_std",
    "ad_name",
    "ad_name_std",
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
    "creative_name",
    "creative_name_std",
    "ad_id",
    "ad_id_std",
]

REQUIRED_PROFILE_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "creative_source",
    "creative_source_std",
    "plan_source",
    "plan_source_std",
]

REQUIRED_VISIT_COLUMNS: List[str] = [
    "visit_source_row_id",
    "visit_row_key",
    "customer_card_no",
    "customer_card_no_std",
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


def _build_creative_id_lookup(ads: pd.DataFrame) -> pd.DataFrame:
    """
    creative_id_std 唯一查找底座：
    - 同 creative_id_std 多行时，取最早 stat_date_std 的那条作为代表行
    """
    valid = ads[ads["creative_id_std"].notna()].copy()
    if valid.empty:
        return pd.DataFrame(
            columns=[
                "creative_id_std",
                "matched_ads_delivery_row_key",
                "matched_ads_delivery_source_row_id",
                "matched_creative_name_raw",
                "matched_ad_id_std",
                "matched_ad_name_raw",
                "matched_project_id_std",
                "matched_project_name_raw",
                "creative_lookup_candidate_count",
                "creative_lookup_has_multiple_rows_flag",
            ]
        )

    counts = (
        valid.groupby("creative_id_std", as_index=False)
        .size()
        .rename(columns={"size": "creative_lookup_candidate_count"})
    )

    chosen = valid.sort_values(
        by=["creative_id_std", "stat_date_std", "ads_delivery_row_key"],
        ascending=[True, True, True],
        na_position="last",
    ).drop_duplicates(subset=["creative_id_std"], keep="first")

    chosen = chosen.merge(counts, on="creative_id_std", how="left")
    chosen["creative_lookup_has_multiple_rows_flag"] = chosen["creative_lookup_candidate_count"] > 1

    chosen = chosen.rename(
        columns={
            "ads_delivery_row_key": "matched_ads_delivery_row_key",
            "ads_delivery_source_row_id": "matched_ads_delivery_source_row_id",
            "creative_name": "matched_creative_name_raw",
            "ad_id_std": "matched_ad_id_std",
            "ad_name": "matched_ad_name_raw",
            "project_id_std": "matched_project_id_std",
            "project_name": "matched_project_name_raw",
        }
    )

    return chosen[[
        "creative_id_std",
        "matched_ads_delivery_row_key",
        "matched_ads_delivery_source_row_id",
        "matched_creative_name_raw",
        "matched_ad_id_std",
        "matched_ad_name_raw",
        "matched_project_id_std",
        "matched_project_name_raw",
        "creative_lookup_candidate_count",
        "creative_lookup_has_multiple_rows_flag",
    ]]


def _build_creative_name_lookup(ads: pd.DataFrame) -> pd.DataFrame:
    """
    当前实现建议：
    LEAD 对象没有 creative_source / creative_id 类字段，
    因此 LEAD 的素材层归因使用 creative_name_std 作为桥。
    这不影响 PROFILE / VISIT 继续按锁定规则使用 ID 型素材桥。
    """
    valid = ads[ads["creative_name_std"].notna()].copy()
    if valid.empty:
        return pd.DataFrame(
            columns=[
                "creative_name_std",
                "matched_ads_delivery_row_key",
                "matched_ads_delivery_source_row_id",
                "matched_creative_id_std",
                "matched_ad_id_std",
                "matched_ad_name_raw",
                "matched_project_id_std",
                "matched_project_name_raw",
                "creative_name_lookup_candidate_count",
                "creative_name_lookup_has_multiple_rows_flag",
            ]
        )

    counts = (
        valid.groupby("creative_name_std", as_index=False)
        .size()
        .rename(columns={"size": "creative_name_lookup_candidate_count"})
    )

    chosen = valid.sort_values(
        by=["creative_name_std", "stat_date_std", "ads_delivery_row_key"],
        ascending=[True, True, True],
        na_position="last",
    ).drop_duplicates(subset=["creative_name_std"], keep="first")

    chosen = chosen.merge(counts, on="creative_name_std", how="left")
    chosen["creative_name_lookup_has_multiple_rows_flag"] = chosen["creative_name_lookup_candidate_count"] > 1

    chosen = chosen.rename(
        columns={
            "ads_delivery_row_key": "matched_ads_delivery_row_key",
            "ads_delivery_source_row_id": "matched_ads_delivery_source_row_id",
            "creative_id_std": "matched_creative_id_std",
            "ad_id_std": "matched_ad_id_std",
            "ad_name": "matched_ad_name_raw",
            "project_id_std": "matched_project_id_std",
            "project_name": "matched_project_name_raw",
        }
    )

    return chosen[[
        "creative_name_std",
        "matched_ads_delivery_row_key",
        "matched_ads_delivery_source_row_id",
        "matched_creative_id_std",
        "matched_ad_id_std",
        "matched_ad_name_raw",
        "matched_project_id_std",
        "matched_project_name_raw",
        "creative_name_lookup_candidate_count",
        "creative_name_lookup_has_multiple_rows_flag",
    ]]


def _attach_creative_attribution_by_id(
    base_df: pd.DataFrame,
    object_type: str,
    object_id_col: str,
    bridge_raw_col: str,
    bridge_std_col: str,
    bridge_type_name: str,
    creative_lookup: pd.DataFrame,
) -> pd.DataFrame:
    base = base_df.copy()
    base["business_object_type"] = object_type
    base["business_object_id"] = base[object_id_col]
    base["attribution_bridge_type"] = bridge_type_name
    base["bridge_value_raw"] = base[bridge_raw_col]
    base["bridge_value_std"] = base[bridge_std_col]

    result = base.merge(
        creative_lookup,
        left_on=bridge_std_col,
        right_on="creative_id_std",
        how="left",
    )

    bridge_missing_mask = result["bridge_value_std"].isna()
    matched_mask = result["matched_ads_delivery_row_key"].notna()

    result["attribution_status"] = "NO_ATTRIBUTION"
    result.loc[matched_mask, "attribution_status"] = "ATTRIBUTED"

    result["no_attribution_reason"] = pd.NA
    result.loc[bridge_missing_mask, "no_attribution_reason"] = "NO_CREATIVE_BRIDGE_VALUE"
    result.loc[(~bridge_missing_mask) & (~matched_mask), "no_attribution_reason"] = "CREATIVE_BRIDGE_NOT_FOUND_IN_ADS_BASE"

    return result


def _attach_creative_attribution_by_name(
    base_df: pd.DataFrame,
    object_type: str,
    object_id_col: str,
    bridge_raw_col: str,
    bridge_std_col: str,
    bridge_type_name: str,
    creative_name_lookup: pd.DataFrame,
) -> pd.DataFrame:
    base = base_df.copy()
    base["business_object_type"] = object_type
    base["business_object_id"] = base[object_id_col]
    base["attribution_bridge_type"] = bridge_type_name
    base["bridge_value_raw"] = base[bridge_raw_col]
    base["bridge_value_std"] = base[bridge_std_col]

    result = base.merge(
        creative_name_lookup,
        left_on=bridge_std_col,
        right_on="creative_name_std",
        how="left",
    )

    bridge_missing_mask = result["bridge_value_std"].isna()
    matched_mask = result["matched_ads_delivery_row_key"].notna()

    result["attribution_status"] = "NO_ATTRIBUTION"
    result.loc[matched_mask, "attribution_status"] = "ATTRIBUTED"

    result["no_attribution_reason"] = pd.NA
    result.loc[bridge_missing_mask, "no_attribution_reason"] = "NO_CREATIVE_BRIDGE_VALUE"
    result.loc[(~bridge_missing_mask) & (~matched_mask), "no_attribution_reason"] = "CREATIVE_BRIDGE_NOT_FOUND_IN_ADS_BASE"

    return result


def _build_lead_creative_attribution(leads: pd.DataFrame, creative_name_lookup: pd.DataFrame) -> pd.DataFrame:
    base = leads.copy()
    result = _attach_creative_attribution_by_name(
        base_df=base,
        object_type="LEAD",
        object_id_col="lead_id_std",
        bridge_raw_col="creative_name",
        bridge_std_col="creative_name_std",
        bridge_type_name="LEAD_CREATIVE_NAME",
        creative_name_lookup=creative_name_lookup,
    )
    return result


def _build_profile_creative_attribution(
    profiles: pd.DataFrame,
    customer_chain: pd.DataFrame,
    creative_lookup: pd.DataFrame,
) -> pd.DataFrame:
    base = customer_chain.merge(
        profiles[["profile_source_row_id", "creative_source", "creative_source_std"]],
        on="profile_source_row_id",
        how="left",
        suffixes=("", "_profile"),
    )

    result = _attach_creative_attribution_by_id(
        base_df=base,
        object_type="PROFILE",
        object_id_col="card_no_std",
        bridge_raw_col="creative_source",
        bridge_std_col="creative_source_std",
        bridge_type_name="PROFILE_CREATIVE_SOURCE_TO_CREATIVE_ID",
        creative_lookup=creative_lookup,
    )
    return result


def _build_visit_creative_attribution(visits: pd.DataFrame, creative_lookup: pd.DataFrame) -> pd.DataFrame:
    base = visits.copy()
    result = _attach_creative_attribution_by_id(
        base_df=base,
        object_type="VISIT",
        object_id_col="visit_row_key",
        bridge_raw_col="visit_creative",
        bridge_std_col="visit_creative_std",
        bridge_type_name="VISIT_CREATIVE_TO_CREATIVE_ID",
        creative_lookup=creative_lookup,
    )
    return result


def _finalize_output(df: pd.DataFrame) -> pd.DataFrame:
    result = df.copy()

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
        "matched_creative_id_std",
        "matched_ad_id_std",
        "matched_ad_name_raw",
        "matched_project_id_std",
        "matched_project_name_raw",
    ]

    optional_cols = [
        "creative_lookup_candidate_count",
        "creative_lookup_has_multiple_rows_flag",
        "creative_name_lookup_candidate_count",
        "creative_name_lookup_has_multiple_rows_flag",
        "lead_source_row_id",
        "lead_id",
        "lead_id_std",
        "creative_name",
        "creative_name_std",
        "profile_source_row_id",
        "card_no",
        "card_no_std",
        "matched_lead_id",
        "lead_match_status",
        "creative_source",
        "creative_source_std",
        "visit_source_row_id",
        "visit_row_key",
        "customer_card_no",
        "customer_card_no_std",
        "visit_type",
        "visit_date",
        "visit_date_std",
        "received_amount",
        "received_amount_std",
        "visit_creative",
        "visit_creative_std",
    ]
    keep_cols.extend([c for c in optional_cols if c in result.columns])

    return result[keep_cols].copy()


def build_creative_attribution_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_creative_attribution")

    ads, leads, profiles, visits, customer_chain = _load_inputs(engine)
    log_dataframe_summary(logger, ads, ADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, leads, LEADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, visits, VISITS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, customer_chain, CUSTOMER_CHAIN_TABLE, {"stage": "input_loaded"})

    creative_id_lookup = _build_creative_id_lookup(ads)
    creative_name_lookup = _build_creative_name_lookup(ads)

    lead_attr = _build_lead_creative_attribution(leads, creative_name_lookup)
    profile_attr = _build_profile_creative_attribution(profiles, customer_chain, creative_id_lookup)
    visit_attr = _build_visit_creative_attribution(visits, creative_id_lookup)

    result = pd.concat([lead_attr, profile_attr, visit_attr], ignore_index=True, sort=False)
    result = _finalize_output(result)
    result = add_audit_columns(result, source_table="MULTI_SOURCE", process_name="build_creative_attribution")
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
            "lead_bridge_note": "LEAD creative attribution currently uses creative_name_std as weak bridge / implementation-suggestion bridge.",
        },
    )
    return result


def save_creative_attribution_detail(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_creative_attribution")
    df = build_creative_attribution_detail(engine)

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
    save_creative_attribution_detail(engine=engine)


if __name__ == "__main__":
    main()
