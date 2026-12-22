from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Inventory

class InventoryRepository:
    @staticmethod
    def get_by_id(db: Session, inventory_id: str) -> Inventory | None:
        return db.get(Inventory, inventory_id)

    @staticmethod
    def get_by_product(db: Session, product_id: str) -> list[Inventory]:
        stmt = select(Inventory).where(Inventory.product_id == product_id)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, inventory: Inventory) -> Inventory:
        db.add(inventory)
        return inventory

    @staticmethod
    def update_stock(db: Session, inventory_id: str, quantity: int) -> Inventory | None:
        inventory = db.get(Inventory, inventory_id)
        if inventory:
            inventory.quantity_available += quantity
        return inventory
    @staticmethod
    def delete(db: Session, inventory: Inventory) -> None:
        db.delete(inventory)
    
    @staticmethod
    def update(db: Session, inventory: Inventory, update_data: dict) -> Inventory:
        for key, value in update_data.items():
            if value is not None:
                setattr(inventory, key, value)
        return inventory
    
    @staticmethod
    def get_by_product_and_centre(db: Session, product_id: str, centre_id: str) -> Inventory | None:
        stmt = select(Inventory).where(
            Inventory.product_id == product_id,
            Inventory.centre_id == centre_id
        )
        return db.scalars(stmt).first()