-- ============================================================================
-- RetailCo Base Relational Schema
-- Includes engine-level data integrity constraints, CHECK clauses, and foreign keys.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS retailco_db;
USE retailco_db;

-- 1. Customers Table
CREATE TABLE IF NOT EXISTS customers (
    customer_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100),
    phone_number VARCHAR(20) CHECK (phone_number REGEXP '^[0-9\\-\\+]{9,15}$'),
    hashed_password VARCHAR(255) NOT NULL DEFAULT 'password123'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- 2. Fulfilment Centres Table
CREATE TABLE IF NOT EXISTS fulfilment_centres (
    centre_id VARCHAR(50) PRIMARY KEY,
    city VARCHAR(100) NOT NULL,
    capacity INT NOT NULL CHECK (capacity >= 0),
    current_load INT NOT NULL DEFAULT 0 CHECK (current_load >= 0),
    location VARCHAR(255),
    CONSTRAINT chk_centre_load CHECK (current_load <= capacity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Products Table
CREATE TABLE IF NOT EXISTS products (
    product_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL CHECK (price > 0.00),
    category VARCHAR(100),
    weight DECIMAL(10, 2) CHECK (weight >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Inventory Table
CREATE TABLE IF NOT EXISTS inventory (
    inventory_id VARCHAR(50) PRIMARY KEY,
    product_id VARCHAR(50) NOT NULL,
    centre_id VARCHAR(50) NOT NULL,
    quantity_available INT NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
    quantity_reserved INT NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
    status VARCHAR(50) NOT NULL CHECK (status IN ('in-stock', 'out-stock')),
    CONSTRAINT fk_inv_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT,
    CONSTRAINT fk_inv_centre FOREIGN KEY (centre_id) REFERENCES fulfilment_centres(centre_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    order_id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('placed', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0.00),
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Order Items Table (Junction Table)
CREATE TABLE IF NOT EXISTS order_items (
    order_id VARCHAR(50) NOT NULL,
    product_id VARCHAR(50) NOT NULL,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    PRIMARY KEY (order_id, product_id),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Payments Table
CREATE TABLE IF NOT EXISTS payments (
    payment_id VARCHAR(50) PRIMARY KEY,
    order_id VARCHAR(50) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0.00),
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('Credit Card', 'Bank Transfer', 'UPI', 'Cash on Delivery')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'authorised', 'completed', 'failed', 'refunded')),
    CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Shipments Table
CREATE TABLE IF NOT EXISTS shipments (
    shipment_id VARCHAR(50) PRIMARY KEY,
    order_id VARCHAR(50) NOT NULL,
    carrier VARCHAR(100),
    tracking_number VARCHAR(100) CHECK (tracking_number REGEXP '^[A-Z0-9]{10,20}$'),
    status VARCHAR(20) NOT NULL CHECK (status IN ('created', 'in-transit', 'delivered', 'cancelled')),
    estimated_delivery_date TIMESTAMP NULL,
    CONSTRAINT fk_shipments_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 8. Support Tickets Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS support_tickets (
    ticket_id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50) NOT NULL,
    order_id VARCHAR(50) NULL,
    category VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    resolution_notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ticket_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
    CONSTRAINT fk_ticket_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE SET NULL,
    CONSTRAINT chk_ticket_status CHECK (status IN ('OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED')),
    CONSTRAINT chk_ticket_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
    CONSTRAINT chk_ticket_category CHECK (category IN ('CANCELLATION', 'RETURN', 'REFUND_DISPUTE', 'SHIPPING_DELAY', 'GENERAL'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert Data into Fulfilment Centres (Indian Hubs)
INSERT IGNORE  INTO fulfilment_centres (centre_id, city, capacity, current_load, location) VALUES
('FC001', 'Mumbai', 10000, 2400, 'Bhiwandi Logistics Park'),
('FC002', 'Delhi', 12000, 5200, 'Gurugram Warehousing Zone'),
('FC003', 'Bangalore', 8000, 1600, 'Nelamangala Industrial Estate'),
('FC004', 'Chennai', 6000, 2100, 'Sriperumbudur Hub'),
('FC005', 'Kolkata', 7000, 1500, 'Dankuni Logistics Center');

-- Insert Data into Products (INR Pricing)
INSERT IGNORE  INTO products (product_id, name, price, category, weight) VALUES
('PROD001', 'Wireless Mouse', 899.00, 'Electronics', 0.15),
('PROD002', 'Mechanical Keyboard', 3499.00, 'Electronics', 1.20),
('PROD003', 'Coffee Maker', 2499.00, 'Appliances', 2.50),
('PROD004', 'Running Shoes', 5999.00, 'Footwear', 0.80),
('PROD005', 'Backpack', 1499.00, 'Accessories', 0.60);

-- Insert Data into Inventory
INSERT IGNORE  INTO inventory (inventory_id, product_id, centre_id, quantity_available, quantity_reserved, status) VALUES
('INV001', 'PROD001', 'FC001', 500, 25, 'in-stock'),
('INV002', 'PROD002', 'FC002', 300, 10, 'in-stock'),
('INV003', 'PROD003', 'FC003', 150, 5, 'in-stock'),
('INV004', 'PROD004', 'FC004', 400, 40, 'in-stock'),
('INV005', 'PROD005', 'FC005', 1000, 0, 'in-stock');


