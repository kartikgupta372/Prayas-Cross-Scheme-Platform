"""Add per-user dataset permissions."""

from alembic import op
import sqlalchemy as sa


revision = "0001_dataset_permissions"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    if sa.inspect(op.get_bind()).has_table("dataset_permissions"):
        return
    op.create_table(
        "dataset_permissions",
        sa.Column("permission_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("dataset_key", sa.String(length=64), nullable=False),
        sa.Column("can_read", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("can_edit", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("can_add", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("changed_by", sa.String(length=64), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"]),
        sa.PrimaryKeyConstraint("permission_id"),
        sa.UniqueConstraint("user_id", "dataset_key", name="uq_user_dataset_permission"),
    )
    op.create_index(
        "ix_dataset_permissions_user_id", "dataset_permissions", ["user_id"]
    )
    op.create_index(
        "ix_dataset_permissions_dataset_key", "dataset_permissions", ["dataset_key"]
    )


def downgrade() -> None:
    if not sa.inspect(op.get_bind()).has_table("dataset_permissions"):
        return
    op.drop_index("ix_dataset_permissions_dataset_key", table_name="dataset_permissions")
    op.drop_index("ix_dataset_permissions_user_id", table_name="dataset_permissions")
    op.drop_table("dataset_permissions")
