from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from enum import StrEnum


class OrderStatus(StrEnum):
    PLACED = "placed"
    CONFIRMED = "confirmed"
    SHIPPED = "shipped"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
    CLOSED = "closed"


class PaymentMethod(StrEnum):
    CREDIT_CARD = "Credit Card"
    BANK_TRANSFER = "Bank Transfer"
    UPI = "UPI"
    CASH_ON_DELIVERY = "Cash on Delivery"


class PaymentStatus(StrEnum):
    PENDING = "pending"
    AUTHORISED = "authorised"
    COMPLETED = "completed"
    FAILED = "failed"
    REFUNDED = "refunded"


class ShipmentStatus(StrEnum):
    CREATED = "created"
    IN_TRANSIT = "in-transit"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


@dataclass(slots=True)
class Customer:
    customer_id: str
    name: str
    email: str
    address: str
    phone_number: str


@dataclass(slots=True)
class Product:
    product_id: str
    name: str
    price: Decimal
    category: str | None = None
    weight: Decimal | None = None


@dataclass(slots=True)
class FulfilmentCentre:
    centre_id: str
    city: str
    capacity: int
    current_load: int = 0
    location: str | None = None

    def has_capacity(self, load: int) -> bool:
        return self.current_load + load <= self.capacity


@dataclass(slots=True)
class Inventory:
    inventory_id: str
    product_id: str
    centre_id: str
    quantity_available: int = 0
    quantity_reserved: int = 0


@dataclass(slots=True)
class Order:
    order_id: str
    customer_id: str
    status: OrderStatus = OrderStatus.PLACED
    total_amount: Decimal = Decimal("0.0")
    created_at: datetime = field(default_factory=datetime.now)
    items: list[Product] = field(default_factory=list)


@dataclass(slots=True)
class Payment:
    payment_id: str
    order_id: str
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentStatus = PaymentStatus.PENDING


@dataclass(slots=True)
class Shipment:
    shipment_id: str
    order_id: str
    carrier: str
    tracking_number: str
    status: ShipmentStatus = ShipmentStatus.CREATED
    estimated_delivery_date: datetime | None = None