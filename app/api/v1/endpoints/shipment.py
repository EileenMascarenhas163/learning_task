from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, or_
from typing import List, Optional
from app.api.v1.auth import get_current_user
from db.session import get_db
from app.schemas.shipment import Shipment as ShipmentSchema
from app.models.orm import Shipment as ShipmentModel
from app.services.shipment_service import ShipmentService
from app.repositories.shipment_repository import ShipmentRepository


router = APIRouter(prefix="/shipments", tags=["Shipment"],dependencies=[Depends(get_current_user)] )
@router.get("/", response_model=List[ShipmentSchema], status_code=status.HTTP_200_OK)
def list_shipments(
    carrier: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    stmt = select(ShipmentModel)
    if carrier and carrier.strip():
        stmt = stmt.where(ShipmentModel.carrier == carrier.strip())
    if status and status.strip():
        stmt = stmt.where(ShipmentModel.status == status.strip())
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(
            ShipmentModel.shipment_id.ilike(term),
            ShipmentModel.order_id.ilike(term),
            ShipmentModel.tracking_number.ilike(term)
        ))
    stmt = stmt.offset(skip).limit(limit)
    return list(db.scalars(stmt).all())

@router.get("/by-order/{order_id}", response_model=List[ShipmentSchema])
def get_shipments_by_order(order_id: str, db: Session = Depends(get_db)):
    shipments = ShipmentRepository.get_by_order_id(db, order_id)
    return shipments


@router.post("/", response_model=ShipmentSchema, status_code=status.HTTP_201_CREATED)
def add_shipment(shipment: ShipmentSchema, db: Session = Depends(get_db)):
    shipment =  ShipmentService.create_shipment(db, shipment.model_dump())
    if not shipment:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Failed to create shipment"
        )
    return shipment

@router.get("/{shipment_id}", response_model=ShipmentSchema)
def read_shipment(shipment_id: str, db: Session = Depends(get_db)):
    shipment = ShipmentService.get_shipment(db, shipment_id)
    if not shipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    return shipment

@router.put("/{shipment_id}/status", response_model=ShipmentSchema, status_code=status.HTTP_200_OK)
def update_shipment_status(shipment_id: str, status: str, db: Session = Depends(get_db)):
    shipment = ShipmentService.update_shipment_status(db, shipment_id, status)
    if not shipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    return shipment

