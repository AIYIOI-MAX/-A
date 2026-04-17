# backend/match_lead_profile.py
from __future__ import annotations

from typing import List, Tuple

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

LEADS_TABLE = "leads_clean_detail"
PROFILES_TABLE = "profiles_clean_detail"
TARGET_TABLE = "lead_profile_match_result"

# 当前阶段实现说明：
# 1. 只启用两层匹配：
#    - phone
#    - wechat
# 2. 第三层 channel_name 兜底匹配因当前源表条件不足，暂时关闭，后续如确认真实可用字段再补。
# 3. 严禁增加 lead_created_at <= profile_created_at 之类时间约束。
#    原因：平台回传可能延迟，业务上允许先建档、后出现线索记录。

REQUIRED_LEAD_COLUMNS: List[str] = [
    "lead_source_row_id",
    "lead_id",
    "lead_id_std",
    "phone",
    "phone_std",
    "wechat",
    "wechat_std",
    "lead_tag",
    "lead_created_at",
    "lead_created_at_std",
    "ad_id",
    "ad_id_std",
    "ad_name",
    "creative_name",
    "is_new_customer_lead",
    "is_valid_lead",
    "is_invalid_lead",
    "is_duplicate_lead",
]

REQUIRED_PROFILE_COLUMNS: List[str] = [
    "profile_source_row_id",
    "card_no",
    "card_no_std",
    "mobile_phone",
    "mobile_phone_std",
    "wechat_id",
    "wechat_id_std",
    "channel_name",
    "channel_name_std",
    "profile_created_at",
    "profile_created_at_std",
    "lead_match_capability_status",
    "profile_main_bridge_status",
]


def _load_inputs(engine: Engine) -> Tuple[pd.DataFrame, pd.DataFrame]:
    leads = read_table(engine=engine, table_name=LEADS_TABLE)
    profiles = read_table(engine=engine, table_name=PROFILES_TABLE)

    leads = ensure_columns(leads, REQUIRED_LEAD_COLUMNS)
    profiles = ensure_columns(profiles, REQUIRED_PROFILE_COLUMNS)

    return leads, profiles


def _prepare_leads_for_match(leads: pd.DataFrame) -> pd.DataFrame:
    """
    线索候选表预处理：
    - 仅做排序，便于“同层多命中认最早创建线索”
    - 不增加任何 lead_created_at <= profile_created_at 时间限制
    """
    df = leads.copy()
    df = df.sort_values(
        by=["lead_created_at_std", "lead_id_std"],
        ascending=[True, True],
        na_position="last",
    ).reset_index(drop=True)
    return df


def _prepare_profiles_for_match(profiles: pd.DataFrame) -> pd.DataFrame:
    """
    建档表预处理：
    - 必须保留所有建档记录，因为未匹配记录也要落地。
    """
    return profiles.copy().reset_index(drop=True)


def _build_no_match_rows(profiles: pd.DataFrame) -> pd.DataFrame:
    """
    以建档为主轴，先构造默认“未匹配”结果骨架。
    所有建档记录都必须保留。
    """
    result = profiles.copy()

    result["matched_lead_id"] = pd.NA
    result["matched_lead_id_std"] = pd.NA
    result["matched_lead_source_row_id"] = pd.NA

    result["match_status"] = "NO_MATCH"
    result["match_bridge_type"] = pd.NA
    result["match_bridge_priority"] = pd.NA

    result["candidate_count"] = 0
    result["has_multiple_candidates_flag"] = False

    result["match_rule_reason"] = "NO_MATCH_INITIAL"
    result["no_match_status"] = "UNRESOLVED"

    # Lead 侧关键排错字段
    result["matched_lead_phone_raw"] = pd.NA
    result["matched_lead_phone_std"] = pd.NA
    result["matched_lead_wechat_raw"] = pd.NA
    result["matched_lead_wechat_std"] = pd.NA
    result["matched_lead_tag_raw"] = pd.NA
    result["matched_lead_created_at_raw"] = pd.NA
    result["matched_lead_created_at_std"] = pd.NaT
    result["matched_lead_ad_id_raw"] = pd.NA
    result["matched_lead_ad_id_std"] = pd.NA
    result["matched_lead_ad_name_raw"] = pd.NA
    result["matched_lead_creative_name_raw"] = pd.NA

    return result


