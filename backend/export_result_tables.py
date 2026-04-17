from __future__ import annotations

import argparse
from datetime import datetime
from pathlib import Path

import pandas as pd
from openpyxl.utils import get_column_letter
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


def fetch_column_metadata(engine: Engine, table_name: str) -> list[dict[str, str]]:
    sql = text(
        """
        SELECT
            column_name,
            column_type,
            COALESCE(column_comment, '') AS column_comment
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = :table_name
        ORDER BY ordinal_position
        """
    )
    with engine.connect() as conn:
        rows = conn.execute(sql, {"table_name": table_name}).fetchall()
    return [
        {
            "column_name": row[0],
            "column_type": row[1],
            "column_comment": row[2] or "",
        }
        for row in rows
    ]


def fetch_table_df(engine: Engine, table_name: str) -> pd.DataFrame:
    return pd.read_sql(text(f"SELECT * FROM `{table_name}`"), engine)


def build_export_header(column_name: str, column_comment: str) -> str:
    if column_comment:
        return f"{column_name} | {column_comment}"
    return column_name


def build_dictionary_rows(table_name: str, metadata: list[dict[str, str]]) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for column in metadata:
        comment = column["column_comment"]
        derived = "否"
        source_kind = "源表继承"
        confidence = "明确"
        description = "保留原始或继承字段，供业务查看与追溯。"

        column_name = column["column_name"]
        if any(token in column_name for token in ["_std", "_num", "_flag", "_status", "_row_key", "_source_row_id"]) or column_name.startswith(("matched_", "business_object_", "bridge_", "etl_")):
            derived = "是"
            source_kind = "ETL规则推断"
            confidence = "较高"
            if column_name.endswith("_std"):
                description = "ETL 标准化后的字段，供稳定关联、筛选与比对使用。"
            elif column_name.endswith("_num"):
                description = "ETL 数值化后的字段，供汇总统计与计算使用。"
            elif column_name.endswith("_flag"):
                description = "ETL 生成的布尔标记字段，供筛选、统计和审计使用。"
            elif column_name.endswith("_status"):
                description = "ETL 生成的状态标签，用于说明当前记录处理结果或可用性。"
            elif column_name.endswith("_row_key"):
                description = "ETL 生成的行级唯一键，供跨表关联使用。"
            elif column_name.endswith("_source_row_id"):
                description = "保留上游源记录标识，供追溯定位使用。"
            elif column_name.startswith("matched_"):
                description = "记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。"
            elif column_name.startswith("business_object_") or column_name.startswith("bridge_"):
                description = "记录归因对象或桥接值，供归因链路核查使用。"
            elif column_name.startswith("etl_"):
                description = "记录 ETL 落库审计信息，供排障与追溯使用。"
        elif table_name in {"lead_profile_match_result", "profile_visit_match_result", "customer_chain_main_result", "ad_attribution_detail", "creative_attribution_detail"}:
            derived = "是"
            source_kind = "命名推断"
            confidence = "待确认"
            description = "结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。"

        rows.append(
            {
                "表名": table_name,
                "字段名": column_name,
                "中文备注": comment,
                "字段类型": column["column_type"],
                "字段作用说明": description,
                "是否派生字段": derived,
                "备注来源": source_kind,
                "置信度": confidence,
            }
        )
    return rows


def autosize_worksheet(worksheet) -> None:
    for index, column_cells in enumerate(worksheet.columns, start=1):
        values = ["" if cell.value is None else str(cell.value) for cell in column_cells[:100]]
        max_length = max((len(value) for value in values), default=10)
        worksheet.column_dimensions[get_column_letter(index)].width = min(max(max_length + 2, 12), 40)
    worksheet.freeze_panes = "A2"


def export_tables(engine: Engine, output_dir: Path) -> Path:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    export_root = output_dir / f"result_table_export_{timestamp}"
    export_root.mkdir(parents=True, exist_ok=True)
    csv_dir = export_root / "csv_utf8_sig"
    csv_dir.mkdir(parents=True, exist_ok=True)

    dictionary_rows: list[dict[str, str]] = []

    xlsx_path = export_root / "result_tables.xlsx"
    with pd.ExcelWriter(xlsx_path, engine="openpyxl") as writer:
        for table_name in RESULT_TABLES:
            metadata = fetch_column_metadata(engine=engine, table_name=table_name)
            df = fetch_table_df(engine=engine, table_name=table_name)
            header_map = {
                column["column_name"]: build_export_header(
                    column_name=column["column_name"],
                    column_comment=column["column_comment"],
                )
                for column in metadata
            }
            df_export = df.rename(columns=header_map)
            df_export.to_excel(writer, sheet_name=table_name[:31], index=False)
            dictionary_rows.extend(build_dictionary_rows(table_name=table_name, metadata=metadata))

            csv_path = csv_dir / f"{table_name}.csv"
            df_export.to_csv(csv_path, index=False, encoding="utf-8-sig")

        dictionary_df = pd.DataFrame(dictionary_rows)
        dictionary_df.to_excel(writer, sheet_name="字段字典", index=False)

        workbook = writer.book
        for worksheet in workbook.worksheets:
            autosize_worksheet(worksheet)

    dictionary_df = pd.DataFrame(dictionary_rows)
    dictionary_df.to_csv(export_root / "result_table_field_dictionary.csv", index=False, encoding="utf-8-sig")

    readme_lines = [
        "# 结果表导出说明",
        "",
        f"- 导出时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        "- 主查看文件: `result_tables.xlsx`",
        "- 补充 CSV 目录: `csv_utf8_sig/`",
        "- CSV 编码: `UTF-8 with BOM (utf-8-sig)`，兼顾 Windows/Excel 打开兼容性。",
        "- 推荐优先使用 XLSX 跨设备查看；CSV 更适合程序导入或在支持 UTF-8 的工具中打开。",
    ]
    (export_root / "README.md").write_text("\n".join(readme_lines) + "\n", encoding="utf-8")

    return export_root


def main() -> None:
    parser = argparse.ArgumentParser(description="Export ETL result tables to XLSX and CSV.")
    parser.add_argument(
        "--output-dir",
        default=str(Path(__file__).resolve().parents[1] / "exports"),
        help="Directory that will receive the export folder.",
    )
    args = parser.parse_args()

    engine = get_engine()
    export_root = export_tables(engine=engine, output_dir=Path(args.output_dir).resolve())
    print(f"Export completed: {export_root}")


if __name__ == "__main__":
    main()
