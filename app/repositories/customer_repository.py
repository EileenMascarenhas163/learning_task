from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Customer

class CustomerRepository:
    @staticmethod
    def get_by_id(db: Session, customer_id: str) -> Customer | None:
        return db.get(Customer, customer_id)

    @staticmethod
    def get_all(db: Session, skip: int = 0, limit: int = 100) -> list[Customer]:
        stmt = select(Customer).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, customer: Customer) -> Customer:
        db.add(customer)
        return customer

    @staticmethod
    def delete(db: Session, customer: Customer) -> None:
        db.delete(customer)

    @staticmethod
    def update(db: Session, customer: Customer, update_data: dict) -> Customer:
        for key, value in update_data.items():
            setattr(customer, key, value)
        return customer
