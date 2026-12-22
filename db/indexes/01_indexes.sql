-- ============================================================================
-- RetailCo Production Index Optimization Script
-- Accelerates high-frequency filters, joins, and sorting operations.
-- ============================================================================

USE retailco_db;

-- 1. Index on orders table for customer order history sorted by newest first
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);

-- 2. Compound index on inventory for multi-warehouse stock lookups and reservations
CREATE INDEX idx_inventory_product_centre ON inventory (product_id, centre_id);

-- 3. Composite index on products for category filtering with price sorting
CREATE INDEX idx_products_category_price ON products (category, price);

-- 4. Foreign key index on shipments to speed up package tracking by order ID
CREATE INDEX idx_shipments_order_id ON shipments (order_id);

-- 5. Foreign key index on payments to speed up payment lookups by order ID
CREATE INDEX idx_payments_order_id ON payments (order_id);
