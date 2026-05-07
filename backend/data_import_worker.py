from __future__ import annotations

import argparse

from backend.database import get_engine
from backend.data_import_service import (
    execute_data_import_job,
    load_uploads_from_job_workspace,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run data import job in a separate process.")
    parser.add_argument("--job-id", required=True)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    import_mode, uploads = load_uploads_from_job_workspace(args.job_id)
    engine = get_engine()
    execute_data_import_job(
        engine=engine,
        job_id=args.job_id,
        import_mode=import_mode,
        uploads=uploads,
    )


if __name__ == "__main__":
    main()
