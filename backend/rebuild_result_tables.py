from __future__ import annotations

import argparse
from pathlib import Path

from sqlalchemy.engine import Engine

try:
    from .database import get_engine
except ImportError:
    from database import get_engine  # type: ignore


def split_sql_statements(sql_text: str) -> list[str]:
    statements: list[str] = []
    current: list[str] = []
    in_single_quote = False
    in_double_quote = False
    escape_next = False

    for char in sql_text:
        current.append(char)

        if escape_next:
            escape_next = False
            continue

        if char == "\\":
            escape_next = True
            continue

        if char == "'" and not in_double_quote:
            in_single_quote = not in_single_quote
            continue

        if char == '"' and not in_single_quote:
            in_double_quote = not in_double_quote
            continue

        if char == ";" and not in_single_quote and not in_double_quote:
            statement = "".join(current).strip()
            if statement:
                statements.append(statement)
            current = []

    trailing = "".join(current).strip()
    if trailing:
        statements.append(trailing)

    return statements


def execute_sql_file(engine: Engine, ddl_path: Path) -> None:
    sql_text = ddl_path.read_text(encoding="utf-8")
    statements = split_sql_statements(sql_text)

    if not statements:
        raise RuntimeError(f"No executable SQL statements found in {ddl_path}")

    with engine.begin() as conn:
        for index, statement in enumerate(statements, start=1):
            first_line = statement.splitlines()[0].strip()
            print(f"[{index}/{len(statements)}] {first_line}")
            # PyMySQL still treats `%` as a formatting token even when no bound
            # parameters are passed, so comments like `50%` must be escaped here.
            conn.exec_driver_sql(statement.replace("%", "%%"))


def main() -> None:
    parser = argparse.ArgumentParser(description="Rebuild ETL result tables from ddl_recommendations.sql")
    parser.add_argument(
        "--ddl",
        default=str(Path(__file__).with_name("ddl_recommendations.sql")),
        help="Path to the DDL file to execute.",
    )
    args = parser.parse_args()

    ddl_path = Path(args.ddl).resolve()
    if not ddl_path.exists():
        raise FileNotFoundError(f"DDL file not found: {ddl_path}")

    engine = get_engine()
    execute_sql_file(engine=engine, ddl_path=ddl_path)
    print(f"Rebuilt result tables from: {ddl_path}")


if __name__ == "__main__":
    main()
