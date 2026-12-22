from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator , ConfigDict
import re

class Customer(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    customer_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9]+$") 
    name: str = Field(..., max_length=255)
    email: EmailStr
    address: str
    city: Optional[str] = Field(None, max_length=100)
    phone_number: str

    @field_validator('phone_number')
    @classmethod
    def validate_phone(cls, v):
        if not re.match(r'^[0-9\-\+]{9,15}$', v):
            raise ValueError('Invalid phone number format')
        return v

