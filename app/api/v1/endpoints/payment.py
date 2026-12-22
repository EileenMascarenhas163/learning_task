from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.schemas.payment import (
    Payment as PaymentSchema,
    RefundRequest,
    RefundResponse,
)
from app.services.payment_service import PaymentService
from db.session import get_db


router = APIRouter(
    prefix='/payments',
    tags=['Payments'],
    dependencies=[Depends(get_current_user)],
)


@router.post('/', response_model=PaymentSchema, status_code=http_status.HTTP_201_CREATED)
def add_payment(payment: PaymentSchema, db: Session = Depends(get_db)):
    return PaymentService.create_payment(db, payment.model_dump())


@router.get('/', response_model=List[PaymentSchema])
def list_payments(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return PaymentService.list_payments(db, skip, limit)


@router.get('/order/{order_id}', response_model=List[PaymentSchema])
def list_order_payments(order_id: str, db: Session = Depends(get_db)):
    return PaymentService.list_order_payments(db, order_id)


@router.put('/{payment_id}/status', response_model=PaymentSchema)
def update_payment_status(payment_id: str, status: str, db: Session = Depends(get_db)):
    payment = PaymentService.update_payment_status(db, payment_id, status)
    if not payment:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail='Payment not found')
    return payment


@router.post('/{payment_id}/refund', response_model=RefundResponse, status_code=http_status.HTTP_200_OK)
def refund_payment(
    payment_id: str,
    payload: Optional[RefundRequest] = None,
    db: Session = Depends(get_db),
):
    amount = payload.amount if payload else None
    reason = payload.reason if payload else "Customer refund request"
    return PaymentService.process_refund(db, payment_id, amount=amount, reason=reason)