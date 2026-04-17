# backend/etl_runner.py
from __future__ import annotations

import argparse
from typing import Callable, Iterable, List, Tuple

try:
    from .etl_utils import get_engine_from_env, get_logger
    from .check_etl_outputs import validate_etl_outputs
    from .build_overview_read_models import save_overview_read_models
    from .build_account_operation_read_model import save_account_operation_daily_fact
    from .clean_leads import save_leads_clean_detail
    from .clean_profiles import save_profiles_clean_detail
    from .clean_visits import save_visits_clean_detail
    from .clean_ads_delivery import save_ads_delivery_clean_detail
    from .match_lead_profile import save_lead_profile_match_result
    from .match_profile_visit import save_profile_visit_match_result
    from .build_customer_chain import save_customer_chain_main_result
    from .build_ad_attribution import save_ad_attribution_detail
    from .build_creative_attribution import save_creative_attribution_detail
except ImportError:
    from etl_utils import get_engine_from_env, get_logger  # type: ignore
    from check_etl_outputs import validate_etl_outputs  # type: ignore
    from build_overview_read_models import save_overview_read_models  # type: ignore
    from build_account_operation_read_model import save_account_operation_daily_fact  # type: ignore
    from clean_leads import save_leads_clean_detail  # type: ignore
    from clean_profiles import save_profiles_clean_detail  # type: ignore
    from clean_visits import save_visits_clean_detail  # type: ignore
    from clean_ads_delivery import save_ads_delivery_clean_detail  # type: ignore
    from match_lead_profile import save_lead_profile_match_result  # type: ignore
    from match_profile_visit import save_profile_visit_match_result  # type: ignore
    from build_customer_chain import save_customer_chain_main_result  # type: ignore
    from build_ad_attribution import save_ad_attribution_detail  # type: ignore
    from build_creative_attribution import save_creative_attribution_detail  # type: ignore


StepFunc = Callable[..., object]


def _build_pipeline() -> List[Tuple[str, StepFunc]]:
    """
    仅做调度，不重复实现业务逻辑。
    执行顺序沿用已锁定产表顺序。
    """
    return [
        ("clean_leads", save_leads_clean_detail),
        ("clean_profiles", save_profiles_clean_detail),
        ("clean_visits", save_visits_clean_detail),
        ("clean_ads_delivery", save_ads_delivery_clean_detail),
        ("build_overview_read_models", save_overview_read_models),
        ("build_account_operation_read_model", save_account_operation_daily_fact),
        ("match_lead_profile", save_lead_profile_match_result),
        ("match_profile_visit", save_profile_visit_match_result),
        ("build_customer_chain", save_customer_chain_main_result),
        ("build_ad_attribution", save_ad_attribution_detail),
        ("build_creative_attribution", save_creative_attribution_detail),
    ]


def get_step_names() -> List[str]:
    return [step_name for step_name, _ in _build_pipeline()]


def _normalize_selected_steps(step_names: Iterable[str]) -> List[Tuple[str, StepFunc]]:
    pipeline_map = {step_name: step_func for step_name, step_func in _build_pipeline()}

    requested = [step_name.strip() for step_name in step_names if step_name and step_name.strip()]
    if not requested:
        raise ValueError("step_names cannot be empty.")

    unknown_steps = [step_name for step_name in requested if step_name not in pipeline_map]
    if unknown_steps:
        raise ValueError(f"Unknown step_name(s): {unknown_steps}")

    return [(step_name, pipeline_map[step_name]) for step_name in requested]


def run_step(step_name: str, step_func: StepFunc, engine) -> None:
    logger = get_logger("etl_runner")
    logger.info("=== START STEP: %s ===", step_name)
    try:
        step_func(engine=engine)
        logger.info("=== SUCCESS STEP: %s ===", step_name)
    except Exception as exc:
        logger.exception("=== FAILED STEP: %s | error=%s ===", step_name, exc)
        raise


def run_validate(raise_on_error: bool = True) -> dict:
    logger = get_logger("etl_runner")
    engine = get_engine_from_env()
    logger.info("ETL validation start.")
    report = validate_etl_outputs(engine=engine, raise_on_error=raise_on_error)
    logger.info(
        "ETL validation finished. success=%s error_count=%s warning_count=%s",
        report["success"],
        report["error_count"],
        report["warning_count"],
    )
    return report


