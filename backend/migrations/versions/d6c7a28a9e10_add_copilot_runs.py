"""記錄 Copilot 查詢與使用量。

Revision ID: d6c7a28a9e10
Revises: c2a38dc97ef1
"""

from alembic import op
import sqlalchemy as sa

revision = "d6c7a28a9e10"
down_revision = "c2a38dc97ef1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "copilot_runs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question", sa.String(length=200), nullable=False),
        sa.Column("input_snapshot", sa.JSON(), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("model", sa.String(length=50), nullable=False),
        sa.Column("prompt_tokens", sa.Integer()),
        sa.Column("completion_tokens", sa.Integer()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_copilot_runs_owner_id", "copilot_runs", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_copilot_runs_owner_id", table_name="copilot_runs")
    op.drop_table("copilot_runs")
