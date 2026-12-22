import datetime
from collections import Counter
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.orm import Order, OrderItem, Shipment
from app.repositories.customer_repository import CustomerRepository
from app.repositories.inventory_repository import InventoryRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.shipment_repository import ShipmentRepository
from app.services.payment_service import PaymentService



class OrderService:
    RESERVED_STATUSES = {'placed', 'confirmed', 'shipped'}
    ALLOWED_STATUSES = RESERVED_STATUSES | {'delivered', 'cancelled'}
    TERMINAL_STATUSES = {'delivered', 'cancelled'}

    @staticmethod
    def _sync_shipment_status(db: Session, order: Order, new_status: str):
        shipments = ShipmentRepository.get_by_order_id(db, order.order_id)

        if new_status == 'shipped' and not shipments:
            db.add(
                Shipment(
                    shipment_id=f"SHIP{uuid4().hex[:16]}",
                    order_id=order.order_id,
                    carrier='Pending assignment',
                    tracking_number=f"TRK{uuid4().hex[:12].upper()}",
                    status='created',
                    estimated_delivery_date=datetime.datetime.now() + datetime.timedelta(days=3),
                )
            )
        elif new_status == 'delivered':
            for shipment in shipments:
                shipment.status = 'delivered'
        elif new_status == 'cancelled':
            for shipment in shipments:
                shipment.status = 'cancelled'

    @staticmethod
    def _adjust_inventory_for_status(db: Session, order: Order, old_status: str, new_status: str):
        if old_status == new_status:
            return

        for order_item in order.order_items:
            quantity = order_item.quantity or 1
            inventory_items = InventoryRepository.get_by_product(db, order_item.product_id)
            inventory = next(
                (item for item in inventory_items if item.quantity_reserved > 0),
                inventory_items[0] if inventory_items else None,
            )
            if inventory is None:
                continue

            if old_status in OrderService.RESERVED_STATUSES and new_status == 'delivered':
                inventory.quantity_reserved = max(0, inventory.quantity_reserved - quantity)
                inventory.status = 'out-stock' if inventory.quantity_available == 0 else 'in-stock'
            elif old_status in OrderService.RESERVED_STATUSES and new_status == 'cancelled':
                inventory.quantity_reserved = max(0, inventory.quantity_reserved - quantity)
                inventory.quantity_available += quantity
                inventory.status = 'in-stock'
            elif old_status == 'cancelled' and new_status in OrderService.RESERVED_STATUSES:
                if inventory.quantity_available < quantity:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Insufficient inventory to reopen order for product {order_item.product_id}",
                    )
                inventory.quantity_available -= quantity
                inventory.quantity_reserved += quantity
                inventory.status = 'out-stock' if inventory.quantity_available == 0 else 'in-stock'

    @staticmethod
    def place_order(
        db: Session,
        order_data: dict,
        product_ids: list[str],
        payment_method: str = 'Cash on Delivery',
    ):
        """
        Processes and places a new order, including stock validation and reservation.

        Args:
            db (Session): The database session.
            order_data (dict): A dictionary containing order details.
            product_ids (list[str]): A list of product IDs included in the order.
            payment_method (str): Payment method used for order creation.

        Returns:
            Order: The created order object.

        Raises:
            HTTPException: If the order already exists, products are out of stock,
                           or stock cannot be found in any centre.
        """
        # 1. Check if order ID already exists
        existing = OrderRepository.get_by_id(db, order_data['order_id'])
        if existing:
            raise HTTPException(status_code=400, detail="Order already exists")

        # 2. Check if all products have enough stock
        requested_quantities = Counter(product_ids)
        for p_id, requested_quantity in requested_quantities.items():
            inventory_items = InventoryRepository.get_by_product(db, p_id)
            total_stock = sum(item.quantity_available for item in inventory_items)
            if total_stock < requested_quantity:
                raise HTTPException(status_code=400, detail=f"Product {p_id} is out of stock")

        # 3. Create the Order
        new_order = Order(
            order_id=order_data['order_id'],
            customer_id=order_data['customer_id'],
            status='placed',
            total_amount=order_data['total_amount'],
        )

        # Determine customer's registered city for fulfillment prioritization
        customer = CustomerRepository.get_by_id(db, order_data['customer_id'])
        customer_city = (customer.city or "").strip().lower() if customer else ""

        for p_id, requested_quantity in requested_quantities.items():
            order_item = OrderItem(
                order_id=new_order.order_id,
                product_id=p_id,
                quantity=requested_quantity,
            )
            new_order.order_items.append(order_item)

            # Find warehouses with stock, prioritizing customer's local city
            inventory_items = InventoryRepository.get_by_product(db, p_id)
            inventory_items.sort(
                key=lambda inv: (
                    0 if (inv.centre and inv.centre.city and inv.centre.city.strip().lower() == customer_city) else 1,
                    -inv.quantity_available,
                )
            )

            remaining_quantity = requested_quantity
            for inv in inventory_items:
                if inv.quantity_available <= 0:
                    continue
                reserved_quantity = min(inv.quantity_available, remaining_quantity)
                inv.quantity_available -= reserved_quantity
                inv.quantity_reserved += reserved_quantity
                inv.status = 'out-stock' if inv.quantity_available == 0 else 'in-stock'
                remaining_quantity -= reserved_quantity
                if remaining_quantity == 0:
                    break

            if remaining_quantity:
                raise HTTPException(status_code=400, detail=f"Stock exhausted for {p_id}")

        db.add(new_order)
        PaymentService.create_payment(
            db,
            {
                'payment_id': f'PAY{uuid4().hex[:16]}',
                'order_id': new_order.order_id,
                'amount': new_order.total_amount,
                'payment_method': payment_method,
                'status': 'pending' if payment_method == 'Cash on Delivery' else 'completed',
            },
            commit=False,
        )
        db.commit()

        db.refresh(new_order)
        return new_order

    @staticmethod
    def get_order(db: Session, order_id: str):
        """
        Retrieves an order by its unique ID.

        Args:
            db (Session): The database session.
            order_id (str): The unique identifier of the order.

        Returns:
            Order: The order object.

        Raises:
            HTTPException: If the order is not found.
        """
        order = OrderRepository.get_by_id(db, order_id)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        return order

    @staticmethod
    def update_order_status(db: Session, order_id: str, status: str):
        """
        Updates the status of an order and synchronizes inventory and shipment states.

        Args:
            db (Session): The database session.
            order_id (str): The unique identifier of the order.
            status (str): The new status of the order.

        Returns:
            Order: The updated order object.

        Raises:
            HTTPException: If the status transition is invalid or order not found.
        """
        order = OrderRepository.get_by_id(db, order_id)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        old_status = order.status
        normalized_status = status.strip().lower()

        if normalized_status not in OrderService.ALLOWED_STATUSES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid order status '{status}'. Allowed statuses are: {', '.join(sorted(OrderService.ALLOWED_STATUSES))}",
            )

        if old_status in OrderService.TERMINAL_STATUSES and normalized_status != old_status:
            raise HTTPException(
                status_code=400,
                detail=f"Order is in terminal state '{old_status}' and cannot transition to '{normalized_status}'",
            )

        OrderService._adjust_inventory_for_status(db, order, old_status, normalized_status)
        OrderService._sync_shipment_status(db, order, normalized_status)
        if normalized_status == 'confirmed':
            PaymentService.complete_prepaid_payment(db, order.order_id)
        elif normalized_status == 'delivered':
            PaymentService.complete_cash_on_delivery(db, order.order_id)
        elif normalized_status == 'cancelled':
            PaymentService.refund_order_payments(db, order.order_id)

        order.status = normalized_status
        db.commit()
        db.refresh(order)
        return order
    
    @staticmethod
    def cancel_order_with_restock(db: Session, order_id: str, reason: str = "Customer request") -> dict:
        """
        Safely cancels an order if it has not yet shipped, restores inventory,
        and triggers refund processing.
        """
        order = OrderRepository.get_by_id(db, order_id)
        if not order:
            raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")

        # Invariant Guardrail: Cannot cancel already dispatched or delivered orders
        shipments = ShipmentRepository.get_by_order_id(db, order_id)
        for s in shipments:
            if s.status.lower() in {"shipped", "in-transit", "delivered"}:
                raise HTTPException(
                    status_code=400,
                    detail=f"Order '{order_id}' cannot be cancelled because shipment is '{s.status}'."
                )

        if order.status.lower() in {"shipped", "delivered"}:
            raise HTTPException(
                status_code=400,
                detail=f"Order '{order_id}' is already '{order.status}' and cannot be cancelled."
            )

        if order.status.lower() == "cancelled":
            return {
                "order_id": order.order_id,
                "status": "cancelled",
                "message": f"Order '{order_id}' is already cancelled.",
                "inventory_restocked": False,
                "refund_processed": False,
            }

        # Restock inventory and update status via OrderService workflow
        OrderService.update_order_status(db, order_id, "cancelled")

        return {
            "order_id": order.order_id,
            "status": "cancelled",
            "message": f"Order '{order_id}' cancelled successfully. Reason: {reason}.",
            "inventory_restocked": True,
            "refund_processed": True,
        }