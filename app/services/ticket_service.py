import uuid
from typing import Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.orm import SupportTicket, Customer, Order
from app.repositories.ticket_repository import TicketRepository
from app.schemas.ticket import TicketCreate, TicketUpdateStatus


class TicketService:
    @staticmethod
    def create_ticket(db: Session, payload: TicketCreate) -> SupportTicket:
        customer = db.get(Customer, payload.customer_id)
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer '{payload.customer_id}' not found"
            )

        if payload.order_id:
            order = db.get(Order, payload.order_id)
            if not order:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Order '{payload.order_id}' not found"
                )
            if order.customer_id != payload.customer_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Order '{payload.order_id}' does not belong to customer '{payload.customer_id}'"
                )

        ticket_id = f"TCK-{uuid.uuid4().hex[:8].upper()}"
        ticket = SupportTicket(
            ticket_id=ticket_id,
            customer_id=payload.customer_id,
            order_id=payload.order_id,
            category=payload.category,
            priority=payload.priority,
            status="OPEN",
            subject=payload.subject,
            description=payload.description,
        )
        TicketRepository.add(db, ticket)
        db.commit()
        db.refresh(ticket)
        return ticket

    @staticmethod
    def get_ticket(db: Session, ticket_id: str) -> SupportTicket:
        ticket = TicketRepository.get_by_id(db, ticket_id)
        if not ticket:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Support ticket '{ticket_id}' not found"
            )
        return ticket

    @staticmethod
    def list_customer_tickets(db: Session, customer_id: str, skip: int = 0, limit: int = 50) -> list[SupportTicket]:
        return TicketRepository.list_by_customer(db, customer_id, skip=skip, limit=limit)

    @staticmethod
    def update_status(db: Session, ticket_id: str, payload: TicketUpdateStatus) -> SupportTicket:
        ticket = TicketService.get_ticket(db, ticket_id)
        ticket.status = payload.status
        if payload.resolution_notes is not None:
            ticket.resolution_notes = payload.resolution_notes
        db.commit()
        db.refresh(ticket)
        return ticket