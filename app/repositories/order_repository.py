from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Order

class OrderRepository:
    @staticmethod
    def get_by_id(db: Session, order_id: str) -> Order | None:
        return db.get(Order, order_id)

    @staticmethod
    def get_all(db: Session, skip: int = 0, limit: int = 100) -> list[Order]:
        stmt = select(Order).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def list_by_customer(db: Session, customer_id: str) -> list[Order]:
        stmt = select(Order).where(Order.customer_id == customer_id)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, order: Order) -> Order:
        db.add(order)
        return order

    @staticmethod
    def update_status(db: Session, order: Order, status: str) -> Order:
        order.status = status
        return order

    @staticmethod
    def delete(db: Session, order: Order) -> None:
        db.delete(order)