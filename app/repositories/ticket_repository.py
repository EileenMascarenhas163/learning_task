from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import SupportTicket


class TicketRepository:
    @staticmethod
    def get_by_id(db: Session, ticket_id: str) -> Optional[SupportTicket]:
        return db.get(SupportTicket, ticket_id)

    @staticmethod
    def list_by_customer(db: Session, customer_id: str, skip: int = 0, limit: int = 100) -> list[SupportTicket]:
        stmt = (
            select(SupportTicket)
            .where(SupportTicket.customer_id == customer_id)
            .order_by(SupportTicket.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def list_by_order(db: Session, order_id: str) -> list[SupportTicket]:
        stmt = (
            select(SupportTicket)
            .where(SupportTicket.order_id == order_id)
            .order_by(SupportTicket.created_at.desc())
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def list_all(db: Session, status: Optional[str] = None, skip: int = 0, limit: int = 100) -> list[SupportTicket]:
        stmt = select(SupportTicket)
        if status:
            stmt = stmt.where(SupportTicket.status == status)
        stmt = stmt.order_by(SupportTicket.created_at.desc()).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, ticket: SupportTicket) -> SupportTicket:
        db.add(ticket)
        return ticket

    @staticmethod
    def delete(db: Session, ticket: SupportTicket) -> None:
        db.delete(ticket)