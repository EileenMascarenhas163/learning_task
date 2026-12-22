from sqlalchemy.orm import Session
from app.repositories.product_repository import ProductRepository
from app.models.orm import Product as ProductModel

class ProductService:
    @staticmethod
    def create_product(db: Session, product_data: dict):
        """
        Creates a new product record.

        Args:
            db (Session): The database session.
            product_data (dict): A dictionary containing product details.

        Returns:
            ProductModel: The created product object, or None if it already exists.
        """
        existing = ProductRepository.get_by_id(db, product_data['product_id'])
        if existing:
            return None
        
        db_product = ProductModel(**product_data)
        ProductRepository.add(db, db_product)
        db.commit()
        db.refresh(db_product)
        return db_product

    @staticmethod
    def get_product(db: Session, product_id: str):
        """
        Retrieves a product by its unique ID.

        Args:
            db (Session): The database session.
            product_id (str): The unique identifier of the product.

        Returns:
            ProductModel: The product object if found, otherwise None.
        """
        return ProductRepository.get_by_id(db, product_id)
    
    @staticmethod
    def delete_product(db: Session, product_id: str):
        """
        Deletes a product record by its ID.

        Args:
            db (Session): The database session.
            product_id (str): The unique identifier of the product.

        Returns:
            bool: True if deletion was successful, False if the product was not found.
        """
        product = ProductRepository.get_by_id(db, product_id)
        if not product:
            return False
        ProductRepository.delete(db, product)
        db.commit()
        return True
    
    @staticmethod
    def update_product_price(db: Session, product_id: str, new_price: float):
        """
        Updates the price of an existing product.

        Args:
            db (Session): The database session.
            product_id (str): The unique identifier of the product.
            new_price (float): The new price to set.

        Returns:
            ProductModel: The updated product object, or None if not found or price is invalid.
        """
        if new_price < 0:
            return None
            
        product = ProductRepository.get_by_id(db, product_id)
        if not product:
            return None
            
        product.price = new_price
        db.commit()
        db.refresh(product)
        return product
    