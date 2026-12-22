from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class Order(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    customer_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    status: str
    created_at: datetime | None = Field(default_factory=datetime.now)
    total_amount: float = Field(0.0, ge=0)
    product_ids: list[str] = Field(default_factory=list)
    payment_method: str | None = None
    payment_status: str | None = None


class OrderCreateRequest(BaseModel):
    order_data: Order
    product_ids: list[str]
    payment_method: Literal['Credit Card', 'Bank Transfer', 'UPI', 'Cash on Delivery'] = 'Cash on Delivery'


class OrderCancelRequest(BaseModel):
    reason: str = Field(default="Customer request", max_length=255)


class OrderActionResponse(BaseModel):
    order_id: str
    status: str
    message: str
    inventory_restocked: bool = True
    refund_processed: bool = False