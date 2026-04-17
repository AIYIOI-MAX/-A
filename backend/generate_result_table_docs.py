from __future__ import annotations

import re
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.engine import Engine

try:
    from .database import get_engine
except ImportError:
    from database import get_engine  # type: ignore


RESULT_TABLES = [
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

TABLE_COMMENTS = {
    "ads_delivery_clean_detail": "投放清洗明细表",
    "leads_clean_detail": "线索清洗明细表",
    "profiles_clean_detail": "建档清洗明细表",
    "visits_clean_detail": "到院清洗明细表",
    "lead_profile_match_result": "线索与建档匹配结果表",
    "profile_visit_match_result": "建档与到院匹配结果表",
    "customer_chain_main_result": "客户主链结果表",
    "ad_attribution_detail": "广告层归因明细表",
    "creative_attribution_detail": "素材层归因明细表",
}

RESULT_TO_SOURCE = {
    "ads_delivery_clean_detail": "ods_ads_delivery",
    "leads_clean_detail": "ods_leads",
    "profiles_clean_detail": "ods_profiles",
    "visits_clean_detail": "ods_visits",
}

SOURCE_PRECEDENCE = [
    "ods_ads_delivery",
    "ods_leads",
    "ods_profiles",
    "ods_visits",
]

DERIVED_BASE_COMMENTS = {
    "stat_day": "统计日",
    "lead_date": "线索日期",
    "profile_date": "建档日期",
    "visit_cycle_days": "到院周期天数",
    "phone_bridge": "手机号桥接值",
    "wechat_bridge": "微信桥接值",
    "ad_bridge": "广告桥接值",
    "creative_bridge": "素材桥接值",
    "project_bridge": "项目桥接值",
    "ad_attribution_bridge": "广告归因桥接值",
    "creative_attribution_bridge": "素材归因桥接值",
    "any_attribution_bridge": "任一归因桥接值",
    "match_profile": "建档",
    "match_lead": "线索",
    "match_visit": "到院",
    "lead_match_capability": "线索匹配能力",
    "visit_match_capability": "到院匹配能力",
    "profile_match_capability": "建档匹配能力",
    "match_capability": "建档匹配能力",
    "attribution_capability": "归因能力",
    "matched_visit_count_on_profile": "该建档匹配到的到院记录数",
    "lead_match_status": "线索匹配状态",
    "match_status": "匹配状态",
    "match_bridge_type": "匹配桥接类型",
    "match_bridge_priority": "匹配桥接优先级",
    "match_rule_reason": "匹配规则说明",
    "candidate_count": "匹配候选数量",
    "no_match_status": "未匹配状态",
    "profile_main_bridge_status": "建档主桥接状态",
    "amount_status": "金额状态",
    "ownership_status": "归属状态",
    "business_object_type": "归因对象类型",
    "business_object_id": "归因对象业务主键",
    "attribution_status": "归因状态",
    "attribution_bridge_type": "归因桥接类型",
    "no_attribution_reason": "未归因原因",
    "bridge_value_raw": "归因桥接原始值",
    "bridge_value_std": "归因桥接标准化值",
    "ads_lookup_candidate_count": "广告桥接候选投放行数",
    "ads_lookup_has_multiple_rows_flag": "广告桥接是否命中多条投放记录标记",
    "creative_lookup_candidate_count": "素材ID桥接候选投放行数",
    "creative_lookup_has_multiple_rows_flag": "素材ID桥接是否命中多条投放记录标记",
    "creative_name_lookup_candidate_count": "素材名称桥接候选投放行数",
    "creative_name_lookup_has_multiple_rows_flag": "素材名称桥接是否命中多条投放记录标记",
    "matched_ads_delivery_row_key": "匹配到的投放明细行唯一键",
    "matched_ads_delivery_source_row_id": "匹配到的投放明细源表行ID",
    "matched_lead_id": "匹配到的线索ID",
    "matched_lead_id_std": "匹配到的线索ID标准化值",
    "matched_lead_source_row_id": "匹配到的线索源表行ID",
    "matched_lead_phone_raw": "匹配到的线索电话原始值",
    "matched_lead_phone_std": "匹配到的线索电话标准化值",
    "matched_lead_wechat_raw": "匹配到的线索微信原始值",
    "matched_lead_wechat_std": "匹配到的线索微信标准化值",
    "matched_lead_tag_raw": "匹配到的线索标签原始值",
    "matched_lead_created_at_raw": "匹配到的线索创建时间原始值",
    "matched_lead_created_at_std": "匹配到的线索创建时间标准化值",
    "matched_lead_ad_id_raw": "匹配到的线索广告ID原始值",
    "matched_lead_ad_id_std": "匹配到的线索广告ID标准化值",
    "matched_lead_ad_name_raw": "匹配到的线索广告名称原始值",
    "matched_lead_creative_name_raw": "匹配到的线索素材名称原始值",
    "matched_ad_name_raw": "匹配到的广告名称原始值",
    "matched_creative_id_std": "匹配到的素材ID标准化值",
    "matched_creative_name_raw": "匹配到的素材名称原始值",
    "matched_project_id_std": "匹配到的项目ID标准化值",
    "matched_project_name_raw": "匹配到的项目名称原始值",
    "matched_ad_id_std": "匹配到的广告ID标准化值",
    "has_profile_flag": "是否存在建档侧记录标记",
    "has_visit_flag": "是否存在到院侧记录标记",
    "has_any_visit_flag": "是否存在任意到院记录标记",
    "has_first_visit_arrived_flag": "是否存在首次到院标记",
    "has_return_visit_arrived_flag": "是否存在复诊到院标记",
    "visit_count": "匹配到的到院次数",
    "total_received_amount": "匹配到的累计收款金额",
    "first_visit_date": "首次到院日期",
    "first_visit_type": "首次到院类型",
    "first_visit_cycle_days": "首次到院周期天数",
    "_merge": "全连接来源标记",
    "id_profile": "建档侧原始ID",
    "id_visit": "到院侧原始ID",
    "etl_source_table": "ETL来源表",
    "etl_process_name": "ETL处理步骤名",
    "etl_loaded_at": "ETL落库时间",
    "etl_source_table_profile": "建档侧ETL来源表",
    "etl_process_name_profile": "建档侧ETL处理步骤名",
    "etl_loaded_at_profile": "建档侧ETL落库时间",
    "etl_source_table_visit": "到院侧ETL来源表",
    "etl_process_name_visit": "到院侧ETL处理步骤名",
    "etl_loaded_at_visit": "到院侧ETL落库时间",
}

EXPLICIT_COMMENTS = {
    "ads_delivery_source_row_id": "投放明细源表行ID",
    "lead_source_row_id": "线索源表行ID",
    "profile_source_row_id": "建档源表行ID",
    "visit_source_row_id": "到院源表行ID",
    "ads_delivery_row_key": "投放明细行唯一键",
    "visit_row_key": "到院记录行唯一键",
    "has_wechat_flag": "是否有微信号标记",
    "has_multiple_candidates_flag": "是否存在多个匹配候选标记",
    "can_match_lead_by_phone_flag": "是否可通过手机号匹配线索标记",
    "can_match_lead_by_wechat_flag": "是否可通过微信号匹配线索标记",
    "can_match_lead_by_channel_flag": "是否可通过渠道匹配线索标记",
    "can_match_lead_flag": "是否具备线索匹配条件标记",
    "can_match_visit_flag": "是否具备到院匹配条件标记",
    "can_match_profile_flag": "是否具备建档匹配条件标记",
    "has_ad_bridge_flag": "是否具备广告桥接值标记",
    "has_creative_bridge_flag": "是否具备素材桥接值标记",
    "has_project_bridge_flag": "是否具备项目桥接值标记",
    "has_ad_attribution_bridge_flag": "是否具备广告归因桥接值标记",
    "has_creative_attribution_bridge_flag": "是否具备素材归因桥接值标记",
    "has_any_attribution_bridge_flag": "是否具备任一归因桥接值标记",
    "has_ad_attribution_bridge_flag_profile": "建档侧是否具备广告归因桥接值标记",
    "has_creative_attribution_bridge_flag_profile": "建档侧是否具备素材归因桥接值标记",
    "has_any_attribution_bridge_flag_profile": "建档侧是否具备任一归因桥接值标记",
    "has_ad_attribution_bridge_flag_visit": "到院侧是否具备广告归因桥接值标记",
    "has_creative_attribution_bridge_flag_visit": "到院侧是否具备素材归因桥接值标记",
    "has_any_attribution_bridge_flag_visit": "到院侧是否具备任一归因桥接值标记",
    "is_new_customer_lead": "是否新客线索",
    "is_valid_lead": "是否有效线索",
    "is_invalid_lead": "是否无效线索",
    "is_duplicate_lead": "是否重复线索",
    "is_arrived_flag": "是否到院标记",
    "is_first_visit_arrived_flag": "是否首次到院标记",
    "is_return_visit_arrived_flag": "是否复诊到院标记",
    "is_new_customer_visit_flag": "是否新客到院标记",
    "is_first_visit_revenue_flag": "是否首次到院业绩标记",
    "is_return_visit_revenue_flag": "是否复诊业绩标记",
    "is_new_customer_revenue_flag": "是否新客业绩标记",
    "match_capability_status": "建档匹配能力状态",
    "lead_match_capability_status": "线索匹配能力状态",
    "visit_match_capability_status": "到院匹配能力状态",
    "profile_match_capability_status": "建档匹配能力状态",
    "attribution_capability_status": "归因能力状态",
    "attribution_capability_status_profile": "建档侧归因能力状态",
    "attribution_capability_status_visit": "到院侧归因能力状态",
}

USAGE_TEXT = {
    "raw": "保留原始或继承字段，供业务查看与追溯。",
    "std": "ETL 标准化后的字段，供稳定关联、筛选与比对使用。",
    "num": "ETL 数值化后的字段，供汇总统计与计算使用。",
    "flag": "ETL 生成的布尔标记字段，供筛选、统计和审计使用。",
    "status": "ETL 生成的状态标签，用于说明当前记录处理结果或可用性。",
    "row_key": "ETL 生成的行级唯一键，供跨表关联使用。",
    "source_row_id": "保留上游源记录标识，供追溯定位使用。",
    "matched": "记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。",
    "business": "记录归因对象信息，供归因链路核查使用。",
    "bridge": "记录归因桥接值或桥接结果，供归因命中与断点排查使用。",
    "etl": "记录 ETL 落库审计信息，供排障与追溯使用。",
    "derived": "结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。",
}


def load_source_comments(ods_path: Path) -> dict[str, dict[str, str]]:
    text_data = ods_path.read_text(encoding="utf-8")
    table_pattern = re.compile(
        r"CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\) ENGINE=.*?COMMENT='([^']*)';",
        re.S,
    )
    column_pattern = re.compile(r"^\s*(\w+)\s+.+?COMMENT '([^']*)'", re.M)

    result: dict[str, dict[str, str]] = {}
    for table_name, body, _ in table_pattern.findall(text_data):
        result[table_name] = dict(column_pattern.findall(body))
    return result


def load_existing_table_bodies(ddl_path: Path) -> dict[str, str]:
    text_data = ddl_path.read_text(encoding="utf-8")
    table_pattern = re.compile(
        r"DROP TABLE IF EXISTS `([^`]+)`;\s*CREATE TABLE `\1` \((.*?)\) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci(?: COMMENT='[^']*')?;",
        re.S,
    )
    return {table_name: body for table_name, body in table_pattern.findall(text_data)}


def load_live_schema(engine: Engine) -> dict[str, list[dict[str, object]]]:
    sql = text(
        """
        SELECT
            table_name,
            column_name,
            column_type,
            is_nullable,
            ordinal_position
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name IN :tables
        ORDER BY FIELD(
            table_name,
            'ads_delivery_clean_detail',
            'leads_clean_detail',
            'profiles_clean_detail',
            'visits_clean_detail',
            'lead_profile_match_result',
            'profile_visit_match_result',
            'customer_chain_main_result',
            'ad_attribution_detail',
            'creative_attribution_detail'
        ),
        ordinal_position
        """
    ).bindparams(tables=tuple(RESULT_TABLES))

    result: dict[str, list[dict[str, object]]] = {}
    with engine.connect() as conn:
        rows = conn.execute(sql).fetchall()
    for table_name, column_name, column_type, is_nullable, ordinal_position in rows:
        result.setdefault(table_name, []).append(
            {
                "column_name": column_name,
                "column_type": str(column_type).upper(),
                "is_nullable": str(is_nullable) == "YES",
                "ordinal_position": int(ordinal_position),
            }
        )
    return result


def find_source_comment(
    source_comments: dict[str, dict[str, str]],
    table_name: str,
    column_name: str,
) -> tuple[str, str, str] | None:
    preferred_source = RESULT_TO_SOURCE.get(table_name)
    if preferred_source and column_name in source_comments.get(preferred_source, {}):
        return source_comments[preferred_source][column_name], "源表继承", "明确"

    for source_table in SOURCE_PRECEDENCE:
        if column_name in source_comments.get(source_table, {}):
            return source_comments[source_table][column_name], "源表继承", "明确"

    return None


def normalize_comment(comment: str) -> str:
    return (
        comment.replace("素材名字", "素材名称")
        .replace("视频id", "视频ID")
        .replace("图文id", "图文ID")
    )


def infer_comment(
    source_comments: dict[str, dict[str, str]],
    table_name: str,
    column_name: str,
) -> tuple[str, str, str]:
    source_hit = find_source_comment(source_comments, table_name, column_name)
    if source_hit:
        comment, source_kind, confidence = source_hit
        return normalize_comment(comment), source_kind, confidence

    if column_name in EXPLICIT_COMMENTS:
        return EXPLICIT_COMMENTS[column_name], "ETL规则推断", "较高"

    if column_name in DERIVED_BASE_COMMENTS:
        return DERIVED_BASE_COMMENTS[column_name], "ETL规则推断", "较高"

    if column_name.endswith("_profile"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[:-8])
        return f"{base_comment}（建档侧）", "命名推断", "较高"

    if column_name.endswith("_visit"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[:-6])
        return f"{base_comment}（到院侧）", "命名推断", "较高"

    if column_name.endswith("_source_row_id"):
        label_map = {
            "lead": "线索",
            "profile": "建档",
            "visit": "到院",
            "ads_delivery": "投放明细",
        }
        label = label_map.get(column_name[:-14], column_name[:-14])
        return f"{label}源表行ID", "ETL规则推断", "较高"

    if column_name.endswith("_row_key"):
        label_map = {
            "visit": "到院记录",
            "ads_delivery": "投放明细",
        }
        label = label_map.get(column_name[:-8], column_name[:-8])
        return f"{label}行唯一键", "ETL规则推断", "较高"

    if column_name.endswith("_std"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[:-4])
        return f"{base_comment}标准化值", "ETL规则推断", "较高"

    if column_name.endswith("_num"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[:-4])
        return f"{base_comment}数值化结果", "ETL规则推断", "较高"

    if column_name.endswith("_status"):
        base_key = column_name[:-7]
        base_comment = DERIVED_BASE_COMMENTS.get(base_key)
        if base_comment:
            if base_comment.endswith("状态"):
                return base_comment, "ETL规则推断", "较高"
            return f"{base_comment}状态", "ETL规则推断", "较高"
        base_comment, _, _ = infer_comment(source_comments, table_name, base_key)
        if base_comment.endswith("状态"):
            return base_comment, "ETL规则推断", "较高"
        return f"{base_comment}状态", "ETL规则推断", "较高"

    if column_name.endswith("_flag"):
        if column_name.startswith("has_"):
            base_key = column_name[4:-5]
            if base_key in DERIVED_BASE_COMMENTS:
                return f"是否具备{DERIVED_BASE_COMMENTS[base_key]}标记", "ETL规则推断", "较高"
        if column_name.startswith("can_match_"):
            base_comment, _, _ = infer_comment(source_comments, table_name, column_name[10:-5])
            return f"是否可匹配{base_comment}标记", "ETL规则推断", "较高"
        if column_name.startswith("is_"):
            base_comment, _, _ = infer_comment(source_comments, table_name, column_name[3:-5])
            return f"是否{base_comment}标记", "ETL规则推断", "较高"

    if column_name.startswith("matched_") and column_name.endswith("_raw"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[8:-4])
        return f"匹配到的{base_comment}原始值", "ETL规则推断", "较高"

    if column_name.startswith("matched_"):
        base_comment, _, _ = infer_comment(source_comments, table_name, column_name[8:])
        return f"匹配到的{base_comment}", "ETL规则推断", "较高"

    if column_name.startswith("business_object_"):
        return DERIVED_BASE_COMMENTS[column_name], "ETL规则推断", "较高"

    if column_name.startswith("bridge_"):
        return DERIVED_BASE_COMMENTS[column_name], "ETL规则推断", "较高"

    if column_name.startswith("etl_"):
        return DERIVED_BASE_COMMENTS.get(column_name, column_name), "ETL规则推断", "较高"

    if column_name in {"id", "id_profile", "id_visit"}:
        return "原始ID（推断备注，待业务确认）", "命名推断", "待确认"

    fallback = column_name.replace("_", " ")
    return f"{fallback}（推断备注，待业务确认）", "命名推断", "待确认"


def usage_description(
    source_comments: dict[str, dict[str, str]],
    table_name: str,
    column_name: str,
) -> str:
    if table_name in RESULT_TO_SOURCE and find_source_comment(source_comments, table_name, column_name):
        return USAGE_TEXT["raw"]
    if column_name.endswith("_std"):
        return USAGE_TEXT["std"]
    if column_name.endswith("_num"):
        return USAGE_TEXT["num"]
    if column_name.endswith("_flag"):
        return USAGE_TEXT["flag"]
    if column_name.endswith("_status"):
        return USAGE_TEXT["status"]
    if column_name.endswith("_row_key"):
        return USAGE_TEXT["row_key"]
    if column_name.endswith("_source_row_id"):
        return USAGE_TEXT["source_row_id"]
    if column_name.startswith("matched_"):
        return USAGE_TEXT["matched"]
    if column_name.startswith("business_object_"):
        return USAGE_TEXT["business"]
    if column_name.startswith("bridge_") or "bridge" in column_name:
        return USAGE_TEXT["bridge"]
    if column_name.startswith("etl_"):
        return USAGE_TEXT["etl"]
    if table_name in {
        "lead_profile_match_result",
        "profile_visit_match_result",
        "customer_chain_main_result",
        "ad_attribution_detail",
        "creative_attribution_detail",
    }:
        return USAGE_TEXT["derived"]
    return USAGE_TEXT["raw"]


def is_derived_field(
    source_comments: dict[str, dict[str, str]],
    table_name: str,
    column_name: str,
) -> str:
    if table_name in RESULT_TO_SOURCE and find_source_comment(source_comments, table_name, column_name):
        return "否"
    return "是"


def escape_sql_comment(comment: str) -> str:
    return comment.replace("'", "''")


def render_docs(engine: Engine, backend_dir: Path) -> None:
    ods_path = backend_dir / "ods_init.sql"
    ddl_path = backend_dir / "ddl_recommendations.sql"
    dictionary_path = backend_dir / "result_table_field_dictionary.md"

    source_comments = load_source_comments(ods_path=ods_path)
    existing_bodies = load_existing_table_bodies(ddl_path=ddl_path)
    live_schema = load_live_schema(engine=engine)

    ddl_sections: list[str] = []
    dictionary_lines = [
        "# 结果表字段中文字典",
        "",
        "说明：",
        "- 备注来源为“源表继承”时，优先沿用 4 张 ODS 源表已有中文备注。",
        "- 备注来源为“ETL规则推断”时，依据当前 ETL 产出字段规则、匹配链路和归因链路整理。",
        "- 备注来源为“命名推断”时，仅根据字段命名和输出结构推断，建议后续与业务一起复核。",
        "",
        "| 表名 | 字段名 | 中文备注 | 字段类型 | 字段作用说明 | 是否派生字段 | 备注来源 | 置信度 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]

    for table_name in RESULT_TABLES:
        body = existing_bodies[table_name]
        db_columns = {item["column_name"]: item for item in live_schema[table_name]}
        ordered_columns: list[str] = []
        key_lines: list[str] = []

        for raw_line in body.splitlines():
            stripped = raw_line.strip()
            if not stripped:
                continue
            if stripped.startswith("`"):
                column_name = re.match(r"`([^`]+)`", stripped).group(1)  # type: ignore[arg-type]
                ordered_columns.append(column_name)
            else:
                key_lines.append(f"  {stripped.rstrip(',')}")

        column_lines: list[str] = []
        for column_name in ordered_columns:
            column_meta = db_columns[column_name]
            comment, source_kind, confidence = infer_comment(
                source_comments=source_comments,
                table_name=table_name,
                column_name=column_name,
            )
            null_sql = "NULL" if column_meta["is_nullable"] else "NOT NULL"
            column_lines.append(
                f"  `{column_name}` {column_meta['column_type']} {null_sql} COMMENT '{escape_sql_comment(comment)}'"
            )
            dictionary_lines.append(
                f"| {table_name} | {column_name} | {comment} | {column_meta['column_type']} | "
                f"{usage_description(source_comments, table_name, column_name)} | "
                f"{is_derived_field(source_comments, table_name, column_name)} | {source_kind} | {confidence} |"
            )

        all_lines = column_lines + key_lines
        ddl_sections.append(
            "\n".join(
                [
                    f"DROP TABLE IF EXISTS `{table_name}`;",
                    f"CREATE TABLE `{table_name}` (",
                    ",\n".join(all_lines),
                    f") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='{TABLE_COMMENTS[table_name]}';",
                ]
            )
        )

    ddl_header = [
        "-- Formal DDL recommendation generated from current successful ETL output schema.",
        "-- Notes:",
        "-- 1. Column names are frozen to current ETL output names.",
        "-- 2. Types are aligned to the currently verified runnable schema in dashboard_db.",
        "-- 3. Column comments are filled for business readability and export friendliness.",
        "",
    ]

    ddl_path.write_text("\n\n".join(ddl_header + ddl_sections) + "\n", encoding="utf-8")
    dictionary_path.write_text("\n".join(dictionary_lines) + "\n", encoding="utf-8")


def main() -> None:
    backend_dir = Path(__file__).resolve().parent
    render_docs(engine=get_engine(), backend_dir=backend_dir)
    print("Updated ddl_recommendations.sql and result_table_field_dictionary.md")


if __name__ == "__main__":
    main()
