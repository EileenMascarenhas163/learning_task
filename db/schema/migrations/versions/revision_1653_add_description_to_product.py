"""Add description to products

Revision ID: <revision_id>
Revises: <previous_id>
Create Date: 2026-08-28

"""
from alembic import op
import sqlalchemy as sa

def upgrade():
    op.add_column('products', sa.Column('description', sa.Text(), nullable=True))

def downgrade():
    op.drop_column('products', 'description')