def run_all(validate: bool = False, raise_on_validation_error: bool = True) -> None:
    logger = get_logger("etl_runner")
    engine = get_engine_from_env()

    pipeline = _build_pipeline()
    logger.info("ETL pipeline start. total_steps=%s", len(pipeline))

    for step_name, step_func in pipeline:
        run_step(step_name=step_name, step_func=step_func, engine=engine)

    if validate:
        logger.info("ETL pipeline completed. validation enabled, running acceptance checks.")
        validate_etl_outputs(engine=engine, raise_on_error=raise_on_validation_error)

    logger.info("ETL pipeline finished successfully.")


def run_from(step_name: str) -> None:
    logger = get_logger("etl_runner")
    engine = get_engine_from_env()
    pipeline = _build_pipeline()

    step_names = [name for name, _ in pipeline]
    if step_name not in step_names:
        raise ValueError(f"Unknown step_name: {step_name}")

    start_index = step_names.index(step_name)
    selected_pipeline = pipeline[start_index:]

    logger.info(
        "ETL pipeline start from step=%s. selected_steps=%s",
        step_name,
        [name for name, _ in selected_pipeline],
    )
    for selected_step_name, step_func in selected_pipeline:
        run_step(step_name=selected_step_name, step_func=step_func, engine=engine)

    logger.info("ETL pipeline run_from finished successfully. start_step=%s", step_name)


def run_selected(step_names: Iterable[str]) -> None:
    logger = get_logger("etl_runner")
    engine = get_engine_from_env()
    selected_pipeline = _normalize_selected_steps(step_names)

    logger.info(
        "ETL pipeline selected run start. selected_steps=%s",
        [name for name, _ in selected_pipeline],
    )
    for step_name, step_func in selected_pipeline:
        run_step(step_name=step_name, step_func=step_func, engine=engine)

    logger.info("ETL pipeline selected run finished successfully.")


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Run the formal ETL pipeline.")
    parser.add_argument("--all", action="store_true", help="Run all ETL steps.")
    parser.add_argument("--step", help="Run exactly one ETL step by name.")
    parser.add_argument(
        "--from",
        dest="from_step",
        help="Run from the specified ETL step through the end of the pipeline.",
    )
    parser.add_argument(
        "--steps",
        help="Run a comma-separated list of ETL steps in the provided order.",
    )
    parser.add_argument("--validate", action="store_true", help="Run validation only.")
    parser.add_argument(
        "--run-check",
        action="store_true",
        help="Run ETL first, then execute validation.",
    )
    parser.add_argument(
        "--allow-validation-errors",
        action="store_true",
        help="Do not raise on validation errors during validate/check phases.",
    )
    parser.add_argument(
        "--list-steps",
        action="store_true",
        help="List all legal ETL step names and exit.",
    )
    return parser


def _post_run_validation(enabled: bool, allow_validation_errors: bool) -> None:
    if not enabled:
        return
    run_validate(raise_on_error=not allow_validation_errors)


def main(argv: Iterable[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(list(argv) if argv is not None else None)

    selected_actions = [
        bool(args.all),
        bool(args.step),
        bool(args.from_step),
        bool(args.steps),
        bool(args.validate),
        bool(args.list_steps),
    ]
    if sum(selected_actions) > 1:
        parser.error("Choose only one primary action from --all / --step / --from / --steps / --validate / --list-steps.")

    try:
        if args.list_steps:
            for step_name in get_step_names():
                print(step_name)
            return 0

        if args.validate:
            run_validate(raise_on_error=not args.allow_validation_errors)
            return 0

        if args.step:
            run_selected([args.step])
            _post_run_validation(enabled=args.run_check, allow_validation_errors=args.allow_validation_errors)
            return 0

        if args.from_step:
            run_from(args.from_step)
            _post_run_validation(enabled=args.run_check, allow_validation_errors=args.allow_validation_errors)
            return 0

        if args.steps:
            run_selected(args.steps.split(","))
            _post_run_validation(enabled=args.run_check, allow_validation_errors=args.allow_validation_errors)
            return 0

        run_all(
            validate=args.run_check,
            raise_on_validation_error=not args.allow_validation_errors,
        )
        return 0
    except Exception as exc:
        logger = get_logger("etl_runner")
        logger.exception("ETL runner CLI failed: %s", exc)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
