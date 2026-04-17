from __future__ import annotations

from datetime import date, datetime
from typing import Any

from sqlalchemy import inspect
from sqlalchemy.engine import Engine

from .feature_page_errors import FeatureDataUnavailableError, FeatureQueryError


ALL_FILTER_VALUE = "all"


def normalize_optional_text(value: Any) -> str | None:
    if value is None:
        return None

    normalized = str(value).strip()
    return normalized or None


def normalize_filter_value(value: str | None) -> str:
    normalized = normalize_optional_text(value)
    if not normalized:
        return ALL_FILTER_VALUE

    if normalized.lower() == ALL_FILTER_VALUE:
        return ALL_FILTER_VALUE

    return normalized


def serialize_value(value: Any) -> Any:
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    if isinstance(value, date):
        return value.isoformat()
    return value


def parse_iso_date(value: str, field_name: str) -> date:
    normalized = normalize_optional_text(value)
    if not normalized:
        raise FeatureQueryError(f"{field_name} is required.")

    try:
        return datetime.strptime(normalized, "%Y-%m-%d").date()
    except ValueError as exc:
        raise FeatureQueryError(f"{field_name} must be in YYYY-MM-DD format.") from exc


def parse_target_month(value: str, field_name: str = "targetMonth") -> str:
    normalized = normalize_optional_text(value)
    if not normalized:
        raise FeatureQueryError(f"{field_name} is required.")

    try:
        parsed = datetime.strptime(normalized, "%Y-%m")
    except ValueError as exc:
        raise FeatureQueryError(f"{field_name} must be in YYYY-MM format.") from exc

    return parsed.strftime("%Y-%m")


def ensure_tables_available(
    engine: Engine,
    required_tables: list[str] | tuple[str, ...],
    *,
    message: str,
    error_code: str,
) -> None:
    inspector = inspect(engine)
    missing_tables = [table_name for table_name in required_tables if not inspector.has_table(table_name)]
    if missing_tables:
        raise FeatureDataUnavailableError(
            message,
            error_code=error_code,
            details={"missingTables": missing_tables},
        )


def flatten_type_options(type_options: list[dict[str, Any]]) -> dict[str, list[dict[str, str]]]:
    normalized_type_options: list[dict[str, str]] = []
    module_option_map: dict[str, dict[str, str]] = {}

    for type_option in type_options:
        type_value = str(type_option.get("value") or ALL_FILTER_VALUE)
        type_label = str(type_option.get("label") or type_value)
        normalized_type_options.append({"value": type_value, "label": type_label})

        for module_option in type_option.get("modules", []):
            module_value = str(module_option.get("value") or ALL_FILTER_VALUE)
            module_option_map[module_value] = {
                "value": module_value,
                "label": str(module_option.get("label") or module_value),
            }

    ordered_module_options = sorted(
        module_option_map.values(),
        key=lambda item: (item["value"] != ALL_FILTER_VALUE, item["label"]),
    )
    ordered_type_options = sorted(
        normalized_type_options,
        key=lambda item: (item["value"] != ALL_FILTER_VALUE, item["label"]),
    )

    return {
        "typeOptions": ordered_type_options,
        "moduleOptions": ordered_module_options,
    }
