from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.orm import Payment
from app.repositories.payment_repository import PaymentRepository


class PaymentService:
    ALLOWED_STATUSES = {'pending', 'authorised', 'completed', 'failed', 'refunded'}
    ALLOWED_METHODS = {'Credit Card', 'Bank Transfer', 'UPI', 'Cash on Delivery'}

    @staticmethod
    def create_payment(db: Session, payment_data: dict, commit: bool = True) -> Payment:
        if payment_data['payment_method'] not in PaymentService.ALLOWED_METHODS:
            raise HTTPException(status_code=400, detail='Unsupported payment method')
        if payment_data['status'] not in PaymentService.ALLOWED_STATUSES:
            raise HTTPException(status_code=400, detail='Unsupported payment status')

        payment = Payment(**payment_data)
        PaymentRepository.add(db, payment)
        if commit:
            db.commit()
            db.refresh(payment)
        return payment

    @staticmethod
    def get_payment(db: Session, payment_id: str) -> Payment | None:
        return PaymentRepository.get_by_id(db, payment_id)

    @staticmethod
    def list_payments(db: Session, skip: int = 0, limit: int = 100) -> list[Payment]:
        return PaymentRepository.list(db, skip, limit)

    @staticmethod
    def list_order_payments(db: Session, order_id: str) -> list[Payment]:
        return PaymentRepository.get_by_order_id(db, order_id)

    @staticmethod
    def complete_cash_on_delivery(db: Session, order_id: str) -> None:
        for payment in PaymentRepository.get_by_order_id(db, order_id):
            if payment.payment_method == 'Cash on Delivery' and payment.status == 'pending':
                PaymentRepository.update_status(db, payment, 'completed')

    @staticmethod
    def complete_prepaid_payment(db: Session, order_id: str) -> None:
        for payment in PaymentRepository.get_by_order_id(db, order_id):
            if payment.payment_method != 'Cash on Delivery' and payment.status == 'pending':
                PaymentRepository.update_status(db, payment, 'completed')

    @staticmethod
    def refund_order_payments(db: Session, order_id: str) -> None:
        for payment in PaymentRepository.get_by_order_id(db, order_id):
            if payment.status != 'refunded':
                PaymentRepository.update_status(db, payment, 'refunded')

    @staticmethod
    def update_payment_status(db: Session, payment_id: str, status: str) -> Payment | None:
        if status not in PaymentService.ALLOWED_STATUSES:
            raise HTTPException(status_code=400, detail='Unsupported payment status')
        payment = PaymentRepository.get_by_id(db, payment_id)
        if not payment:
            return None
        PaymentRepository.update_status(db, payment, status)
        db.commit()
        db.refresh(payment)
        return payment


    @staticmethod
    def process_refund(db: Session, payment_id: str, amount: float | None = None, reason: str = "Customer requested refund") -> dict:
        payment = PaymentRepository.get_by_id(db, payment_id)
        if not payment:
            raise HTTPException(status_code=404, detail=f"Payment '{payment_id}' not found")

        if payment.status == 'refunded':
            return {
                "payment_id": payment.payment_id,
                "order_id": payment.order_id,
                "refund_amount": float(payment.amount),
                "status": "already_refunded",
                "message": f"Payment '{payment_id}' has already been refunded.",
            }

        refund_amount = amount if amount is not None else float(payment.amount)
        if refund_amount > float(payment.amount):
            raise HTTPException(
                status_code=400,
                detail=f"Refund amount ${refund_amount} cannot exceed original payment amount ${payment.amount}"
            )

        PaymentRepository.update_status(db, payment, 'refunded')
        db.commit()
        db.refresh(payment)

        return {
            "payment_id": payment.payment_id,
            "order_id": payment.order_id,
            "refund_amount": refund_amount,
            "status": "refunded",
            "message": f"Successfully refunded ${refund_amount:.2f}. Reason: {reason}.",
        }