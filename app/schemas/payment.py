from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


PaymentMethod = Literal['Credit Card', 'Bank Transfer', 'UPI', 'Cash on Delivery']
PaymentStatus = Literal['pending', 'authorised', 'completed', 'failed', 'refunded']


class Payment(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    payment_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    order_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    amount: float = Field(..., ge=0)
    payment_method: PaymentMethod
    status: PaymentStatus


class RefundRequest(BaseModel):
    amount: Optional[float] = Field(None, gt=0, description="Amount to refund. Defaults to full payment amount.")
    reason: str = Field(default="Customer refund request", max_length=255)


class RefundResponse(BaseModel):
    payment_id: str
    order_id: str
    refund_amount: float
    status: str
    message: str