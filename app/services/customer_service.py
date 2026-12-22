from sqlalchemy.orm import Session
from app.repositories.customer_repository import CustomerRepository
from app.models.orm import Customer as CustomerModel

class CustomerService:
    @staticmethod
    def create_customer(db: Session, customer_data: dict):
        """
        Creates a new customer record in the database.

        Args:
            db (Session): The database session.
            customer_data (dict): A dictionary containing customer details.

        Returns:
            CustomerModel: The created customer object, or None if the customer already exists.
        """
        existing = CustomerRepository.get_by_id(db, customer_data['customer_id'])
        if existing:
            return None
        
        if 'hashed_password' not in customer_data or not customer_data['hashed_password']:
            customer_data['hashed_password'] = 'password123'
        db_customer = CustomerModel(**customer_data)
        CustomerRepository.add(db, db_customer)
        db.commit()
        db.refresh(db_customer)
        return db_customer

    @staticmethod
    def get_customer(db: Session, customer_id: str):
        """
        Retrieves a customer by their unique ID.

        Args:
            db (Session): The database session.
            customer_id (str): The unique identifier of the customer.

        Returns:
            CustomerModel: The customer object if found, otherwise None.
        """
        return CustomerRepository.get_by_id(db, customer_id)


   
    @staticmethod
    def update_customer(db: Session, customer_id: str, update_data: dict):
        """
        Updates an existing customer record.

        Args:
            db (Session): The database session.
            customer_id (str): The unique identifier of the customer.
            update_data (dict): A dictionary of fields to update.

        Returns:
            CustomerModel: The updated customer object, or None if not found.
        """
        customer = CustomerRepository.get_by_id(db, customer_id)
        if not customer:
            return None
        
        updated_customer = CustomerRepository.update(db, customer, update_data)
        db.commit()
        db.refresh(updated_customer)
        return updated_customer