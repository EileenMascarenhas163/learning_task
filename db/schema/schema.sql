-- Customers Table
CREATE DATABASE IF NOT EXISTS retailco_db;
USE retailco_db;
CREATE TABLE customers (
    customer_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100),
    phone_number VARCHAR(20) Check (phone_number REGEXP '^[0-9\\-\\+]{9,15}$'),
    hashed_password VARCHAR(255) NOT NULL DEFAULT 'password123'
);

-- Fulfilment Centres Table
CREATE TABLE fulfilment_centres (
    centre_id VARCHAR(50) PRIMARY KEY,
    city VARCHAR(100) NOT NULL,
    capacity INT check (capacity >= 0),
    current_load INT DEFAULT 0 check (current_load >= 0),
    location VARCHAR(255)
);

-- Products Table
CREATE TABLE products (
    product_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL check (price >= 0),
    category VARCHAR(100),
    weight DECIMAL(10, 2) check (weight >= 0)
);


-- Inventory Table
CREATE TABLE inventory (
    inventory_id VARCHAR(50) PRIMARY KEY,
    product_id VARCHAR(50),
    centre_id VARCHAR(50),
    quantity_available INT DEFAULT 0 check (quantity_available >= 0),
    quantity_reserved INT DEFAULT 0 check (quantity_reserved >= 0),
    status VARCHAR(50) CHECK (status IN ('in-stock', 'out-stock')),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (centre_id) REFERENCES fulfilment_centres(centre_id)
);

-- Orders Table
CREATE TABLE orders (
    order_id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50),
    status VARCHAR(20) CHECK (status IN ('placed', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) DEFAULT 0.0 check (total_amount >= 0),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

-- Order Items Table (Many-to-Many relationship between Orders and Products)
CREATE TABLE order_items (
    order_id VARCHAR(50),
    product_id VARCHAR(50),
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

-- Payments Table
CREATE TABLE payments (
    payment_id VARCHAR(50) PRIMARY KEY,
    order_id VARCHAR(50),
    amount DECIMAL(10, 2) NOT NULL check (amount >= 0),
    payment_method VARCHAR(50) check (payment_method IN ('Credit Card', 'Bank Transfer', 'UPI', 'Cash on Delivery')),
    status VARCHAR(20) CHECK (status IN ('pending', 'authorised', 'completed', 'failed', 'refunded')),
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

-- Shipments Table
CREATE TABLE shipments (
    shipment_id VARCHAR(50) PRIMARY KEY,
    order_id VARCHAR(50),
    carrier VARCHAR(100),
    tracking_number VARCHAR(100) check (tracking_number REGEXP '^[A-Z0-9]{10,20}$'),
    status VARCHAR(20) CHECK (status IN ('created', 'in-transit', 'delivered','cancelled')),
    estimated_delivery_date TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

-- Insert Data into Customers (Indian Context)


-- Insert Data into Fulfilment Centres (Indian Hubs)
INSERT INTO fulfilment_centres (centre_id, city, capacity, current_load, location) VALUES
('FC001', 'Mumbai', 10000, 2400, 'Bhiwandi Logistics Park'),
('FC002', 'Delhi', 12000, 5200, 'Gurugram Warehousing Zone'),
('FC003', 'Bangalore', 8000, 1600, 'Nelamangala Industrial Estate'),
('FC004', 'Chennai', 6000, 2100, 'Sriperumbudur Hub'),
('FC005', 'Kolkata', 7000, 1500, 'Dankuni Logistics Center');

-- Insert Data into Products (INR Pricing)
INSERT INTO products (product_id, name, price, category, weight) VALUES
('PROD001', 'Wireless Mouse', 899.00, 'Electronics', 0.15),
('PROD002', 'Mechanical Keyboard', 3499.00, 'Electronics', 1.20),
('PROD003', 'Coffee Maker', 2499.00, 'Appliances', 2.50),
('PROD004', 'Running Shoes', 5999.00, 'Footwear', 0.80),
('PROD005', 'Backpack', 1499.00, 'Accessories', 0.60);

-- Insert Data into Inventory
INSERT INTO inventory (inventory_id, product_id, centre_id, quantity_available, quantity_reserved, status) VALUES
('INV001', 'PROD001', 'FC001', 500, 25, 'in-stock'),
('INV002', 'PROD002', 'FC002', 300, 10, 'in-stock'),
('INV003', 'PROD003', 'FC003', 150, 5, 'in-stock'),
('INV004', 'PROD004', 'FC004', 400, 40, 'in-stock'),
('INV005', 'PROD005', 'FC005', 1000, 0, 'in-stock');

-- Insert Data into Orders


-- Insert Data into Payments

select * from shipments;