def _pick_earliest_candidate(merged: pd.DataFrame) -> pd.DataFrame:
    """
    同一桥层多命中时：
    - 认最早创建 lead_created_at_std 的线索
    - 若时间相同，再按 lead_id_std 稳定排序
    """
    if merged.empty:
        return merged.copy()

    candidate_count_df = (
        merged.groupby("profile_source_row_id", as_index=False)
        .size()
        .rename(columns={"size": "candidate_count"})
    )

    ordered = merged.sort_values(
        by=["profile_source_row_id", "lead_created_at_std", "lead_id_std"],
        ascending=[True, True, True],
        na_position="last",
    ).copy()

    chosen = ordered.drop_duplicates(subset=["profile_source_row_id"], keep="first").copy()
    chosen = chosen.drop(
        columns=["candidate_count", "has_multiple_candidates_flag"],
        errors="ignore",
    )
    chosen = chosen.merge(candidate_count_df, on="profile_source_row_id", how="left")
    chosen["has_multiple_candidates_flag"] = chosen["candidate_count"] > 1

    return chosen


def _match_one_bridge(
    profiles_subset: pd.DataFrame,
    leads: pd.DataFrame,
    left_key: str,
    right_key: str,
    bridge_type: str,
    bridge_priority: int,
) -> pd.DataFrame:
    """
    执行单层桥接匹配，返回“这一层匹配成功”的结果。
    注意：
    - 不加时间先后限制
    - 仅在当前层内处理多候选 -> 认最早创建线索
    """
    left = profiles_subset.copy()
    right = leads.copy()

    left = left[left[left_key].notna()].copy()
    right = right[right[right_key].notna()].copy()

    if left.empty or right.empty:
        return pd.DataFrame(columns=["profile_source_row_id"])

    merged = left.merge(
        right,
        left_on=left_key,
        right_on=right_key,
        how="inner",
        suffixes=("_profile", "_lead"),
    )

    if merged.empty:
        return pd.DataFrame(columns=["profile_source_row_id"])

    chosen = _pick_earliest_candidate(merged)

    chosen["matched_lead_id"] = chosen["lead_id"]
    chosen["matched_lead_id_std"] = chosen["lead_id_std"]
    chosen["matched_lead_source_row_id"] = chosen["lead_source_row_id"]

    chosen["match_status"] = "MATCHED"
    chosen["match_bridge_type"] = bridge_type
    chosen["match_bridge_priority"] = bridge_priority
    chosen["no_match_status"] = pd.NA

    chosen["match_rule_reason"] = chosen["candidate_count"].apply(
        lambda cnt: (
            f"MATCHED_BY_{bridge_type.upper()}_MULTI_CANDIDATE_PICK_EARLIEST_LEAD_CREATED_AT"
            if int(cnt) > 1
            else f"MATCHED_BY_{bridge_type.upper()}"
        )
    )

    chosen["matched_lead_phone_raw"] = chosen["phone"]
    chosen["matched_lead_phone_std"] = chosen["phone_std"]
    chosen["matched_lead_wechat_raw"] = chosen["wechat"]
    chosen["matched_lead_wechat_std"] = chosen["wechat_std"]
    chosen["matched_lead_tag_raw"] = chosen["lead_tag"]
    chosen["matched_lead_created_at_raw"] = chosen["lead_created_at"]
    chosen["matched_lead_created_at_std"] = chosen["lead_created_at_std"]
    chosen["matched_lead_ad_id_raw"] = chosen["ad_id"]
    chosen["matched_lead_ad_id_std"] = chosen["ad_id_std"]
    chosen["matched_lead_ad_name_raw"] = chosen["ad_name"]
    chosen["matched_lead_creative_name_raw"] = chosen["creative_name"]

    return chosen


def _resolve_no_match_status(df: pd.DataFrame) -> pd.DataFrame:
    """
    所有桥层都跑完后，给仍未匹配建档补 no_match_status。
    当前阶段只看 phone / wechat 两层，不启用 channel_name。
    """
    result = df.copy()

    unmatched_mask = result["match_status"].eq("NO_MATCH")
    no_bridge_mask = result["mobile_phone_std"].isna() & result["wechat_id_std"].isna()

    result.loc[unmatched_mask & no_bridge_mask, "no_match_status"] = "NO_MATCH_NO_AVAILABLE_PROFILE_BRIDGE"
    result.loc[unmatched_mask & (~no_bridge_mask), "no_match_status"] = "NO_MATCH_AFTER_PHONE_AND_WECHAT"

    result.loc[unmatched_mask & no_bridge_mask, "match_rule_reason"] = (
        "PROFILE_HAS_NO_PHONE_NO_WECHAT"
    )
    result.loc[unmatched_mask & (~no_bridge_mask), "match_rule_reason"] = (
        "PROFILE_BRIDGES_EXIST_BUT_NO_LEAD_MATCHED_BY_PHONE_OR_WECHAT"
    )

    return result


