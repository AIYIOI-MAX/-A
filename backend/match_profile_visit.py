# backend/match_profile_visit.py
from __future__ import annotations

from typing import List, Tuple

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

try:
    from .etl_utils import (
        add_audit_columns,
        ensure_columns,
        get_engine_from_env,
        get_table_columns_metadata_map,
        get_logger,
        invalidate_cached_table_columns_metadata,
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
        get_table_columns_metadata_map,
        get_logger,
        invalidate_cached_table_columns_metadata,
        log_dataframe_summary,
        project_dataframe_to_table_columns,
        read_table,
        safe_refresh_table,
        series_distribution,
        validate_dataframe_columns_against_table,
    )

PROFILES_TABLE = "profiles_clean_detail"
VISITS_TABLE = "visits_clean_detail"
TARGET_TABLE = "profile_visit_match_result"

REQUIRED_PROFILE_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "profile_created_at",
    "profile_created_at_std",
    "mobile_phone",
    "wechat_id",
    "profile_main_bridge_status",
]

REQUIRED_VISIT_COLUMNS: List[str] = [
    "visit_source_row_id",
    "visit_row_key",
    "customer_card_no",
    "customer_card_no_std",
    "visit_date",
    "visit_date_std",
    "visit_type",
    "visit_type_std",
    "visit_cycle",
    "visit_cycle_days_std",
    "received_amount",
    "received_amount_std",
    "profile_match_capability_status",
    "is_arrived_flag",
    "is_first_visit_arrived_flag",
    "is_return_visit_arrived_flag",
    "is_new_customer_visit_flag",
    "is_first_visit_revenue_flag",
    "is_return_visit_revenue_flag",
    "is_new_customer_revenue_flag",
    "visit_plan",
    "visit_plan_std",
    "visit_creative",
    "visit_creative_std",
    "customer_info",
]


def _load_inputs(engine: Engine) -> Tuple[pd.DataFrame, pd.DataFrame]:
    profiles = read_table(engine=engine, table_name=PROFILES_TABLE)
    visits = read_table(engine=engine, table_name=VISITS_TABLE)

    profiles = ensure_columns(profiles, REQUIRED_PROFILE_COLUMNS)
    visits = ensure_columns(visits, REQUIRED_VISIT_COLUMNS)

    return profiles, visits


def _build_profile_visit_match_result(profiles: pd.DataFrame, visits: pd.DataFrame) -> pd.DataFrame:
    """
    建档 -> 到院匹配：
    - 主桥：card_no
    - 必须保留：
      1. 成功匹配
      2. 建档无到院
      3. 到院无建档（孤立到院）
    """
    left = profiles.copy()
    right = visits.copy()

    merged = left.merge(
        right,
        left_on="card_no_std",
        right_on="customer_card_no_std",
        how="outer",
        suffixes=("_profile", "_visit"),
        indicator=True,
    )

    # match_status / no_match_status
    merged["match_status"] = merged["_merge"].map(
        {
            "both": "MATCHED",
            "left_only": "PROFILE_NO_VISIT",
            "right_only": "VISIT_NO_PROFILE",
        }
    )

    merged["no_match_status"] = merged["match_status"].map(
        {
            "MATCHED": pd.NA,
            "PROFILE_NO_VISIT": "NO_VISIT_FOR_PROFILE",
            "VISIT_NO_PROFILE": "NO_PROFILE_FOR_VISIT",
        }
    )

    # 一些常用状态
    merged["has_profile_flag"] = merged["profile_source_row_id"].notna()
    merged["has_visit_flag"] = merged["visit_row_key"].notna()

    merged["match_rule_reason"] = merged["match_status"].map(
        {
            "MATCHED": "MATCHED_BY_CARD_NO_MAIN_BRIDGE",
            "PROFILE_NO_VISIT": "PROFILE_HAS_CARD_NO_BUT_NO_VISIT_MATCHED",
            "VISIT_NO_PROFILE": "VISIT_HAS_CUSTOMER_CARD_NO_BUT_NO_PROFILE_MATCHED",
        }
    )

    # 对 profile_no_visit 的行，visit_count_on_profile 固定 0
    matched_counts = (
        merged[merged["match_status"].eq("MATCHED")]
        .groupby("profile_source_row_id", dropna=True)
        .size()
        .rename("matched_visit_count_on_profile")
        .reset_index()
    )

    merged = merged.merge(matched_counts, on="profile_source_row_id", how="left")
    merged["matched_visit_count_on_profile"] = merged["matched_visit_count_on_profile"].fillna(0).astype(int)

    # Keep exact row ids from the string-safe bridge columns instead of merge-promoted floats.
    if "profile_source_row_id" in merged.columns:
        merged["id_profile"] = pd.to_numeric(merged["profile_source_row_id"], errors="coerce").astype("Int64")
    if "visit_source_row_id" in merged.columns:
        merged["id_visit"] = pd.to_numeric(merged["visit_source_row_id"], errors="coerce").astype("Int64")

    return merged


