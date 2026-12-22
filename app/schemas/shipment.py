from pydantic import BaseModel, ConfigDict, Field, field_validator
from datetime import datetime
from typing import Literal, Optional
import re


class Shipment(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    shipment_id: str = Field(..., max_length=50, pattern=r"^[A-Za-z0-9_-]+$")
    order_id: str = Field(..., max_length=50, pattern=r"^[A-Za-z0-9_-]+$")
    carrier: str = Field(..., max_length=100) # Required in contract
    tracking_number: str | None = Field(...)
    status: Literal['created', 'in-transit', 'delivered', 'cancelled']
    estimated_delivery_date: datetime | None = Field(...) 

    @field_validator('tracking_number')
    @classmethod
    def validate_tracking(cls, v):
        if v and not re.match(r'^[A-Z0-9]{10,20}$', v):
            raise ValueError('Invalid tracking number format')
        return v