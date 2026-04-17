from __future__ import annotations

import os
from typing import Dict, List

from sqlalchemy import inspect

try:
    from .etl_utils import get_engine_from_env
except ImportError:
    from etl_utils import get_engine_from_env  # type: ignore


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

DATE_ONLY_COLUMNS = {
    "stat_day_std",
    "lead_date_std",
    "profile_date_std",
}

LONG_TEXT_COLUMNS = {
    "customer_info",
    "customer_info_profile",
    "customer_info_visit",
    "extra_info",
    "latest_follow_up_record",
    "latest_lead_record",
    "matched_lead_ad_name_raw",
    "matched_lead_creative_name_raw",
    "matched_ad_name_raw",
    "matched_creative_name_raw",
    "matched_project_name_raw",
}

STATUS_LIKE_PATTERNS = (
    "_status",
    "_reason",
    "_type",
    "_bridge_type",
    "_capability_status",
)

NAME_LIKE_PATTERNS = (
    "_name",
    "_name_std",
    "customer_name",
    "project_name",
    "ad_name",
    "creative_name",
    "module_name",
    "type_name",
    "city_name",
    "region_name",
)

BRIDGE_KEY_COLUMNS = {
    "ads_delivery_row_key",
    "lead_id",
    "lead_id_std",
    "phone",
    "phone_std",
    "wechat",
    "wechat_std",
    "ad_id",
    "ad_id_std",
    "advertiser_id_std",
    "ad_plan_id_std",
    "content_id_std",
    "video_id_std",
    "image_text_id_std",
    "card_no",
    "card_no_std",
    "mobile_phone",
    "mobile_phone_std",
    "wechat_id",
    "wechat_id_std",
    "plan_source",
    "plan_source_std",
    "creative_source",
    "creative_source_std",
    "source_creative_std",
    "visit_row_key",
    "customer_card_no",
    "customer_card_no_std",
    "visit_plan",
    "visit_plan_std",
    "visit_creative",
    "visit_creative_std",
    "matched_lead_id",
    "matched_lead_id_std",
    "matched_ads_delivery_row_key",
    "matched_creative_id_std",
    "matched_ad_id_std",
    "matched_project_id_std",
    "business_object_id",
    "bridge_value_std",
    "bridge_value_raw",
}

RAW_IDENTIFIER_COLUMNS = {
    "advertiser_id",
    "ad_id",
    "ad_plan_id",
    "content_id",
    "video_id",
    "image_text_id",
    "creative_id",
    "project_id",
    "matched_lead_ad_id_raw",
}

SOURCE_ROW_ID_COLUMNS = {
    "id",
    "lead_source_row_id",
    "profile_source_row_id",
    "visit_source_row_id",
    "ads_delivery_source_row_id",
    "matched_ads_delivery_source_row_id",
}

COUNT_COLUMNS = {
    "lead_submit_count",
    "lead_call_count",
    "candidate_count",
    "matched_visit_count_on_profile",
    "visit_count",
    "ads_lookup_candidate_count",
    "creative_lookup_candidate_count",
    "creative_name_lookup_candidate_count",
}

DECIMAL_LIKE_PATTERNS = (
    "amount",
    "revenue",
    "cost",
)

