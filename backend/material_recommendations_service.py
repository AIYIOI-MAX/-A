from __future__ import annotations

from typing import Any

from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.overview_query_service import (
    OverviewDataUnavailableError,
    OverviewQueryError,
    get_overview_materials,
)


STOP_SCORE_THRESHOLD = 60
STOP_HIGH_PRIORITY_SCORE_THRESHOLD = 50
RETRY_SCORE_THRESHOLD = 75
RETRY_HIGH_PRIORITY_SCORE_THRESHOLD = 85
RECOMMENDATION_HISTORY_START_DATE = "2000-01-01"
STOP_KEYWORDS = ("停投", "暂停", "停止")
RETRY_KEYWORDS = ("复投", "重启", "恢复")


def _normalize_optional_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _to_float(value: Any) -> float | None:
    if value is None or value == "":
        return None

    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _contains_any_keyword(value: str, keywords: tuple[str, ...]) -> bool:
    return any(keyword in value for keyword in keywords)


def _build_reason(item: dict[str, Any], mode: str) -> str:
    parts: list[str] = []
    final_score = _to_float(item.get("finalScore"))
    status = _normalize_optional_text(item.get("status"))
    tag = _normalize_optional_text(item.get("tag"))
    action = _normalize_optional_text(item.get("decisionAction"))
    conclusion = _normalize_optional_text(item.get("decisionConclusion"))

    if status:
        parts.append(f"当前状态：{status}")
    if final_score is not None:
        parts.append(f"评分 {final_score:.0f}")
    if tag:
        parts.append(f"标签：{tag}")
    if action:
        parts.append(f"动作：{action}")
    if conclusion:
        parts.append(conclusion)

    if not parts:
        return "暂无建议原因。"

    prefix = "建议停投" if mode == "stop" else "建议复投"
    return f"{prefix}：{'；'.join(parts)}"


def _is_stop_suggestion(item: dict[str, Any]) -> bool:
    status = _normalize_optional_text(item.get("status"))
    tag = _normalize_optional_text(item.get("tag"))
    action = _normalize_optional_text(item.get("decisionAction"))
    conclusion = _normalize_optional_text(item.get("decisionConclusion"))
    final_score = _to_float(item.get("finalScore"))

    if status != "上线":
        return False

    if final_score is not None and final_score < STOP_SCORE_THRESHOLD:
        return True

    if _contains_any_keyword(tag, STOP_KEYWORDS):
        return True

    return _contains_any_keyword(f"{action} {conclusion}", STOP_KEYWORDS)


def _is_retry_suggestion(item: dict[str, Any]) -> bool:
    status = _normalize_optional_text(item.get("status"))
    tag = _normalize_optional_text(item.get("tag"))
    action = _normalize_optional_text(item.get("decisionAction"))
    conclusion = _normalize_optional_text(item.get("decisionConclusion"))
    final_score = _to_float(item.get("finalScore"))

    if status != "下线":
        return False

    if tag == "复投":
        return True

    if final_score is not None and final_score >= RETRY_SCORE_THRESHOLD:
        return True

    return _contains_any_keyword(f"{action} {conclusion}", RETRY_KEYWORDS)


def _is_high_priority(item: dict[str, Any], mode: str) -> bool:
    tag = _normalize_optional_text(item.get("tag"))
    action = _normalize_optional_text(item.get("decisionAction"))
    conclusion = _normalize_optional_text(item.get("decisionConclusion"))
    final_score = _to_float(item.get("finalScore"))
    combined = f"{tag} {action} {conclusion}"

    if mode == "stop":
        return _contains_any_keyword(combined, STOP_KEYWORDS) or (
            final_score is not None and final_score < STOP_HIGH_PRIORITY_SCORE_THRESHOLD
        )

    return tag == "复投" or (
        final_score is not None and final_score >= RETRY_HIGH_PRIORITY_SCORE_THRESHOLD
    )


