"""Add portless ICMP targets and nullable measurements without rewriting TCP rows."""

import sqlalchemy as sa
from alembic import op

revision = "0003_icmp"
down_revision = "0002_monitoring"


def upgrade() -> None:
    op.alter_column("targets", "port", nullable=True)
    op.create_index(
        "uq_targets_icmp_address",
        "targets",
        ["address"],
        unique=True,
        postgresql_where=sa.text("port IS NULL"),
    )
    op.alter_column("check_results", "available", nullable=True)
    op.alter_column("check_results", "latency_ms", nullable=True)
    op.add_column("check_results", sa.Column("packet_loss_pct", sa.Float()))
    op.add_column("check_results", sa.Column("probe_error", sa.String()))
    op.create_check_constraint(
        "ck_loss_range", "check_results", "packet_loss_pct BETWEEN 0 AND 100"
    )
    op.create_check_constraint(
        "ck_probe_error",
        "check_results",
        "(probe_error IS NULL AND available IS NOT NULL) OR "
        "(probe_error IS NOT NULL AND available IS NULL AND latency_ms IS NULL AND packet_loss_pct IS NULL)",
    )
    op.execute(
        "GRANT INSERT (packet_loss_pct, probe_error) ON check_results TO netwatch"
    )


def downgrade() -> None:
    conn = op.get_bind()
    if conn.scalar(
        sa.text(
            "SELECT EXISTS (SELECT FROM targets WHERE port IS NULL) OR "
            "EXISTS (SELECT FROM check_results WHERE probe_error IS NOT NULL)"
        )
    ):
        raise RuntimeError(
            "Downgrade cannot represent ICMP targets or probe errors; archive them first"
        )
    op.drop_constraint("ck_probe_error", "check_results")
    op.drop_constraint("ck_loss_range", "check_results")
    op.drop_column("check_results", "probe_error")
    op.drop_column("check_results", "packet_loss_pct")
    op.alter_column("check_results", "latency_ms", nullable=False)
    op.alter_column("check_results", "available", nullable=False)
    op.drop_index("uq_targets_icmp_address", table_name="targets")
    op.alter_column("targets", "port", nullable=False)