INDEXES: Dict[str, List[Dict[str, object]]] = {
    "ads_delivery_clean_detail": [
        {"name": "uk_ads_delivery_row_key", "columns": ["ads_delivery_row_key"], "unique": True},
        {"name": "idx_ads_ad_id_std", "columns": ["ad_id_std"]},
        {"name": "idx_ads_creative_id_std", "columns": ["creative_id_std"]},
        {"name": "idx_ads_project_id_std", "columns": ["project_id_std"]},
        {"name": "idx_ads_stat_date_ad", "columns": ["stat_date_std", "ad_id_std"]},
        {"name": "idx_ads_ownership_status", "columns": ["ownership_status"]},
    ],
    "leads_clean_detail": [
        {"name": "uk_leads_source_row_id", "columns": ["lead_source_row_id"], "unique": True},
        {"name": "idx_leads_phone_std", "columns": ["phone_std"]},
        {"name": "idx_leads_wechat_std", "columns": ["wechat_std"]},
        {"name": "idx_leads_ad_id_std", "columns": ["ad_id_std"]},
        {"name": "idx_leads_lead_created_at_std", "columns": ["lead_created_at_std"]},
        {"name": "idx_leads_match_capability_status", "columns": ["match_capability_status"]},
        {"name": "idx_leads_attribution_capability_status", "columns": ["attribution_capability_status"]},
    ],
    "profiles_clean_detail": [
        {"name": "uk_profiles_source_row_id", "columns": ["profile_source_row_id"], "unique": True},
        {"name": "idx_profiles_card_no_std", "columns": ["card_no_std"]},
        {"name": "idx_profiles_mobile_phone_std", "columns": ["mobile_phone_std"]},
        {"name": "idx_profiles_wechat_id_std", "columns": ["wechat_id_std"]},
        {"name": "idx_profiles_plan_source_std", "columns": ["plan_source_std"]},
        {"name": "idx_profiles_creative_source_std", "columns": ["creative_source_std"]},
        {"name": "idx_profiles_profile_created_at_std", "columns": ["profile_created_at_std"]},
        {"name": "idx_profiles_lead_match_capability_status", "columns": ["lead_match_capability_status"]},
        {"name": "idx_profiles_profile_main_bridge_status", "columns": ["profile_main_bridge_status"]},
    ],
    "visits_clean_detail": [
        {"name": "uk_visits_row_key", "columns": ["visit_row_key"], "unique": True},
        {"name": "idx_visits_customer_card_no_std", "columns": ["customer_card_no_std"]},
        {"name": "idx_visits_visit_plan_std", "columns": ["visit_plan_std"]},
        {"name": "idx_visits_visit_creative_std", "columns": ["visit_creative_std"]},
        {"name": "idx_visits_visit_date_std", "columns": ["visit_date_std"]},
        {"name": "idx_visits_visit_type", "columns": ["visit_type"]},
        {"name": "idx_visits_amount_status", "columns": ["amount_status"]},
        {"name": "idx_visits_card_date", "columns": ["customer_card_no_std", "visit_date_std"]},
    ],
    "lead_profile_match_result": [
        {"name": "uk_lead_profile_profile_source_row_id", "columns": ["profile_source_row_id"], "unique": True},
        {"name": "idx_lead_profile_card_no_std", "columns": ["card_no_std"]},
        {"name": "idx_lead_profile_mobile_phone_std", "columns": ["mobile_phone_std"]},
        {"name": "idx_lead_profile_wechat_id_std", "columns": ["wechat_id_std"]},
        {"name": "idx_lead_profile_matched_lead_id_std", "columns": ["matched_lead_id_std"]},
        {"name": "idx_lead_profile_match_status", "columns": ["match_status"]},
        {"name": "idx_lead_profile_no_match_status", "columns": ["no_match_status"]},
        {"name": "idx_lead_profile_bridge_type", "columns": ["match_bridge_type"]},
        {"name": "idx_lead_profile_created_at_std", "columns": ["profile_created_at_std"]},
    ],
    "profile_visit_match_result": [
        {"name": "idx_profile_visit_profile_source_row_id", "columns": ["profile_source_row_id"]},
        {"name": "idx_profile_visit_visit_row_key", "columns": ["visit_row_key"]},
        {"name": "idx_profile_visit_card_no_std", "columns": ["card_no_std"]},
        {"name": "idx_profile_visit_customer_card_no_std", "columns": ["customer_card_no_std"]},
        {"name": "idx_profile_visit_match_status", "columns": ["match_status"]},
        {"name": "idx_profile_visit_no_match_status", "columns": ["no_match_status"]},
        {"name": "idx_profile_visit_visit_date_std", "columns": ["visit_date_std"]},
        {"name": "idx_profile_visit_profile_visit_pair", "columns": ["profile_source_row_id", "visit_row_key"]},
    ],
    "customer_chain_main_result": [
        {"name": "uk_customer_chain_profile_source_row_id", "columns": ["profile_source_row_id"], "unique": True},
        {"name": "idx_customer_chain_card_no_std", "columns": ["card_no_std"]},
        {"name": "idx_customer_chain_matched_lead_id_std", "columns": ["matched_lead_id_std"]},
        {"name": "idx_customer_chain_lead_match_status", "columns": ["lead_match_status"]},
        {"name": "idx_customer_chain_has_any_visit_flag", "columns": ["has_any_visit_flag"]},
        {"name": "idx_customer_chain_profile_created_at_std", "columns": ["profile_created_at_std"]},
        {"name": "idx_customer_chain_lead_visit", "columns": ["lead_match_status", "has_any_visit_flag"]},
    ],
    "ad_attribution_detail": [
        {"name": "uk_ad_attr_object", "columns": ["business_object_type", "business_object_id"], "unique": True},
        {"name": "idx_ad_attr_status", "columns": ["attribution_status"]},
        {"name": "idx_ad_attr_reason", "columns": ["no_attribution_reason"]},
        {"name": "idx_ad_attr_bridge_type", "columns": ["attribution_bridge_type"]},
        {"name": "idx_ad_attr_bridge_value_std", "columns": ["bridge_value_std"]},
        {"name": "idx_ad_attr_matched_ads_delivery_row_key", "columns": ["matched_ads_delivery_row_key"]},
        {"name": "idx_ad_attr_object_status", "columns": ["business_object_type", "attribution_status"]},
    ],
    "creative_attribution_detail": [
        {"name": "uk_creative_attr_object", "columns": ["business_object_type", "business_object_id"], "unique": True},
        {"name": "idx_creative_attr_status", "columns": ["attribution_status"]},
        {"name": "idx_creative_attr_reason", "columns": ["no_attribution_reason"]},
        {"name": "idx_creative_attr_bridge_type", "columns": ["attribution_bridge_type"]},
        {"name": "idx_creative_attr_bridge_value_std", "columns": ["bridge_value_std"]},
        {"name": "idx_creative_attr_matched_ads_delivery_row_key", "columns": ["matched_ads_delivery_row_key"]},
        {"name": "idx_creative_attr_object_status", "columns": ["business_object_type", "attribution_status"]},
    ],
}

