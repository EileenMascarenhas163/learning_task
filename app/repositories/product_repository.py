from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Product

class ProductRepository:
    @staticmethod
    def get_by_id(db: Session, product_id: str) -> Product | None:
        return db.get(Product, product_id)

    @staticmethod
    def list(db: Session, skip: int = 0, limit: int = 100, category: str | None = None) -> list[Product]:
        stmt = select(Product)
        if category:
            stmt = stmt.where(Product.category == category)
        stmt = stmt.offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, product: Product) -> Product:
        db.add(product)
        return product

    @staticmethod
    def delete(db: Session, product: Product) -> None:
        db.delete(product)