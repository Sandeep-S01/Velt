from types import SimpleNamespace
from unittest.mock import patch

from app.core.migrations import ensure_production_schema


def _fake_inspector(tables: set[str], store_columns: set[str] | None = None):
    cols = [{"name": name} for name in (store_columns or set())]
    return SimpleNamespace(
        get_table_names=lambda: list(tables),
        get_columns=lambda table: cols if table == "stores" else [],
    )


def test_ensure_production_schema_stamps_legacy_7dd_before_upgrade():
    fake = _fake_inspector(
        {"users", "stores", "products", "webhook_events"},
        {"id", "name", "index_status"},
    )
    with (
        patch("app.core.migrations.inspect", return_value=fake),
        patch("app.core.migrations._drop_empty_legacy_table") as mock_drop,
        patch("app.core.migrations.command.stamp") as mock_stamp,
        patch("app.core.migrations.command.upgrade") as mock_upgrade,
    ):
        ensure_production_schema(object(), "postgresql://user:pass@localhost/velt")

    mock_drop.assert_called_once()
    assert mock_drop.call_args.args[1] == "webhook_events"
    mock_stamp.assert_called_once()
    assert mock_stamp.call_args.args[1] == "7dd933600ef3"
    mock_upgrade.assert_called_once()
    assert mock_upgrade.call_args.args[1] == "head"


def test_ensure_production_schema_skips_stamp_when_alembic_version_present():
    fake = _fake_inspector({"alembic_version", "stores"}, {"id", "owner_user_id"})
    with (
        patch("app.core.migrations.inspect", return_value=fake),
        patch("app.core.migrations.command.stamp") as mock_stamp,
        patch("app.core.migrations.command.upgrade") as mock_upgrade,
    ):
        ensure_production_schema(object(), "postgresql://user:pass@localhost/velt")

    mock_stamp.assert_not_called()
    mock_upgrade.assert_called_once()
    assert mock_upgrade.call_args.args[1] == "head"


def test_ensure_production_schema_drops_empty_legacy_tables_even_if_stamped():
    fake = _fake_inspector(
        {"alembic_version", "users", "stores", "products", "webhook_events"},
        {"id", "name", "index_status"},
    )
    with (
        patch("app.core.migrations.inspect", return_value=fake),
        patch("app.core.migrations._drop_empty_legacy_table") as mock_drop,
        patch("app.core.migrations.command.stamp") as mock_stamp,
        patch("app.core.migrations.command.upgrade") as mock_upgrade,
    ):
        ensure_production_schema(object(), "postgresql://user:pass@localhost/velt")

    mock_drop.assert_called_once()
    assert mock_drop.call_args.args[1] == "webhook_events"
    mock_stamp.assert_not_called()
    mock_upgrade.assert_called_once()
    assert mock_upgrade.call_args.args[1] == "head"
