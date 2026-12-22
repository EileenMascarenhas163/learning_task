from pydantic import BaseModel, ConfigDict, Field


class FulfilmentCentre(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    centre_id: str = Field(..., max_length=50, pattern=r"^[a-zA-Z0-9]+$")
    city: str = Field(..., max_length=100)
    capacity: int = Field(..., ge=0)
    current_load: int = Field(0, ge=0)
    location: str | None = Field(None, max_length=255)
class FulfilmentCentreUpdate(BaseModel):
    city: str | None = Field(None, max_length=100)
    capacity: int | None = Field(None, ge=0)
    current_load: int | None = Field(None, ge=0)
    location: str | None = Field(None, max_length=255)