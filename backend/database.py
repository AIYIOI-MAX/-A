from __future__ import annotations

import os

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker


Base = declarative_base()
SessionLocal = sessionmaker(autocommit=False, autoflush=False)

_ENGINE_CACHE: dict[str, Engine] = {}


def get_database_url(env_name: str = "DATABASE_URL") -> str:
    """
    Central SSOT for database connection configuration.
    """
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
