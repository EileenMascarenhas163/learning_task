from datetime import datetime, timedelta

from app.api.v1.auth import password_hash
from app.models.orm import (
    Customer,
    FulfilmentCentre,
    Inventory,
    Order,
    OrderItem,
    Payment,
    Product,
    Shipment,
    SupportTicket,
)
from db.base import Base
from db.session import SessionLocal, engine


def init_and_seed() -> None:
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        if db.query(Customer).count() > 0:
            print("Database already seeded.")
            return

        customers = [
            Customer(
                customer_id="CUST1001",
                name="Demo Customer",
                email="demo@retailco.com",
                phone_number="9876543210",
                address="123 Marine Drive, Nariman Point",
                city="Mumbai",
                hashed_password=password_hash.hash("password123"),
            ),
            Customer(
                customer_id="CUST1002",
                name="Aarav Sharma",
                email="aarav@retailco.com",
                phone_number="9811122233",
                address="45 Connaught Place",
                city="Delhi",
                hashed_password=password_hash.hash("password123"),
            ),
        ]
        db.add_all(customers)

        centres = [
            FulfilmentCentre(
                centre_id="FCMUM01",
                city="Mumbai",
                capacity=500,
                current_load=140,
                location="Bhiwandi Logistics Park",
            ),
            FulfilmentCentre(
                centre_id="FCDEL01",
                city="Delhi",
                capacity=400,
                current_load=110,
                location="Gurgaon Hub",
            ),
            FulfilmentCentre(
                centre_id="FCBLR01",
                city="Bangalore",
                capacity=350,
                current_load=80,
                location="Whitefield Tech Hub",
            ),
        ]
        db.add_all(centres)

        products = [
            Product(product_id="PROD1001", name="Mechanical Keyboard Pro", category="Electronics", price=85.00, weight=0.9),
            Product(product_id="PROD1002", name="Wireless Noise-Cancelling Headphones", category="Electronics", price=149.00, weight=0.35),
            Product(product_id="PROD1003", name="Espresso Coffee Maker", category="Appliances", price=120.00, weight=3.2),
            Product(product_id="PROD1004", name="Running Sneakers Air", category="Footwear", price=75.00, weight=0.7),
            Product(product_id="PROD1005", name="USB-C Multiport Hub", category="Accessories", price=45.00, weight=0.15),
            Product(product_id="PROD1006", name="Smart Desk Lamp", category="Appliances", price=55.00, weight=1.1),
        ]
        db.add_all(products)

        inventory = [
            Inventory(inventory_id="INV1001", product_id="PROD1001", centre_id="FCMUM01", quantity_available=45, quantity_reserved=2, status="in-stock"),
            Inventory(inventory_id="INV1002", product_id="PROD1002", centre_id="FCMUM01", quantity_available=30, quantity_reserved=1, status="in-stock"),
            Inventory(inventory_id="INV1003", product_id="PROD1003", centre_id="FCDEL01", quantity_available=25, quantity_reserved=1, status="in-stock"),
            Inventory(inventory_id="INV1004", product_id="PROD1004", centre_id="FCBLR01", quantity_available=40, quantity_reserved=0, status="in-stock"),
            Inventory(inventory_id="INV1005", product_id="PROD1005", centre_id="FCMUM01", quantity_available=60, quantity_reserved=0, status="in-stock"),
            Inventory(inventory_id="INV1006", product_id="PROD1006", centre_id="FCDEL01", quantity_available=18, quantity_reserved=0, status="in-stock"),
        ]
        db.add_all(inventory)

        now = datetime.now()
        orders = [
            Order(order_id="ORD1001", customer_id="CUST1001", status="confirmed", created_at=now - timedelta(hours=3), total_amount=165.00),
            Order(order_id="ORD1002", customer_id="CUST1001", status="shipped", created_at=now - timedelta(days=1), total_amount=229.00),
            Order(order_id="ORD1003", customer_id="CUST1002", status="delivered", created_at=now - timedelta(days=3), total_amount=200.00),
        ]
        db.add_all(orders)

        order_items = [
            OrderItem(order_id="ORD1001", product_id="PROD1001", quantity=1),
            OrderItem(order_id="ORD1002", product_id="PROD1002", quantity=1),
            OrderItem(order_id="ORD1003", product_id="PROD1003", quantity=1),
        ]
        db.add_all(order_items)

        payments = [
            Payment(payment_id="PAY1001", order_id="ORD1001", amount=165.00, payment_method="UPI", status="completed"),
            Payment(payment_id="PAY1002", order_id="ORD1002", amount=229.00, payment_method="Credit Card", status="completed"),
            Payment(payment_id="PAY1003", order_id="ORD1003", amount=200.00, payment_method="Cash on Delivery", status="completed"),
        ]
        db.add_all(payments)

        shipments = [
            Shipment(
                shipment_id="SHIP1001",
                order_id="ORD1002",
                carrier="BlueDart Express",
                tracking_number="TRK99887766",
                status="in-transit",
                estimated_delivery_date=now + timedelta(days=2),
            ),
            Shipment(
                shipment_id="SHIP1002",
                order_id="ORD1003",
                carrier="Delhivery",
                tracking_number="TRK55443322",
                status="delivered",
                estimated_delivery_date=now - timedelta(days=1),
            ),
        ]
        db.add_all(shipments)

        tickets = [
            SupportTicket(
                ticket_id="TCK-1001",
                customer_id="CUST1001",
                order_id="ORD1002",
                category="SHIPPING_DELAY",
                priority="HIGH",
                status="ESCALATED",
                subject="Delayed delivery inquiry",
                description="Customer asked for an update on shipment TRK99887766.",
            ),
            SupportTicket(
                ticket_id="TCK-1002",
                customer_id="CUST1002",
                order_id="ORD1003",
                category="GENERAL",
                priority="MEDIUM",
                status="OPEN",
                subject="Invoice copy request",
                description="Customer requested a PDF copy of the order invoice.",
            ),
        ]
        db.add_all(tickets)

        db.commit()
        print("SQLite database seeded successfully.")


if __name__ == "__main__":
    init_and_seed()
