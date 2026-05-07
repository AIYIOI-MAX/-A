# ETL Production Hardening Notes

## Formal Entry Point

- Deprecated legacy entry removed: `backend/etl_job.py`
- Formal ETL entry point: `backend/etl_runner.py`
- Shared database configuration source of truth: `backend/database.py`
- `DATABASE_URL` must be supplied through environment variables before API / ETL startup

## DDL Artifact

- ODS initialization: `backend/ods_init.sql`
- Formal result-table DDL reference: `backend/ddl_recommendations.sql`
- Minimal database bootstrap file: `backend/init.sql`

## Acceptance Script

- File: `backend/check_etl_outputs.py`
- Purpose:
  - verify 9 target tables exist and can be read
  - check row counts are above minimum
  - check key-column null rates
  - output `match_status` / `attribution_status` distributions
  - check duplicate explosion on result-table business keys
  - verify `customer_chain_main_result` row count is consistent with `profiles_clean_detail`
  - verify attribution-layer row counts equal `leads + customer_chain + visits`
- Recommended commands:
  - `python -m backend.check_etl_outputs --json`
  - `python -m backend.check_etl_outputs --allow-errors --json`

## Runner CLI

- List legal steps:
  - `python -m backend.etl_runner --list-steps`
- Run all 9 ETL steps:
  - `python -m backend.etl_runner`
  - `python -m backend.etl_runner --all`
- Run one step:
  - `python -m backend.etl_runner --step clean_leads`
- Run from a step to the end:
  - `python -m backend.etl_runner --from match_lead_profile`
- Run selected steps in provided order:
  - `python -m backend.etl_runner --steps clean_leads,clean_profiles,clean_visits`
- Run validation only:
  - `python -m backend.etl_runner --validate`
- Run ETL then validation:
  - `python -m backend.etl_runner --all --run-check`
  - `python -m backend.etl_runner --all --run-check --allow-validation-errors`

## First Production Run Checklist

### Before Run

- Confirm `DATABASE_URL` is configured in the real runtime environment.
- Confirm target database is the intended schema.
- Confirm 4 ODS source tables are refreshed for the target run window.
- Confirm `backend/ddl_recommendations.sql` has been reviewed and promoted into managed DDL.
- Confirm MySQL account has `SELECT`, `DELETE`, `TRUNCATE`, `INSERT`, and required `ALTER` privileges on target tables.

### Run

- Recommended first-run command:
  - `python -m backend.etl_runner --all --run-check`
- Capture ETL logs and validation output together.

### After Run

- Confirm all 9 result tables exist and row counts are non-zero.
- Confirm validation returns `success=true`.
- Spot-check:
  - `lead_profile_match_result.match_status`
  - `profile_visit_match_result.match_status`
  - `ad_attribution_detail.attribution_status`
  - `creative_attribution_detail.attribution_status`

### Must Stop Immediately

- `DATABASE_URL` is missing or points to the wrong environment.
- Any target table is missing after run.
- Validation returns any `error`.
- Schema drift appears between ETL DataFrame columns and production table columns.

## Remaining Risk List

- Formal DBA-managed DDL and indexes are still recommended before long-term production use.
- Validation should remain part of first-run and release checklists.
- This project still exposes a demo API shell in `backend/main.py`; it is not yet a real dashboard aggregation API.
