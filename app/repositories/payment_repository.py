from __future__ import annotations
from typing import Dict

from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Payment

class PaymentRepository:
    @staticmethod
    def get_by_id(db: Session, payment_id: str) -> Payment | None:
        return db.get(Payment, payment_id)

    @staticmethod
    def list(db: Session, skip: int = 0, limit: int = 100) -> list[Payment]:
        stmt = select(Payment).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_order_id(db: Session, order_id: str) -> list[Payment]:
        stmt = select(Payment).where(Payment.order_id == order_id)
        return list(db.scalars(stmt).all())


    @staticmethod
    def add(db: Session, payment: Payment) -> Payment:
        db.add(payment)
        return payment

    @staticmethod
    def update_status(db: Session, payment: Payment, status: str) -> Payment:
        payment.status = status
        return payment