def ensure_profile_visit_match_id_schema(
    engine: Engine,
    logger,
) -> None:
    table_columns = get_table_columns_metadata_map(engine=engine, table_name=TARGET_TABLE)
    alter_statements: list[str] = []
    altered_columns: list[dict[str, str]] = []

    for column_name in ("id_profile", "id_visit"):
        column_meta = table_columns.get(column_name)
        if not column_meta:
            continue

        current_type_name = column_meta["type"].__class__.__name__.upper()
        if current_type_name == "BIGINT":
            continue

        nullable_sql = "NULL" if bool(column_meta.get("nullable", True)) else "NOT NULL"
        alter_statements.append(
            f"MODIFY COLUMN `{column_name}` BIGINT {nullable_sql}"
        )
        altered_columns.append(
            {
                "column_name": column_name,
                "from_type": str(column_meta["type"]),
                "to_type": "BIGINT",
            }
        )

    if not alter_statements:
        return

    with engine.begin() as conn:
        conn.execute(text(f"ALTER TABLE `{TARGET_TABLE}` " + ", ".join(alter_statements)))
    invalidate_cached_table_columns_metadata(engine=engine, table_name=TARGET_TABLE)
    logger.info(
        "Adjusted profile_visit_match_result id columns to BIGINT: %s",
        {"table_name": TARGET_TABLE, "altered_columns": altered_columns},
    )


def build_profile_visit_match_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("match_profile_visit")

    profiles, visits = _load_inputs(engine)
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, visits, VISITS_TABLE, {"stage": "input_loaded"})

    result = _build_profile_visit_match_result(profiles=profiles, visits=visits)
    result = add_audit_columns(
        result,
        source_table=f"{PROFILES_TABLE}+{VISITS_TABLE}",
        process_name="match_profile_visit",
    )

    profile_sort_col = (
        "profile_created_at_std"
        if "profile_created_at_std" in result.columns
        else "profile_created_at_std_profile"
    )
    result = result.sort_values(
        by=[profile_sort_col, "visit_date_std", "card_no_std", "visit_row_key"],
        ascending=[True, True, True, True],
        na_position="last",
    ).reset_index(drop=True)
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
            "stage": "match_done",
            "matched_count": int((result["match_status"] == "MATCHED").sum()),
            "profile_no_visit_count": int((result["match_status"] == "PROFILE_NO_VISIT").sum()),
            "visit_no_profile_count": int((result["match_status"] == "VISIT_NO_PROFILE").sum()),
        },
    )
    logger.info(
        "Match summary: %s",
        {
            "input_rows": {
                "profiles": int(len(profiles)),
                "visits": int(len(visits)),
            },
            "output_rows": int(len(result)),
            "match_status_distribution": series_distribution(result["match_status"]),
            "no_match_status_distribution": series_distribution(result["no_match_status"]),
            "hit_counts": {
                "matched_total": int(result["match_status"].eq("MATCHED").sum()),
                "profile_no_visit_total": int(result["match_status"].eq("PROFILE_NO_VISIT").sum()),
                "visit_no_profile_total": int(result["match_status"].eq("VISIT_NO_PROFILE").sum()),
                "not_matchable_total": int(
                    result["customer_card_no_std"].isna().sum()
                    + result["card_no_std"].isna().sum()
                ),
            },
        },
    )

    return result


def save_profile_visit_match_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("match_profile_visit")
    df = build_profile_visit_match_result(engine)
    ensure_profile_visit_match_id_schema(engine=engine, logger=logger)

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
    save_profile_visit_match_result(engine=engine)


if __name__ == "__main__":
    main()
