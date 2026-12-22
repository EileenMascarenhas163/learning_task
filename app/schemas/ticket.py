from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


TicketCategory = Literal[
    "CANCELLATION",
    "RETURN",
    "REFUND_DISPUTE",
    "SHIPPING_DELAY",
    "GENERAL"
]

TicketStatus = Literal[
    "OPEN",
    "ESCALATED",
    "RESOLVED",
    "CLOSED"
]

TicketPriority = Literal[
    "LOW",
    "MEDIUM",
    "HIGH",
    "URGENT"
]


class TicketBase(BaseModel):
    category: TicketCategory = "GENERAL"
    priority: TicketPriority = "MEDIUM"
    subject: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=5)


class TicketCreate(TicketBase):
    customer_id: str = Field(..., max_length=50)
    order_id: Optional[str] = Field(default=None, max_length=50)


class TicketUpdateStatus(BaseModel):
    status: TicketStatus
    resolution_notes: Optional[str] = None


class TicketResponse(TicketBase):
    model_config = ConfigDict(from_attributes=True)

    ticket_id: str
    customer_id: str
    order_id: Optional[str] = None
    status: TicketStatus
    resolution_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime