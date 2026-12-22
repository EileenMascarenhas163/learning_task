from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status as http_status
from sqlalchemy.orm import Session
from db.session import get_db
from app.api.v1.auth import ensure_customer_or_admin, get_current_user
from app.repositories.ticket_repository import TicketRepository
from app.schemas.ticket import TicketCreate, TicketResponse, TicketUpdateStatus
from app.services.ticket_service import TicketService

router = APIRouter(prefix="/tickets", tags=["Support Tickets"], dependencies=[Depends(get_current_user)])


@router.get("/", response_model=List[TicketResponse])
def list_all_tickets(
    status: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.get("role") not in {"support", "admin"}:
        raise HTTPException(status_code=http_status.HTTP_403_FORBIDDEN, detail="Support or admin access required")
    return TicketRepository.list_all(db, status=status or None, skip=skip, limit=limit)


@router.post("/", response_model=TicketResponse, status_code=http_status.HTTP_201_CREATED)
def create_ticket(
    payload: TicketCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_customer_or_admin(current_user, payload.customer_id)
    return TicketService.create_ticket(db, payload)


@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(
    ticket_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ticket = TicketService.get_ticket(db, ticket_id)
    ensure_customer_or_admin(current_user, ticket.customer_id)
    return ticket


@router.get("/customer/{customer_id}", response_model=List[TicketResponse])
def get_customer_tickets(
    customer_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_customer_or_admin(current_user, customer_id)
    return TicketService.list_customer_tickets(db, customer_id, skip=skip, limit=limit)


@router.put("/{ticket_id}/status", response_model=TicketResponse)
def update_ticket_status(
    ticket_id: str,
    payload: TicketUpdateStatus,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.get("role") not in {"support", "admin"}:
        raise HTTPException(status_code=http_status.HTTP_403_FORBIDDEN, detail="Support or admin access required")
    return TicketService.update_status(db, ticket_id, payload)