DECLARED_COLUMN_SPECS: Dict[str, List[Dict[str, object]]] = {
    "leads_clean_detail": [
        {
            "name": "type_name",
            "type": "VARCHAR(255)",
            "nullable": True,
            "insert_before": "lead_situation",
        },
    ],
    "profiles_clean_detail": [
        {
            "name": "type_name",
            "type": "VARCHAR(255)",
            "nullable": True,
            "insert_before": "ad_type",
        },
    ],
}


def suggest_mysql_type(column_name: str, current_type: str) -> str:
    current_type = current_type.upper()

    if column_name in DATE_ONLY_COLUMNS:
        return "DATE"

    if column_name in SOURCE_ROW_ID_COLUMNS:
        return "BIGINT"

    if "TIME" == current_type:
        return "TIME"

    if column_name.endswith("_loaded_at") or "DATETIME" in current_type:
        return "DATETIME"

    if column_name.endswith("_flag") or column_name.startswith("is_") or column_name.startswith("has_"):
        return "TINYINT(1)"

    if column_name in COUNT_COLUMNS or column_name.endswith("_count") or "_count_num" in column_name:
        return "INT"

    if column_name.endswith("_days") or column_name.endswith("_cycle_days") or column_name.endswith("_cycle_days_std"):
        return "INT"

    if any(token in column_name for token in DECIMAL_LIKE_PATTERNS) or column_name.endswith("_num"):
        return "DECIMAL(18,2)"

    if column_name.endswith("_source_row_id"):
        return "BIGINT"

    if (
        column_name in BRIDGE_KEY_COLUMNS
        or column_name in RAW_IDENTIFIER_COLUMNS
        or column_name.endswith("_id_std")
        or column_name.endswith("_row_key")
    ):
        return "VARCHAR(64)"

    if column_name in LONG_TEXT_COLUMNS:
        return "TEXT"

    if column_name.endswith(STATUS_LIKE_PATTERNS) or column_name in {
        "match_status",
        "no_match_status",
        "business_object_type",
        "visit_type",
        "visit_type_std",
        "ownership_status",
    }:
        return "VARCHAR(128)"

    if column_name.endswith(NAME_LIKE_PATTERNS) or column_name in {
        "channel_name",
        "channel_name_std",
        "traffic_source",
        "traffic_type",
        "interaction_scene",
        "lead_page",
        "developer_name",
        "profile_creator",
        "follow_up_staff",
        "component_type",
        "traffic_entry",
        "deal_project",
        "visit_region",
        "first_demand",
        "first_intent",
        "lead_tag",
        "assignment_status",
        "conversion_status",
        "call_status",
        "lead_stage",
        "ad_type",
        "ad_type_std",
        "order_status",
        "lead_situation",
        "wechat_name",
        "source_creative",
        "source_creative_std",
    }:
        return "VARCHAR(255)"

    if "VARCHAR" in current_type:
        return "VARCHAR(255)"

    if "BIGINT" in current_type:
        return "BIGINT"

    if "DOUBLE" in current_type or "FLOAT" in current_type or "DECIMAL" in current_type:
        return "DECIMAL(18,2)"

    return "TEXT"


