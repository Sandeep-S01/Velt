"""Idempotent startup database migration helper for production environments."""

from __future__ import annotations

import logging
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from sqlalchemy.engine import Engine

logger = logging.getLogger(__name__)

_BASE_DIR = Path(__file__).resolve().parents[2]
_ALEMBIC_INI = _BASE_DIR / "alembic.ini"
_ALEMBIC_SCRIPT_DIR = _BASE_DIR / "alembic"


def _build_alembic_config(database_url: str) -> Config:
    cfg = Config(str(_ALEMBIC_INI))
    cfg.set_main_option("script_location", str(_ALEMBIC_SCRIPT_DIR))
    cfg.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))
    return cfg


def ensure_production_schema(db_engine: Engine, database_url: str) -> None:
    """Stamp legacy pre-Alembic schemas if needed and upgrade to Alembic head."""
    inspector = inspect(db_engine)
    table_names = set(inspector.get_table_names())
    cfg = _build_alembic_config(database_url)

    if "alembic_version" not in table_names and "stores" in table_names:
        store_columns = {col["name"] for col in inspector.get_columns("stores")}
        if "owner_user_id" not in store_columns:
            baseline = "7dd933600ef3" if "index_status" in store_columns else "bba021409edf"
            logger.info("Stamping legacy pre-Alembic database at revision %s", baseline)
            command.stamp(cfg, baseline)

    command.upgrade(cfg, "head")
    logger.info("Database schema is up to date at Alembic head.")
