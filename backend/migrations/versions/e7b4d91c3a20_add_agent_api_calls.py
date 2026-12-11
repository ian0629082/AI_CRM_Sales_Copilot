"""add agent api call usage ledger

Revision ID: e7b4d91c3a20
Revises: d6c7a28a9e10
"""

import sqlalchemy as sa
from alembic import op

revision = "e7b4d91c3a20"
down_revision = "d6c7a28a9e10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agent_api_calls",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("model", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_agent_api_calls_owner_id", "agent_api_calls", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_agent_api_calls_owner_id", table_name="agent_api_calls")
    op.drop_table("agent_api_calls")
