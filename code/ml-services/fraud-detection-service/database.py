"""
Database session factory for the Fraud Detection Service.
Supports MySQL (production) with automatic SQLite fallback for local dev.
"""

import logging
import os
from urllib.parse import quote

from models import Base
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

logger = logging.getLogger(__name__)


def _database_url() -> str:
    """
    DB_URL if set. Otherwise a PostgreSQL URL built from DB_HOST and friends, so the
    password can come from a secret without being URL-encoded by hand. With neither,
    SQLite for local development, which needs no server.
    """
    url = os.getenv("DB_URL")
    if url:
        return url
    if os.getenv("DB_HOST"):
        user = quote(os.environ["DB_USERNAME"], safe="")
        password = quote(os.environ["DB_PASSWORD"], safe="")
        host = os.environ["DB_HOST"]
        port = os.getenv("DB_PORT", "5432")
        name = os.getenv("DB_NAME", "fraud_db")
        return f"postgresql+psycopg2://{user}:{password}@{host}:{port}/{name}"
    return "sqlite:///./fraud_detection_dev.db"


_DB_URL = _database_url()

_connect_args = {"check_same_thread": False} if _DB_URL.startswith("sqlite") else {}

engine = create_engine(
    _DB_URL,
    connect_args=_connect_args,
    pool_pre_ping=True,  # drop stale connections before use
    pool_recycle=3600,  # recycle connections every hour
    echo=os.getenv("SQL_ECHO", "false").lower() == "true",
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db() -> None:
    """Create all tables on first startup if they don't already exist."""
    Base.metadata.create_all(bind=engine)
    logger.info(
        "Database tables initialised (%s)", _DB_URL.split("@")[-1]
    )  # mask credentials


def get_db():
    """FastAPI dependency: yields a DB session and ensures it is closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
