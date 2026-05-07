from __future__ import annotations

import os
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker


Base = declarative_base()
SessionLocal = sessionmaker(autocommit=False, autoflush=False)

_ENGINE_CACHE: dict[str, Engine] = {}
_ENV_LOADED = False


def _parse_env_line(line: str) -> tuple[str, str] | None:
    stripped = line.strip()
    if not stripped or stripped.startswith("#") or "=" not in stripped:
        return None

    key, value = stripped.split("=", 1)
    key = key.strip()
    value = value.strip()
    if not key:
        return None

    if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
        value = value[1:-1]

    return key, value


def _load_local_env() -> None:
    global _ENV_LOADED

    if _ENV_LOADED:
        return

    env_files = (
        Path(__file__).resolve().parent.parent / ".env",
        Path(__file__).resolve().parent / ".env",
    )

    for env_file in env_files:
        if not env_file.exists():
            continue

        for raw_line in env_file.read_text(encoding="utf-8").splitlines():
            parsed = _parse_env_line(raw_line)
            if not parsed:
                continue

            key, value = parsed
            if key and value and key not in os.environ:
                os.environ[key] = value

    _ENV_LOADED = True


def ensure_local_env_loaded() -> None:
    _load_local_env()


def get_optional_env(env_name: str) -> str | None:
    _load_local_env()
    return os.getenv(env_name)


def get_database_url(env_name: str = "DATABASE_URL") -> str:
    """
    Central SSOT for database connection configuration.
    """
    _load_local_env()
    database_url = os.getenv(env_name)
    if not database_url:
        raise RuntimeError(
            f"Environment variable '{env_name}' is not set. "
            "Please configure DATABASE_URL before starting the API or ETL."
        )
    return database_url


def get_engine(env_name: str = "DATABASE_URL") -> Engine:
    """
    Reusable SQLAlchemy engine for both API and ETL layers.
    """
    if env_name not in _ENGINE_CACHE:
        _ENGINE_CACHE[env_name] = create_engine(
            get_database_url(env_name=env_name),
            pool_pre_ping=True,
        )

    return _ENGINE_CACHE[env_name]


def get_session_local(env_name: str = "DATABASE_URL") -> sessionmaker:
    """
    Session factory bound to the same shared engine.
    """
    SessionLocal.configure(bind=get_engine(env_name=env_name))
    return SessionLocal


def get_session(env_name: str = "DATABASE_URL") -> Session:
    """
    Convenience helper for short-lived database sessions.
    """
    return get_session_local(env_name=env_name)()
