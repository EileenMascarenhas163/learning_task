from pydantic import BaseModel, ConfigDict, Field
from typing import Optional


class Inventory(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    inventory_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9]+$")
    product_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9]+$")
    centre_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9]+$")
    quantity_available: int = Field(0, ge=0)
    quantity_reserved: int = Field(0, ge=0)
    status: Optional[str] = Field(None, max_length=50)

class InventoryUpdate(BaseModel):
    status: str | None = Field(None, max_length=50)
    quantity_available: int | None = Field(None, ge=0)
    quantity_reserved: int | None = Field(None, ge=0)