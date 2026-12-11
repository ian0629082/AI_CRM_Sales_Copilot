"""記錄每日跟進摘要寄送，避免同一天重複寄信。

Revision ID: c2a38dc97ef1
Revises: ade829a9044a
"""

from alembic import op
import sqlalchemy as sa

revision = "c2a38dc97ef1"
down_revision = "ade829a9044a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "digest_deliveries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("digest_date", sa.Date(), nullable=False),
        sa.Column("recipient", sa.String(length=255), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("digest_date", "recipient", name="uq_digest_date_recipient"),
    )


def downgrade() -> None:
    op.drop_table("digest_deliveries")
