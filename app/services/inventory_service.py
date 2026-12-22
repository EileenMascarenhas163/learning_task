from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.repositories.inventory_repository import InventoryRepository 
from app.repositories.fulfilment_centre_repository import FulfilmentCentreRepository
from app.models.orm import Inventory as InventoryModel

class InventoryService:
    @staticmethod
    def create_inventory(db: Session, inventory_data: dict):
        """
        Creates a new inventory record or restocks an existing one for (product_id, centre_id),
        and updates the fulfilment centre's current load.
        """
        product_id = inventory_data.get('product_id')
        centre_id = inventory_data.get('centre_id')
        qty = int(inventory_data.get('quantity_available', 0)) + int(inventory_data.get('quantity_reserved', 0))

        # 1. Capacity check on the fulfilment centre
        centre = None
        if centre_id:
            centre = FulfilmentCentreRepository.get_by_id(db, centre_id)
            if not centre:
                raise HTTPException(status_code=404, detail="Fulfilment centre not found")
            if centre.current_load + qty > centre.capacity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Adding {qty} units exceeds centre capacity ({centre.current_load + qty}/{centre.capacity})"
                )

        # 2. Check if (product_id, centre_id) allocation already exists
        existing_allocation = None
        if product_id and centre_id:
            existing_allocation = InventoryRepository.get_by_product_and_centre(db, product_id, centre_id)

        if existing_allocation:
            # Restock existing inventory allocation
            existing_allocation.quantity_available += int(inventory_data.get('quantity_available', 0))
            existing_allocation.quantity_reserved += int(inventory_data.get('quantity_reserved', 0))
            existing_allocation.status = 'out-stock' if existing_allocation.quantity_available == 0 else 'in-stock'
            
            if centre:
                centre.current_load += qty

            db.commit()
            db.refresh(existing_allocation)
            return existing_allocation

        # 3. Check for primary key collision
        existing_id = InventoryRepository.get_by_id(db, inventory_data['inventory_id'])
        if existing_id:
            return None

        # 4. Create new inventory entry
        db_inventory = InventoryModel(**inventory_data)
        if db_inventory.status is None:
            db_inventory.status = 'out-stock' if db_inventory.quantity_available == 0 else 'in-stock'

        if centre:
            centre.current_load += qty

        InventoryRepository.add(db, db_inventory)
        db.commit()
        db.refresh(db_inventory)
        return db_inventory


    @staticmethod
    def get_inventory(db: Session, inventory_id: str):
        """
        Retrieves an inventory record by its unique ID.

        Args:
            db (Session): The database session.
            inventory_id (str): The unique identifier of the inventory.

        Returns:
            InventoryModel: The inventory object if found, otherwise None.
        """
        return InventoryRepository.get_by_id(db, inventory_id)

    @staticmethod
    def update_stock(db: Session, inventory_id: str, quantity: int):
        """
        Updates the available quantity for a specific inventory item and syncs centre load.
        """
        inventory = InventoryRepository.get_by_id(db, inventory_id)
        if not inventory:
            return None

        # Verify and sync fulfilment centre current_load
        if inventory.centre_id and quantity != 0:
            centre = FulfilmentCentreRepository.get_by_id(db, inventory.centre_id)
            if centre:
                if quantity > 0 and (centre.current_load + quantity > centre.capacity):
                    raise HTTPException(
                        status_code=400,
                        detail=f"Adding {quantity} units exceeds centre capacity ({centre.current_load + quantity}/{centre.capacity})"
                    )
                centre.current_load = max(0, centre.current_load + quantity)

        inventory.quantity_available += quantity
        inventory.status = 'out-stock' if inventory.quantity_available == 0 else 'in-stock'
        db.commit()
        db.refresh(inventory)
        return inventory

    @staticmethod
    def update_inventory(db: Session, inventory_id: str, update_data: dict):
        """
        Updates specific fields of an inventory record and syncs centre current_load.
        """
        inventory = InventoryRepository.get_by_id(db, inventory_id)
        if not inventory:
            return None

        old_total = (inventory.quantity_available or 0) + (inventory.quantity_reserved or 0)
        new_avail = update_data.get('quantity_available', inventory.quantity_available)
        new_res = update_data.get('quantity_reserved', inventory.quantity_reserved)
        new_total = (new_avail if new_avail is not None else 0) + (new_res if new_res is not None else 0)
        delta_load = new_total - old_total

        # Adjust centre load if total units changed
        if inventory.centre_id and delta_load != 0:
            centre = FulfilmentCentreRepository.get_by_id(db, inventory.centre_id)
            if centre:
                if delta_load > 0 and (centre.current_load + delta_load > centre.capacity):
                    raise HTTPException(
                        status_code=400,
                        detail=f"Adjusting stock by +{delta_load} units exceeds centre capacity ({centre.current_load + delta_load}/{centre.capacity})"
                    )
                centre.current_load = max(0, centre.current_load + delta_load)

        for key, value in update_data.items():
            setattr(inventory, key, value)

        if 'quantity_available' in update_data and 'status' not in update_data:
            inventory.status = 'out-stock' if inventory.quantity_available == 0 else 'in-stock'
        elif 'status' in update_data:
            inventory.status = update_data['status']

        db.commit()
        db.refresh(inventory)
        return inventory
    @staticmethod
    def delete_inventory(db: Session, inventory_id: str):
        """
        Deletes an inventory record and deducts its load from the fulfilment centre.
        """
        inventory = InventoryRepository.get_by_id(db, inventory_id)
        if not inventory:
            return False

        if inventory.quantity_reserved > 0:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete inventory {inventory_id} because it has {inventory.quantity_reserved} units reserved for orders."
            )

        # Deduct load from fulfilment centre
        total_units = inventory.quantity_available + inventory.quantity_reserved
        if inventory.centre_id and total_units > 0:
            centre = FulfilmentCentreRepository.get_by_id(db, inventory.centre_id)
            if centre:
                centre.current_load = max(0, centre.current_load - total_units)

        InventoryRepository.delete(db, inventory)
        db.commit()
        return True

    