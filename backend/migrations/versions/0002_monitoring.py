"""Persist explicitly configured endpoints and TCP observations."""

import sqlalchemy as sa
from alembic import op

revision = "0002_monitoring"
down_revision = "0001_foundation"


def upgrade() -> None:
    if not op.get_bind().scalar(
        sa.text("SELECT has_schema_privilege('netwatch','public','USAGE')")
    ):
        raise RuntimeError(
            "Apply the documented M0.1 schema usage grant before upgrading"
        )
    op.create_table(
        "targets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("address", sa.String(), nullable=False),
        sa.Column("port", sa.Integer(), nullable=False),
        sa.CheckConstraint("port BETWEEN 1 AND 65535"),
        sa.UniqueConstraint("address", "port"),
    )
    op.create_table(
        "check_results",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column(
            "target_id", sa.Integer(), sa.ForeignKey("targets.id"), nullable=False
        ),
        sa.Column("checked_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("available", sa.Boolean(), nullable=False),
        sa.Column("latency_ms", sa.Float(), nullable=False),
        sa.CheckConstraint("latency_ms >= 0"),
    )
    op.create_index(
        "ix_check_results_target_id_id", "check_results", ["target_id", "id"]
    )
    op.execute("GRANT SELECT, INSERT (address, port) ON targets TO netwatch")
    op.execute(
        "GRANT SELECT, INSERT (target_id, checked_at, available, latency_ms) ON check_results TO netwatch"
    )
    op.execute(
        "GRANT USAGE ON SEQUENCE targets_id_seq, check_results_id_seq TO netwatch"
    )


def downgrade() -> None:
    op.drop_table("check_results")
    op.drop_table("targets")