def _build_suggestion_item(item: dict[str, Any], mode: str) -> dict[str, Any]:
    return {
        "canonicalMaterialName": _normalize_optional_text(item.get("canonicalMaterialName")),
        "primaryMaterialName": _normalize_optional_text(item.get("primaryMaterialName")),
        "typeName": _normalize_optional_text(item.get("typeName")),
        "moduleName": _normalize_optional_text(item.get("moduleName")),
        "firstOnlineDate": _normalize_optional_text(item.get("firstOnlineDate")),
        "lastOnlineDate": _normalize_optional_text(item.get("lastOnlineDate")),
        "currentRoundStartDate": _normalize_optional_text(item.get("currentRoundStartDate")),
        "historicalPlanCount": int(item.get("historicalPlanCount") or 0),
        "status": _normalize_optional_text(item.get("status")),
        "tag": _normalize_optional_text(item.get("tag")),
        "finalScore": _to_float(item.get("finalScore")),
        "decisionAction": _normalize_optional_text(item.get("decisionAction")),
        "decisionConclusion": _normalize_optional_text(item.get("decisionConclusion")),
        "spend": _to_float(item.get("spend")),
        "messageOpen": _to_float(item.get("messageOpen")),
        "messageLead": _to_float(item.get("messageLead")),
        "invalidLead": _to_float(item.get("invalidLead")),
        "validLead": _to_float(item.get("validLead")),
        "profileCreate": _to_float(item.get("profileCreate")),
        "firstVisit": _to_float(item.get("firstVisit")),
        "firstDeal": _to_float(item.get("firstDeal")),
        "firstUnitPrice": _to_float(item.get("firstUnitPrice")),
        "newRevenue": _to_float(item.get("newRevenue")),
        "roi": _to_float(item.get("roi")),
        "isHighPriority": _is_high_priority(item, mode),
        "suggestionReason": _build_reason(item, mode),
    }


def _sort_key(item: dict[str, Any]) -> tuple[int, float, float]:
    final_score = _to_float(item.get("finalScore"))
    spend = _to_float(item.get("spend"))
    return (
        0 if item.get("isHighPriority") else 1,
        -(final_score if final_score is not None else -1),
        -(spend if spend is not None else 0),
    )


def get_material_recommendations(
    engine,
    *,
    start_date: str,
    end_date: str,
    judgment_date: str | None = None,
    selected_type: str = "all",
    selected_module: str = "all",
) -> dict[str, Any]:
    effective_end_date = judgment_date or end_date

    try:
        materials = get_overview_materials(
            engine=engine,
            start_date=RECOMMENDATION_HISTORY_START_DATE,
            end_date=effective_end_date,
            selected_type=selected_type,
            selected_module=selected_module,
            keyword=None,
            reference_date=effective_end_date,
        )
    except OverviewQueryError as exc:
        raise FeatureQueryError(str(exc)) from exc
    except OverviewDataUnavailableError as exc:
        raise FeatureDataUnavailableError(
            str(exc),
            error_code=exc.error_code,
            status_code=exc.status_code,
            details=exc.details,
        ) from exc

    stop_suggestions = sorted(
        [_build_suggestion_item(item, "stop") for item in materials if _is_stop_suggestion(item)],
        key=_sort_key,
    )
    retry_suggestions = sorted(
        [_build_suggestion_item(item, "retry") for item in materials if _is_retry_suggestion(item)],
        key=_sort_key,
    )
    high_priority_count = sum(
        1 for item in [*stop_suggestions, *retry_suggestions] if item["isHighPriority"]
    )

    return {
        "summary": {
            "stopSuggestionCount": len(stop_suggestions),
            "retrySuggestionCount": len(retry_suggestions),
            "highPrioritySuggestionCount": high_priority_count,
        },
        "stopSuggestions": stop_suggestions,
        "retrySuggestions": retry_suggestions,
    }
