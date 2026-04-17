# backend/build_customer_chain.py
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
        validate_dataframe_columns_against_table,
    )

PROFILES_TABLE = "profiles_clean_detail"
LEAD_PROFILE_MATCH_TABLE = "lead_profile_match_result"
PROFILE_VISIT_MATCH_TABLE = "profile_visit_match_result"
TARGET_TABLE = "customer_chain_main_result"

REQUIRED_PROFILE_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "profile_created_at",
    "profile_created_at_std",
    "has_wechat_flag",
]

REQUIRED_LEAD_MATCH_COLUMNS: List[str] = [
    "profile_source_row_id",
    "matched_lead_id",
    "matched_lead_id_std",
    "match_status",
]

REQUIRED_PROFILE_VISIT_MATCH_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "visit_row_key",
    "match_status",
    "visit_date",
    "visit_date_std",
    "visit_type",
    "visit_cycle_days_std",
    "received_amount_std",
    "is_arrived_flag",
    "is_first_visit_arrived_flag",
    "is_return_visit_arrived_flag",
]


def _load_inputs(engine: Engine) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    profiles = read_table(engine=engine, table_name=PROFILES_TABLE)
    lead_match = read_table(engine=engine, table_name=LEAD_PROFILE_MATCH_TABLE)
    visit_match = read_table(engine=engine, table_name=PROFILE_VISIT_MATCH_TABLE)

    profiles = ensure_columns(profiles, REQUIRED_PROFILE_COLUMNS)
    lead_match = ensure_columns(lead_match, REQUIRED_LEAD_MATCH_COLUMNS)
    visit_match = ensure_columns(visit_match, REQUIRED_PROFILE_VISIT_MATCH_COLUMNS)

    return profiles, lead_match, visit_match


def _build_lead_side_result(lead_match: pd.DataFrame) -> pd.DataFrame:
    """
    lead_profile_match_result 当前设计是：
    - 以建档客户为主轴
    - 每个建档客户一条最终线索认领结果
    """
    result = lead_match.copy()

    result = result[[
        "profile_source_row_id",
        "matched_lead_id",
        "matched_lead_id_std",
        "match_status",
    ]].drop_duplicates(subset=["profile_source_row_id"], keep="first")

    result = result.rename(
        columns={
            "match_status": "lead_match_status",
        }
    )
    return result


def _build_visit_side_result(visit_match: pd.DataFrame) -> pd.DataFrame:
    """
    以 profile_source_row_id 为主轴，汇总客户到院结果。
    只统计 MATCHED 的到院记录；
    PROFILE_NO_VISIT 作为0结果保留在最终合并时由 profile 主表兜住。
    VISIT_NO_PROFILE 不进入客户主链，因为客户主链以建档客户为主轴。
    """
    matched = visit_match[
        visit_match["match_status"].eq("MATCHED") & visit_match["profile_source_row_id"].notna()
    ].copy()

    if matched.empty:
        return pd.DataFrame(
            columns=[
                "profile_source_row_id",
                "has_any_visit_flag",
                "has_first_visit_arrived_flag",
                "has_return_visit_arrived_flag",
                "visit_count",
                "total_received_amount",
                "first_visit_date",
                "first_visit_type",
                "first_visit_cycle_days",
            ]
        )

    matched["received_amount_std"] = pd.to_numeric(matched["received_amount_std"], errors="coerce")

    # 汇总字段
    agg_df = matched.groupby("profile_source_row_id", as_index=False).agg(
        has_any_visit_flag=("visit_row_key", lambda s: s.notna().any()),
        has_first_visit_arrived_flag=("is_first_visit_arrived_flag", lambda s: bool(pd.Series(s).fillna(False).any())),
        has_return_visit_arrived_flag=("is_return_visit_arrived_flag", lambda s: bool(pd.Series(s).fillna(False).any())),
        visit_count=("visit_row_key", "count"),
        total_received_amount=("received_amount_std", "sum"),
    )

    # 首次到院
    first_visit = matched.sort_values(
        by=["profile_source_row_id", "visit_date_std", "visit_row_key"],
        ascending=[True, True, True],
        na_position="last",
    ).drop_duplicates(subset=["profile_source_row_id"], keep="first")

    first_visit = first_visit[[
        "profile_source_row_id",
        "visit_date_std",
        "visit_type",
        "visit_cycle_days_std",
    ]].rename(
        columns={
            "visit_date_std": "first_visit_date",
            "visit_type": "first_visit_type",
            "visit_cycle_days_std": "first_visit_cycle_days",
        }
    )

    result = agg_df.merge(first_visit, on="profile_source_row_id", how="left")
    return result


def build_customer_chain_main_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_customer_chain")

    profiles, lead_match, visit_match = _load_inputs(engine)
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, lead_match, LEAD_PROFILE_MATCH_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, visit_match, PROFILE_VISIT_MATCH_TABLE, {"stage": "input_loaded"})

    lead_side = _build_lead_side_result(lead_match)
    visit_side = _build_visit_side_result(visit_match)

    result = profiles.copy()
    result = result.merge(lead_side, on="profile_source_row_id", how="left")
    result = result.merge(visit_side, on="profile_source_row_id", how="left")

    # 默认兜底
    result["lead_match_status"] = result["lead_match_status"].fillna("NO_MATCH")
    result["has_any_visit_flag"] = result["has_any_visit_flag"].fillna(False)
    result["has_first_visit_arrived_flag"] = result["has_first_visit_arrived_flag"].fillna(False)
    result["has_return_visit_arrived_flag"] = result["has_return_visit_arrived_flag"].fillna(False)
    result["visit_count"] = result["visit_count"].fillna(0).astype(int)
    result["total_received_amount"] = pd.to_numeric(
        result["total_received_amount"], errors="coerce"
    ).fillna(0.0)

    result = add_audit_columns(
        result,
        source_table=f"{PROFILES_TABLE}+{LEAD_PROFILE_MATCH_TABLE}+{PROFILE_VISIT_MATCH_TABLE}",
        process_name="build_customer_chain",
    )

    result = result.sort_values(
        by=["profile_created_at_std", "card_no_std"],
        ascending=[True, True],
        na_position="last",
    ).reset_index(drop=True)
    result = project_dataframe_to_table_columns(
        engine=engine,
        table_name=TARGET_TABLE,
        df=result,
        logger=logger,
    )

    log_dataframe_summary(logger, result, TARGET_TABLE, {"stage": "build_done"})
    return result


def save_customer_chain_main_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("build_customer_chain")
    df = build_customer_chain_main_result(engine)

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
    save_customer_chain_main_result(engine=engine)


if __name__ == "__main__":
    main()
