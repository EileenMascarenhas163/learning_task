from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.repositories.fulfilment_centre_repository import FulfilmentCentreRepository
from app.models.orm import FulfilmentCentre as FulfilmentCentreModel

class FulfillmentService:
    @staticmethod
    def create_centre(db: Session, centre_data: dict):
        """
        Creates a new fulfilment centre record.

        Args:
            db (Session): The database session.
            centre_data (dict): A dictionary containing centre details.

        Returns:
            FulfilmentCentreModel: The created centre object.

        Raises:
            None: If the centre already exists (Note: logic raises None, which might be a bug).
        """
        existing = FulfilmentCentreRepository.get_by_id(db, centre_data['centre_id'])
        if existing:
            raise HTTPException(status_code=400, detail="Centre already exists")
        
        db_centre = FulfilmentCentreModel(**centre_data)
        FulfilmentCentreRepository.add(db, db_centre)
        db.commit()
        db.refresh(db_centre)
        return db_centre

    @staticmethod
    def get_centre(db: Session, centre_id: str):
        """
        Retrieves a fulfilment centre by its unique ID.

        Args:
            db (Session): The database session.
            centre_id (str): The unique identifier of the centre.

        Returns:
            FulfilmentCentreModel: The centre object if found, otherwise None.
        """
        return FulfilmentCentreRepository.get_by_id(db, centre_id)

    @staticmethod
    def delete_centre(db: Session, centre_id: str):
        """
        Deletes a fulfilment centre by its ID.

        Args:
            db (Session): The database session.
            centre_id (str): The unique identifier of the centre.

        Returns:
            bool: True if deletion was successful, False if the centre was not found.
        """
        centre = FulfilmentCentreRepository.get_by_id(db, centre_id)
        if not centre:
            return False

        FulfilmentCentreRepository.delete(db, centre)
        db.commit()
        return True

    @staticmethod
    def update_centre(db: Session, centre_id: str, update_data: dict):
        """
        Updates an existing fulfilment centre's information.

        Args:
            db (Session): The database session.
            centre_id (str): The unique identifier of the centre.
            update_data (dict): A dictionary containing fields to update.

        Returns:
            FulfilmentCentreModel: The updated centre object, or None if not found.
        """
        # 1. Get the existing centre
        centre = FulfilmentCentreRepository.get_by_id(db, centre_id)
        if not centre:
            return None
        
        # 2. Validate current_load does not exceed capacity
        effective_capacity = update_data.get('capacity', centre.capacity)
        effective_load = update_data.get('current_load', centre.current_load)
        if effective_load > effective_capacity:
            raise HTTPException(
                status_code=400,
                detail="Current load cannot exceed capacity"
            )
        
        # 3. Apply updates via repository
        updated_centre = FulfilmentCentreRepository.update(db, centre, update_data)
        
        # 4. Commit changes and refresh
        db.commit()
        db.refresh(updated_centre)
        
        # 5. RETURN the updated object
        return updated_centre