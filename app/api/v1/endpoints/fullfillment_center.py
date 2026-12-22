from typing import List

from fastapi import APIRouter, Depends, HTTPException , status
from sqlalchemy.orm import Session
from app.api.v1.auth import get_current_user
from app.repositories.fulfilment_centre_repository import FulfilmentCentreRepository
from app.schemas.fulfilment_centre import FulfilmentCentre as FulfilmentCentreSchema, FulfilmentCentreUpdate
from app.services.fulfillment_service import FulfillmentService
from db.session import get_db

router = APIRouter(prefix="/center", tags=["fulfilment_centre"] ,dependencies=[Depends(get_current_user)] )



@router.get("/", response_model=List[FulfilmentCentreSchema], status_code=status.HTTP_200_OK)
def list_centres(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return FulfilmentCentreRepository.get_all(db, skip=skip, limit=limit)

@router.post("/", response_model=FulfilmentCentreSchema, status_code=status.HTTP_201_CREATED)
def add_centre(centre: FulfilmentCentreSchema, db: Session = Depends(get_db)):
    db_centre = FulfillmentService.create_centre(db, centre.model_dump())
    if not db_centre:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Centre already exists"
        )
    return db_centre

@router.get("/{centre_id}", response_model=FulfilmentCentreSchema ,status_code=status.HTTP_200_OK)
def read_centre(centre_id: str, db: Session = Depends(get_db)):
    centre = FulfillmentService.get_centre(db, centre_id)
    if not centre:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Centre not found")
    return centre


@router.delete("/{centre_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_centre(centre_id: str, db: Session = Depends(get_db)):
    success = FulfillmentService.delete_centre(db, centre_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Centre not found"
        )
    return None


@router.patch("/{centre_id}", response_model=FulfilmentCentreSchema, status_code=status.HTTP_200_OK)
def patch_centre(centre_id: str, centre_data: FulfilmentCentreUpdate, db: Session = Depends(get_db)):
    updated_centre = FulfillmentService.update_centre(db, centre_id, centre_data.model_dump(exclude_unset=True))
    if not updated_centre:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Centre not found")
    return updated_centre

@router.put("/{centre_id}", response_model=FulfilmentCentreSchema, status_code=status.HTTP_200_OK)
def put_centre(centre_id: str, centre_data: FulfilmentCentreSchema, db: Session = Depends(get_db)):
    updated_centre = FulfillmentService.update_centre(db, centre_id, centre_data.model_dump())
    if not updated_centre:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Centre not found")
    return updated_centre