def build_lead_profile_match_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("match_lead_profile")

    leads, profiles = _load_inputs(engine)
    leads = _prepare_leads_for_match(leads)
    profiles = _prepare_profiles_for_match(profiles)

    log_dataframe_summary(logger, leads, LEADS_TABLE, {"stage": "input_loaded"})
    log_dataframe_summary(logger, profiles, PROFILES_TABLE, {"stage": "input_loaded"})

    # 结果表以 profiles 为主轴，必须保留所有建档记录（包括未匹配）
    result = _build_no_match_rows(profiles)

    # 第一层：phone
    phone_matched = _match_one_bridge(
        profiles_subset=result[result["match_status"].eq("NO_MATCH")],
        leads=leads,
        left_key="mobile_phone_std",
        right_key="phone_std",
        bridge_type="phone",
        bridge_priority=1,
    )

    if not phone_matched.empty:
        update_cols = [
            col for col in phone_matched.columns
            if col in result.columns and col != "profile_source_row_id"
        ]
        result = result.set_index("profile_source_row_id")
        phone_matched = phone_matched.set_index("profile_source_row_id")
        result.update(phone_matched[update_cols])
        result = result.reset_index()

    # 第二层：wechat
    # 严格按优先级执行：只处理仍然 NO_MATCH 的建档，绝不覆盖 phone 命中结果
    wechat_matched = _match_one_bridge(
        profiles_subset=result[result["match_status"].eq("NO_MATCH")],
        leads=leads,
        left_key="wechat_id_std",
        right_key="wechat_std",
        bridge_type="wechat",
        bridge_priority=2,
    )

    if not wechat_matched.empty:
        update_cols = [
            col for col in wechat_matched.columns
            if col in result.columns and col != "profile_source_row_id"
        ]
        result = result.set_index("profile_source_row_id")
        wechat_matched = wechat_matched.set_index("profile_source_row_id")
        result.update(wechat_matched[update_cols])
        result = result.reset_index()

    # 第三层 channel_name 兜底匹配：
    # 当前阶段明确关闭，不执行。
    # 如后续确认真实可用字段，再补这一层实现。

    result.loc[result["match_status"].eq("MATCHED"), "no_match_status"] = pd.NA
    result = _resolve_no_match_status(result)
    result = add_audit_columns(
        result,
        source_table=f"{LEADS_TABLE}+{PROFILES_TABLE}",
        process_name="match_lead_profile",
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

    log_dataframe_summary(
        logger,
        result,
        TARGET_TABLE,
        {
            "stage": "match_done",
            "matched_count": int((result["match_status"] == "MATCHED").sum()),
            "unmatched_count": int((result["match_status"] == "NO_MATCH").sum()),
        },
    )
    logger.info(
        "Match summary: %s",
        {
            "input_rows": {
                "leads": int(len(leads)),
                "profiles": int(len(profiles)),
            },
            "output_rows": int(len(result)),
            "match_status_distribution": series_distribution(result["match_status"]),
            "no_match_status_distribution": series_distribution(result["no_match_status"]),
            "match_bridge_type_distribution": series_distribution(result["match_bridge_type"]),
            "hit_counts": {
                "phone": int(result["match_bridge_type"].eq("phone").sum()),
                "wechat": int(result["match_bridge_type"].eq("wechat").sum()),
                "matched_total": int(result["match_status"].eq("MATCHED").sum()),
                "unmatched_total": int(result["match_status"].eq("NO_MATCH").sum()),
                "not_matchable_total": int(result["no_match_status"].eq("NO_MATCH_NO_AVAILABLE_PROFILE_BRIDGE").sum()),
            },
        },
    )

    return result


def save_lead_profile_match_result(engine: Engine) -> pd.DataFrame:
    logger = get_logger("match_lead_profile")
    df = build_lead_profile_match_result(engine)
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
    save_lead_profile_match_result(engine=engine)


if __name__ == "__main__":
    main()
