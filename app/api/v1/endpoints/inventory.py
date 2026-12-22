from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, or_
from sqlalchemy.orm import Session
from app.api.v1.auth import get_current_user
from app.models.orm import Inventory as InventoryModel
from app.schemas.inventory import Inventory as InventorySchema, InventoryUpdate
from app.services.inventory_service import InventoryService
from db.session import get_db
router = APIRouter(prefix="/inventory", tags=["inventory"],dependencies=[Depends(get_current_user)] )


@router.get("/", response_model=List[InventorySchema], status_code=status.HTTP_200_OK)
def list_inventories(
    centre_id: Optional[str] = None,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    stmt = select(InventoryModel)
    if centre_id and centre_id.strip():
        stmt = stmt.where(InventoryModel.centre_id == centre_id.strip())
    if status_filter and status_filter.strip():
        stmt = stmt.where(InventoryModel.status == status_filter.strip())
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(
            InventoryModel.inventory_id.ilike(term),
            InventoryModel.product_id.ilike(term)
        ))
    stmt = stmt.offset(skip).limit(limit)
    return list(db.scalars(stmt).all())


@router.post("/", response_model=InventorySchema, status_code=status.HTTP_201_CREATED)
def add_inventory(inventory: InventorySchema, db: Session = Depends(get_db)):
    db_inventory = InventoryService.create_inventory(db, inventory.model_dump())
    if not db_inventory:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Inventory already exists"
        )
    return db_inventory



@router.get("/{inventory_id}", response_model=InventorySchema)
def read_inventory(inventory_id: str, db: Session = Depends(get_db)):
    inventory = InventoryService.get_inventory(db, inventory_id)
    if not inventory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory not found")
    return inventory

@router.put("/{inventory_id}/stock", response_model=InventorySchema)
def update_stock(inventory_id: str, quantity: int, db: Session = Depends(get_db)):
    inventory = InventoryService.update_stock(db, inventory_id, quantity)
    if not inventory:
        raise HTTPException(status_code=404, detail="Inventory not found")
    return inventory

@router.patch("/{inventory_id}", response_model=InventorySchema)
def patch_inventory(inventory_id: str, inventory_update: InventoryUpdate, db: Session = Depends(get_db)):
    inventory = InventoryService.update_inventory(db, inventory_id, inventory_update.model_dump(exclude_unset=True))
    if not inventory:
        raise HTTPException(status_code=404, detail="Inventory not found")
    return inventory


@router.delete("/{inventory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_inventory(inventory_id: str, db: Session = Depends(get_db)):
    success = InventoryService.delete_inventory(db, inventory_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory not found")
    return None