def apply_declared_column_specs(
    table_name: str,
    columns: List[Dict[str, object]],
) -> List[Dict[str, object]]:
    declared_specs = DECLARED_COLUMN_SPECS.get(table_name)
    if not declared_specs:
        return [dict(column) for column in columns]

    rendered_columns = [dict(column) for column in columns]
    for spec in declared_specs:
        column_name = str(spec["name"])
        insert_before = str(spec.get("insert_before", ""))

        existing_column = next(
            (dict(column) for column in rendered_columns if str(column["name"]) == column_name),
            {
                "name": column_name,
                "type": spec["type"],
                "nullable": bool(spec.get("nullable", True)),
            },
        )
        existing_column["name"] = column_name
        existing_column["type"] = spec["type"]
        existing_column["nullable"] = bool(spec.get("nullable", True))

        rendered_columns = [
            dict(column)
            for column in rendered_columns
            if str(column["name"]) != column_name
        ]

        insert_at = next(
            (
                index
                for index, column in enumerate(rendered_columns)
                if str(column["name"]) == insert_before
            ),
            len(rendered_columns),
        )
        rendered_columns.insert(insert_at, existing_column)

    return rendered_columns


def render_table_ddl(table_name: str, columns: List[Dict[str, object]]) -> str:
    column_lines = []
    for column in apply_declared_column_specs(table_name=table_name, columns=columns):
        column_name = str(column["name"])
        current_type = str(column["type"])
        nullable = bool(column.get("nullable", True))
        suggested_type = suggest_mysql_type(column_name=column_name, current_type=current_type)
        nullable_sql = "NULL" if nullable else "NOT NULL"
        column_lines.append(f"  `{column_name}` {suggested_type} {nullable_sql}")

    index_lines = []
    for index in INDEXES.get(table_name, []):
        index_sql = "UNIQUE KEY" if index.get("unique") else "KEY"
        columns_sql = ", ".join([f"`{column_name}`" for column_name in index["columns"]])
        index_lines.append(f"  {index_sql} `{index['name']}` ({columns_sql})")

    body_lines = column_lines + index_lines
    body_sql = ",\n".join(body_lines)

    return (
        f"DROP TABLE IF EXISTS `{table_name}`;\n"
        f"CREATE TABLE `{table_name}` (\n"
        f"{body_sql}\n"
        f") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n"
    )


def generate_sql() -> str:
    engine = get_engine_from_env()
    inspector = inspect(engine)

    sections = [
        "-- Formal DDL recommendation generated from current successful ETL output schema.",
        "-- Notes:",
        "-- 1. Column names are frozen to current ETL output names.",
        "-- 2. Types are recommended MySQL production types, not the temporary pandas-inferred types.",
        "-- 3. Indexes focus on bridge keys, attribution keys, status columns, and common filter paths.",
        "",
    ]

    for table_name in TARGET_TABLES:
        columns = inspector.get_columns(table_name)
        sections.append(render_table_ddl(table_name=table_name, columns=columns))

    return "\n".join(sections)


def main() -> None:
    if not os.getenv("DATABASE_URL"):
        raise SystemExit("DATABASE_URL is required to generate DDL recommendations.")
    print(generate_sql())


if __name__ == "__main__":
    main()
