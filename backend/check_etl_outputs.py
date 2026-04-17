from __future__ import annotations

import argparse
import json
from typing import Any, Dict, Iterable, List, Optional

import pandas as pd
from sqlalchemy import inspect
from sqlalchemy.engine import Engine

try:
    from .etl_utils import (
        get_engine_from_env,
        get_logger,
        is_string_contract_column,
        read_table,
    )
except ImportError:
    from etl_utils import (  # type: ignore
        get_engine_from_env,
        get_logger,
        is_string_contract_column,
        read_table,
    )


TARGET_TABLES: List[str] = [
    "ads_delivery_clean_detail",
    "leads_clean_detail",
    "profiles_clean_detail",
    "visits_clean_detail",
    "lead_profile_match_result",
    "profile_visit_match_result",
    "customer_chain_main_result",
    "ad_attribution_detail",
    "creative_attribution_detail",
]

MIN_ROW_COUNT_BY_TABLE: Dict[str, int] = {table_name: 1 for table_name in TARGET_TABLES}

NULL_RATE_RULES: Dict[str, List[Dict[str, Any]]] = {
    "ads_delivery_clean_detail": [
        {"column": "ad_id_std", "max_null_rate": 0.05, "severity": "error"},
        {"column": "creative_id_std", "max_null_rate": 0.05, "severity": "error"},
        {"column": "project_id_std", "max_null_rate": 0.05, "severity": "error"},
    ],
    "leads_clean_detail": [
        {"column": "lead_source_row_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "lead_id_std", "max_null_rate": 0.05, "severity": "error"},
        {"column": "lead_created_at_std", "max_null_rate": 0.05, "severity": "error"},
    ],
    "profiles_clean_detail": [
        {"column": "profile_source_row_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "card_no_std", "max_null_rate": 0.0, "severity": "error"},
        {"column": "profile_created_at_std", "max_null_rate": 0.05, "severity": "warning"},
    ],
    "visits_clean_detail": [
        {"column": "visit_row_key", "max_null_rate": 0.0, "severity": "error"},
        {"column": "customer_card_no_std", "max_null_rate": 0.05, "severity": "error"},
        {"column": "received_amount_std", "max_null_rate": 0.05, "severity": "warning"},
    ],
    "lead_profile_match_result": [
        {"column": "profile_source_row_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "match_status", "max_null_rate": 0.0, "severity": "error"},
    ],
    "profile_visit_match_result": [
        {"column": "match_status", "max_null_rate": 0.0, "severity": "error"},
    ],
    "customer_chain_main_result": [
        {"column": "profile_source_row_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "card_no_std", "max_null_rate": 0.0, "severity": "error"},
        {"column": "lead_match_status", "max_null_rate": 0.0, "severity": "error"},
    ],
    "ad_attribution_detail": [
        {"column": "business_object_type", "max_null_rate": 0.0, "severity": "error"},
        {"column": "business_object_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "attribution_status", "max_null_rate": 0.0, "severity": "error"},
    ],
    "creative_attribution_detail": [
        {"column": "business_object_type", "max_null_rate": 0.0, "severity": "error"},
        {"column": "business_object_id", "max_null_rate": 0.0, "severity": "error"},
        {"column": "attribution_status", "max_null_rate": 0.0, "severity": "error"},
    ],
}

STATUS_COLUMNS: Dict[str, List[str]] = {
    "ads_delivery_clean_detail": ["ownership_status"],
    "leads_clean_detail": ["match_capability_status", "attribution_capability_status"],
    "profiles_clean_detail": [
        "lead_match_capability_status",
        "visit_match_capability_status",
        "profile_main_bridge_status",
    ],
    "visits_clean_detail": ["profile_match_capability_status", "amount_status", "visit_type"],
    "lead_profile_match_result": ["match_status", "no_match_status", "match_bridge_type"],
    "profile_visit_match_result": ["match_status", "no_match_status"],
    "customer_chain_main_result": ["lead_match_status", "has_any_visit_flag"],
    "ad_attribution_detail": [
        "business_object_type",
        "attribution_status",
        "no_attribution_reason",
    ],
    "creative_attribution_detail": [
        "business_object_type",
        "attribution_status",
        "no_attribution_reason",
    ],
}

DUPLICATE_RULES: Dict[str, List[Dict[str, Any]]] = {
    "ads_delivery_clean_detail": [
        {"name": "ads_delivery_row_key_duplicate", "subset": ["ads_delivery_row_key"], "ignore_null": True},
    ],
    "leads_clean_detail": [
        {"name": "lead_source_row_id_duplicate", "subset": ["lead_source_row_id"], "ignore_null": True},
    ],
    "profiles_clean_detail": [
        {"name": "profile_source_row_id_duplicate", "subset": ["profile_source_row_id"], "ignore_null": True},
        {"name": "card_no_std_duplicate", "subset": ["card_no_std"], "ignore_null": True},
    ],
    "visits_clean_detail": [
        {"name": "visit_row_key_duplicate", "subset": ["visit_row_key"], "ignore_null": True},
    ],
    "lead_profile_match_result": [
        {"name": "profile_source_row_id_duplicate", "subset": ["profile_source_row_id"], "ignore_null": True},
    ],
    "profile_visit_match_result": [
        {
            "name": "profile_visit_pair_duplicate",
            "subset": ["profile_source_row_id", "visit_row_key"],
            "ignore_null": True,
        },
    ],
    "customer_chain_main_result": [
        {"name": "profile_source_row_id_duplicate", "subset": ["profile_source_row_id"], "ignore_null": True},
    ],
    "ad_attribution_detail": [
        {
            "name": "business_object_duplicate",
            "subset": ["business_object_type", "business_object_id"],
            "ignore_null": True,
        },
    ],
    "creative_attribution_detail": [
        {
            "name": "business_object_duplicate",
            "subset": ["business_object_type", "business_object_id"],
            "ignore_null": True,
        },
    ],
}


class ETLValidationError(RuntimeError):
    pass


def _series_distribution(series: pd.Series) -> Dict[str, int]:
    normalized = series.map(lambda value: "<NA>" if pd.isna(value) else str(value))
    counts = normalized.value_counts(dropna=False)
    return {str(key): int(value) for key, value in counts.items()}


def _record_issue(
    issues: List[Dict[str, Any]],
    severity: str,
    table_name: Optional[str],
    check_name: str,
    detail: Dict[str, Any],
) -> None:
    issues.append(
        {
            "severity": severity,
            "table_name": table_name,
            "check_name": check_name,
            "detail": detail,
        }
    )


def _validate_table_basics(engine: Engine, table_name: str, issues: List[Dict[str, Any]]) -> Optional[pd.DataFrame]:
    try:
        df = read_table(engine=engine, table_name=table_name)
    except Exception as exc:
        _record_issue(
            issues,
            severity="error",
            table_name=table_name,
            check_name="table_exists",
            detail={"message": "failed to read table", "error": repr(exc)},
        )
        return None

    row_count = int(len(df))
    min_row_count = int(MIN_ROW_COUNT_BY_TABLE.get(table_name, 1))
    if row_count < min_row_count:
        _record_issue(
            issues,
            severity="error",
            table_name=table_name,
            check_name="row_count_minimum",
            detail={"row_count": row_count, "min_row_count": min_row_count},
        )

    return df


def _validate_null_rates(table_name: str, df: pd.DataFrame, issues: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    for rule in NULL_RATE_RULES.get(table_name, []):
        column = rule["column"]
        if column not in df.columns:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="missing_expected_column",
                detail={"column": column},
            )
            continue

        null_rate = float(df[column].isna().mean()) if len(df) else 0.0
        result = {
            "column": column,
            "null_rate": round(null_rate, 4),
            "max_null_rate": rule["max_null_rate"],
            "severity": rule["severity"],
        }
        results.append(result)

        if null_rate > float(rule["max_null_rate"]):
            _record_issue(
                issues,
                severity=rule["severity"],
                table_name=table_name,
                check_name="null_rate_too_high",
                detail=result,
            )

    return results


def _validate_status_distributions(table_name: str, df: pd.DataFrame, issues: List[Dict[str, Any]]) -> Dict[str, Dict[str, int]]:
    results: Dict[str, Dict[str, int]] = {}
    for column in STATUS_COLUMNS.get(table_name, []):
        if column not in df.columns:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="missing_status_column",
                detail={"column": column},
            )
            continue
        distribution = _series_distribution(df[column])
        results[column] = distribution
        if len(distribution) == 0:
            _record_issue(
                issues,
                severity="warning",
                table_name=table_name,
                check_name="empty_status_distribution",
                detail={"column": column},
            )
    return results


def _validate_duplicates(table_name: str, df: pd.DataFrame, issues: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    for rule in DUPLICATE_RULES.get(table_name, []):
        subset = list(rule["subset"])
        missing_columns = [column for column in subset if column not in df.columns]
        if missing_columns:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="missing_duplicate_check_column",
                detail={"rule": rule["name"], "missing_columns": missing_columns},
            )
            continue

        working_df = df[subset].copy()
        if rule.get("ignore_null", False):
            working_df = working_df.dropna(subset=subset)

        duplicate_row_count = int(working_df.duplicated(subset=subset, keep=False).sum())
        result = {
            "rule": rule["name"],
            "subset": subset,
            "duplicate_row_count": duplicate_row_count,
        }
        results.append(result)

        if duplicate_row_count > 0:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="duplicate_explosion_detected",
                detail=result,
            )
    return results


def _validate_string_contract_schema(
    engine: Engine,
    table_name: str,
    df: pd.DataFrame,
    issues: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    inspector = inspect(engine)
    table_columns = {column["name"]: column for column in inspector.get_columns(table_name)}

    results: List[Dict[str, Any]] = []
    for column_name in df.columns:
        if column_name not in table_columns or not is_string_contract_column(column_name):
            continue

        current_type = table_columns[column_name]["type"]
        current_type_name = current_type.__class__.__name__.upper()
        result = {
            "column": column_name,
            "data_type": current_type_name,
            "database_type": str(current_type),
        }
        results.append(result)

        if current_type_name != "VARCHAR":
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="string_contract_schema_not_varchar",
                detail=result,
            )

    return results


def _validate_string_contract_values(
    table_name: str,
    df: pd.DataFrame,
    issues: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    scientific_notation_pattern = r"^[-+]?\d+(?:\.\d+)?[eE][+-]?\d+$"

    for column_name in df.columns:
        if not is_string_contract_column(column_name):
            continue

        sample_series = df[column_name].dropna().astype("string")
        scientific_notation_count = int(sample_series.str.contains(scientific_notation_pattern, regex=True).sum())
        result = {
            "column": column_name,
            "scientific_notation_count": scientific_notation_count,
        }
        results.append(result)

        if scientific_notation_count > 0:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="string_contract_scientific_notation_detected",
                detail=result,
            )

    return results


def _validate_known_warnings(datasets: Dict[str, pd.DataFrame], issues: List[Dict[str, Any]]) -> Dict[str, Any]:
    visits = datasets["visits_clean_detail"]
    negative_received_amount_count = int(
        (pd.to_numeric(visits["received_amount_std"], errors="coerce") < 0).fillna(False).sum()
    )
    if negative_received_amount_count > 0:
        _record_issue(
            issues,
            severity="warning",
            table_name="visits_clean_detail",
            check_name="negative_received_amount_present",
            detail={"negative_received_amount_count": negative_received_amount_count},
        )

    lead_profile = datasets["lead_profile_match_result"]
    unmatched_profiles = int(lead_profile["match_status"].eq("NO_MATCH").sum())
    if unmatched_profiles > 0:
        _record_issue(
            issues,
            severity="warning",
            table_name="lead_profile_match_result",
            check_name="profiles_without_lead_match_present",
            detail={"unmatched_profile_count": unmatched_profiles},
        )

    profile_visit = datasets["profile_visit_match_result"]
    profile_no_visit_count = int(profile_visit["match_status"].eq("PROFILE_NO_VISIT").sum())
    visit_no_profile_count = int(profile_visit["match_status"].eq("VISIT_NO_PROFILE").sum())
    if profile_no_visit_count > 0:
        _record_issue(
            issues,
            severity="warning",
            table_name="profile_visit_match_result",
            check_name="profiles_without_visit_present",
            detail={"profile_no_visit_count": profile_no_visit_count},
        )
    if visit_no_profile_count > 0:
        _record_issue(
            issues,
            severity="warning",
            table_name="profile_visit_match_result",
            check_name="visits_without_profile_present",
            detail={"visit_no_profile_count": visit_no_profile_count},
        )

    creative_attr = datasets["creative_attribution_detail"]
    lead_weak_bridge_count = int(
        creative_attr["business_object_type"].eq("LEAD").sum()
    )

    return {
        "negative_received_amount_count": negative_received_amount_count,
        "unmatched_profile_count": unmatched_profiles,
        "profile_no_visit_count": profile_no_visit_count,
        "visit_no_profile_count": visit_no_profile_count,
        "lead_creative_weak_bridge_scope": lead_weak_bridge_count,
    }


def _validate_relationships(datasets: Dict[str, pd.DataFrame], issues: List[Dict[str, Any]]) -> Dict[str, Any]:
    profiles = datasets["profiles_clean_detail"]
    visits = datasets["visits_clean_detail"]
    customer_chain = datasets["customer_chain_main_result"]
    lead_profile = datasets["lead_profile_match_result"]
    ad_attr = datasets["ad_attribution_detail"]
    creative_attr = datasets["creative_attribution_detail"]
    leads = datasets["leads_clean_detail"]

    expected_chain_count = int(len(profiles))
    actual_chain_count = int(len(customer_chain))
    if actual_chain_count != expected_chain_count:
        _record_issue(
            issues,
            severity="error",
            table_name="customer_chain_main_result",
            check_name="customer_chain_row_count_mismatch",
            detail={
                "expected_row_count": expected_chain_count,
                "actual_row_count": actual_chain_count,
            },
        )

    expected_lead_profile_count = int(len(profiles))
    actual_lead_profile_count = int(len(lead_profile))
    if actual_lead_profile_count != expected_lead_profile_count:
        _record_issue(
            issues,
            severity="error",
            table_name="lead_profile_match_result",
            check_name="lead_profile_row_count_mismatch",
            detail={
                "expected_row_count": expected_lead_profile_count,
                "actual_row_count": actual_lead_profile_count,
            },
        )

    expected_attr_count = int(len(leads) + len(customer_chain) + len(visits))
    for table_name, df in {
        "ad_attribution_detail": ad_attr,
        "creative_attribution_detail": creative_attr,
    }.items():
        actual_row_count = int(len(df))
        if actual_row_count != expected_attr_count:
            _record_issue(
                issues,
                severity="error",
                table_name=table_name,
                check_name="attribution_row_count_mismatch",
                detail={
                    "expected_row_count": expected_attr_count,
                    "actual_row_count": actual_row_count,
                },
            )

    return {
        "profiles_row_count": int(len(profiles)),
        "lead_profile_row_count": actual_lead_profile_count,
        "customer_chain_row_count": actual_chain_count,
        "expected_attribution_row_count": expected_attr_count,
        "ad_attribution_row_count": int(len(ad_attr)),
        "creative_attribution_row_count": int(len(creative_attr)),
    }


def validate_etl_outputs(
    engine: Optional[Engine] = None,
    raise_on_error: bool = True,
) -> Dict[str, Any]:
    logger = get_logger("check_etl_outputs")
    engine = engine or get_engine_from_env()

    issues: List[Dict[str, Any]] = []
    table_reports: Dict[str, Dict[str, Any]] = {}
    datasets: Dict[str, pd.DataFrame] = {}

    for table_name in TARGET_TABLES:
        df = _validate_table_basics(engine=engine, table_name=table_name, issues=issues)
        if df is None:
            continue

        datasets[table_name] = df
        table_reports[table_name] = {
            "row_count": int(len(df)),
            "null_rate_checks": _validate_null_rates(table_name=table_name, df=df, issues=issues),
            "status_distributions": _validate_status_distributions(table_name=table_name, df=df, issues=issues),
            "duplicate_checks": _validate_duplicates(table_name=table_name, df=df, issues=issues),
            "string_contract_schema_checks": _validate_string_contract_schema(
                engine=engine,
                table_name=table_name,
                df=df,
                issues=issues,
            ),
            "string_contract_value_checks": _validate_string_contract_values(
                table_name=table_name,
                df=df,
                issues=issues,
            ),
        }

    relationship_checks: Dict[str, Any] = {}
    known_warning_summary: Dict[str, Any] = {}
    if set(TARGET_TABLES).issubset(set(datasets.keys())):
        relationship_checks = _validate_relationships(datasets=datasets, issues=issues)
        known_warning_summary = _validate_known_warnings(datasets=datasets, issues=issues)

    error_count = sum(1 for issue in issues if issue["severity"] == "error")
    warning_count = sum(1 for issue in issues if issue["severity"] == "warning")

    report = {
        "success": error_count == 0,
        "error_count": error_count,
        "warning_count": warning_count,
        "issues": issues,
        "table_reports": table_reports,
        "relationship_checks": relationship_checks,
        "known_warning_summary": known_warning_summary,
    }

    logger.info(
        "ETL validation summary: %s",
        {
            "success": report["success"],
            "error_count": error_count,
            "warning_count": warning_count,
        },
    )

    if raise_on_error and error_count > 0:
        raise ETLValidationError(json.dumps(report, ensure_ascii=False))

    return report


def run_cli(argv: Optional[Iterable[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Validate ETL output tables after pipeline run.")
    parser.add_argument("--json", action="store_true", help="Print validation report as JSON.")
    parser.add_argument(
        "--allow-errors",
        action="store_true",
        help="Do not exit with non-zero status when validation errors exist.",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)

    report = validate_etl_outputs(raise_on_error=not args.allow_errors)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(
            json.dumps(
                {
                    "success": report["success"],
                    "error_count": report["error_count"],
                    "warning_count": report["warning_count"],
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    return 0 if report["success"] or args.allow_errors else 1


def main() -> None:
    raise SystemExit(run_cli())


if __name__ == "__main__":
    main()
