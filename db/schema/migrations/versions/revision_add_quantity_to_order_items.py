"""Add quantity to order items.

Revision ID: add_quantity_to_order_items
Revises: <previous_id>
Create Date: 2026-09-10
"""
from alembic import op
import sqlalchemy as sa


def upgrade():
    op.add_column(
        'order_items',
        sa.Column('quantity', sa.Integer(), nullable=False, server_default='1'),
    )
    op.alter_column('order_items', 'quantity', server_default=None)


def downgrade():
    op.drop_column('order_items', 'quantity')
