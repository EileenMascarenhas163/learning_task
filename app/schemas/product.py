
   
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


class Product(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    name: str = Field(..., max_length=255)
    price: float = Field(..., ge=0)
    category: Optional[str] = Field(default=None, max_length=100)
    weight: Optional[float] = Field(default=None, ge=0)


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    price: float = Field(..., ge=0)
    category: Optional[str] = Field(default=None, max_length=100)
    weight: Optional[float] = Field(default=None, ge=0)

    @field_validator('name')
    @classmethod
    def trim_text(cls, value):
        value = value.strip()
        if not value:
            raise ValueError('Text value cannot be empty')
        return value

    @field_validator('category')
    @classmethod
    def trim_category(cls, value):
        return value.strip() or None if value is not None else None


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=255)
    price: Optional[float] = Field(None, ge=0)
    category: Optional[str] = Field(None, max_length=100)
    weight: Optional[float] = Field(None, ge=0)