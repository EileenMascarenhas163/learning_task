# Index Optimization Rationale & Query Plan Analysis

This document provides the technical justification and query execution plan impact for each database index configured in RetailCo.

---

## 1. Customer Order History (`idx_orders_customer_created`)
- **DDL:** `CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);`
- **Target Query:** `SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50;`
- **Without Index:** The database performs a full table scan across all customer orders, filters matching records, and writes them to a temporary disk or memory buffer for sorting (`USE TEMP B-TREE FOR ORDER BY` / `Using filesort`).
- **With Index:** The compound index physically arranges B-tree nodes by `customer_id` first, and chronological order (`created_at DESC`) second. The database performs an indexed range scan directly along the sorted leaf nodes, completely eliminating the sorting phase.

---

## 2. Multi-Warehouse Inventory Lookup (`idx_inventory_product_centre`)
- **DDL:** `CREATE INDEX idx_inventory_product_centre ON inventory (product_id, centre_id);`
- **Target Query:** `SELECT * FROM inventory WHERE product_id = ? AND centre_id = ?;`
- **Without Index:** Requires scanning the entire inventory table across all regional warehouses. Under concurrent order placement, this causes broad lock contention.
- **With Index:** Enables a deterministic O(log N) point seek. When pessimistic locking (`SELECT ... FOR UPDATE`) is executed, locks are isolated to the exact row without page-level lock escalation.

---

## 3. Product Catalog Filter & Sort (`idx_products_category_price`)
- **DDL:** `CREATE INDEX idx_products_category_price ON products (category, price);`
- **Target Query:** `SELECT * FROM products WHERE category = ? ORDER BY price ASC LIMIT 20;`
- **Without Index:** Full scan across all catalog items followed by memory sorting.
- **With Index:** Enables index-only filtering by `category`, streaming rows that are already pre-sorted by price.

---

## 4. Order Shipment Tracking (`idx_shipments_order_id`)
- **DDL:** `CREATE INDEX idx_shipments_order_id ON shipments (order_id);`
- **Target Query:** `SELECT * FROM shipments WHERE order_id = ?;`
- **Without Index:** Scans all courier manifests to find shipments associated with an order.
- **With Index:** Immediate index seek resolving tracking cards in sub-millisecond response time.

---

## 5. Order Payment Reconciliation (`idx_payments_order_id`)
- **DDL:** `CREATE INDEX idx_payments_order_id ON payments (order_id);`
- **Target Query:** `SELECT * FROM payments WHERE order_id = ?;`
- **Without Index:** Linear scan across historical transactions.
- **With Index:** Direct index lookup for transaction status validation.