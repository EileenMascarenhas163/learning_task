from fastapi import APIRouter, Depends, HTTPException, status as http_status, Query
from sqlalchemy.orm import Session
from sqlalchemy import select, or_, desc
from app.api.v1.auth import ensure_customer_or_admin, get_current_user
from app.services.order_service import OrderService
from db.session import get_db
from app.schemas.order import Order as OrderSchema, OrderCreateRequest ,OrderCancelRequest , OrderActionResponse
from app.models.orm import Order as OrderModel
from typing import List, Optional



router = APIRouter(prefix="/orders", tags=["Orders"],dependencies=[Depends(get_current_user)] )


def serialize_order(order):
    return {
        "order_id": order.order_id,
        "customer_id": order.customer_id,
        "status": order.status,
        "created_at": order.created_at,
        "total_amount": order.total_amount,
        "payment_method": order.payments[0].payment_method if order.payments else None,
        "payment_status": order.payments[0].status if order.payments else None,
        "product_ids": [
            item.product_id
            for item in order.order_items
            for _ in range(item.quantity or 1)
        ],
    }


@router.post("/", response_model=OrderSchema, status_code=http_status.HTTP_201_CREATED)
def add_order(
    request: OrderCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_customer_or_admin(current_user, request.order_data.customer_id)
    order = OrderService.place_order(
        db,
        request.order_data.model_dump(),
        request.product_ids,
        request.payment_method,
    )
    if not order:
        raise HTTPException(
            status_code=http_status.HTTP_400_BAD_REQUEST, 
            detail="Failed to place order. Check product availability."
        )
    return serialize_order(order)

@router.get("/", response_model=List[OrderSchema], status_code=http_status.HTTP_200_OK)
def list_orders(
    customer_id: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(OrderModel).order_by(desc(OrderModel.created_at), desc(OrderModel.order_id))
    if current_user.get("role") != "admin":
        stmt = stmt.where(OrderModel.customer_id == current_user.get("customer_id"))
    elif customer_id:
        stmt = stmt.where(OrderModel.customer_id == customer_id)
    if status and status.strip():
        stmt = stmt.where(OrderModel.status == status.strip())
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(OrderModel.order_id.ilike(term), OrderModel.customer_id.ilike(term)))

    stmt = stmt.offset(skip).limit(limit)
    orders = list(db.scalars(stmt).all())
    return [serialize_order(order) for order in orders]


@router.get("/{order_id}", response_model=OrderSchema)
def read_order(
    order_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = OrderService.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Order not found")
    ensure_customer_or_admin(current_user, order.customer_id)
    return serialize_order(order)

@router.put("/{order_id}/status", response_model=OrderSchema)
def update_status(
    order_id: str,
    status: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = OrderService.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Order not found")
    ensure_customer_or_admin(current_user, order.customer_id)
    if current_user.get("role") != "admin" and status.strip().lower() not in {"confirmed", "cancelled"}:
        raise HTTPException(status_code=http_status.HTTP_403_FORBIDDEN, detail="Only admins can set this order status")
    updated_order = OrderService.update_order_status(db, order_id, status)
    if not updated_order:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Order not found")
    return serialize_order(updated_order)


@router.post("/{order_id}/cancel", response_model=OrderActionResponse, status_code=http_status.HTTP_200_OK)
def cancel_order(
    order_id: str,
    payload: Optional[OrderCancelRequest] = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = OrderService.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Order not found")
    ensure_customer_or_admin(current_user, order.customer_id)
    reason = payload.reason if payload else "Customer request"
    return OrderService.cancel_order_with_restock(db, order_id, reason=reason)