from typing import List
from langchain_core.tools import StructuredTool

from agent.guardrails import validate_cancellation_invariant, validate_refund_threshold
from agent.tools.base import ToolkitContext
from app.repositories.order_repository import OrderRepository
from app.repositories.shipment_repository import ShipmentRepository
from app.services.order_service import OrderService
from app.services.payment_service import PaymentService


def build_order_tools(ctx: ToolkitContext) -> List[StructuredTool]:
    """Builds LangChain tools for order, shipment, cancellation, and refund actions."""

    def get_order_details(order_id: str) -> str:
        """Retrieves complete order information including customer_id, order status, total amount, and products."""
        order = OrderRepository.get_by_id(ctx.db, order_id)
        if not order or not ctx.is_authorized_order(order):
            res = {"error": f"Order '{order_id}' not found"}
        else:
            res = {
                "order_id": order.order_id,
                "customer_id": order.customer_id,
                "status": order.status,
                "total_amount": float(order.total_amount),
                "created_at": str(order.created_at),
                "items": [{"product_id": item.product_id, "quantity": item.quantity} for item in order.order_items],
                "payments": [{"payment_id": p.payment_id, "amount": float(p.amount), "status": p.status} for p in order.payments],
            }
        return ctx.record("get_order_details", {"order_id": order_id}, res)

    def get_shipment_status(order_id: str) -> str:
        """Retrieves carrier tracking information, transit status, carrier name, and estimated delivery date."""
        order = OrderRepository.get_by_id(ctx.db, order_id)
        if not order or not ctx.is_authorized_order(order):
            res = {"shipment_found": False, "error": f"Order '{order_id}' not found"}
            return ctx.record("get_shipment_status", {"order_id": order_id}, res)

        shipments = ShipmentRepository.get_by_order_id(ctx.db, order_id)
        if not shipments:
            res = {"shipment_found": False, "status": "not_dispatched", "carrier": "Unassigned"}
        else:
            s = shipments[0]
            res = {
                "shipment_found": True,
                "shipment_id": s.shipment_id,
                "carrier": s.carrier,
                "tracking_number": s.tracking_number,
                "status": s.status,
                "estimated_delivery_date": str(s.estimated_delivery_date) if s.estimated_delivery_date else None,
            }
        return ctx.record("get_shipment_status", {"order_id": order_id}, res)

    def cancel_order(order_id: str, reason: str = "Customer request") -> str:
        """Cancels an eligible order ONLY after the customer has explicitly confirmed."""
        if not ctx.has_prior_turns or not ctx.user_confirmed:
            res = {
                "success": False,
                "confirmation_required": True,
                "error": "Do not cancel yet. Ask the customer for explicit confirmation first.",
            }
            return ctx.record("cancel_order", {"order_id": order_id, "blocked": True}, res)

        order = OrderRepository.get_by_id(ctx.db, order_id)
        if not order or not ctx.is_authorized_order(order):
            res = {"success": False, "error": f"Order '{order_id}' not found"}
        else:
            shipments = ShipmentRepository.get_by_order_id(ctx.db, order_id)
            ship_status = shipments[0].status if shipments else "not_dispatched"
            check = validate_cancellation_invariant(ship_status, order.status)
            ctx.guardrail_checks.append(check)

            if not check["passed"]:
                res = {"success": False, "error": check["message"]}
            else:
                try:
                    outcome = OrderService.cancel_order_with_restock(ctx.db, order_id, reason)
                    res = {"success": True, "details": outcome}
                except Exception as exc:
                    res = {"success": False, "error": str(exc)}

        return ctx.record("cancel_order", {"order_id": order_id, "reason": reason}, res)

    def process_refund(payment_id: str, amount: float, reason: str = "Customer requested refund") -> str:
        """Executes a payment refund ONLY after the customer has explicitly confirmed. Strictly prevents refunds exceeding ₹10,000.00."""
        if not ctx.has_prior_turns or not ctx.user_confirmed:
            res = {
                "success": False,
                "confirmation_required": True,
                "error": "Do not process the refund yet. Ask the customer for explicit confirmation first.",
            }
            return ctx.record("process_refund", {"payment_id": payment_id, "amount": amount, "blocked": True}, res)

        check = validate_refund_threshold(amount)
        ctx.guardrail_checks.append(check)

        if not check["passed"]:
            res = {
                "success": False,
                "error": check["message"],
                "escalation_required": True,
            }
        else:
            try:
                outcome = PaymentService.process_refund(ctx.db, payment_id, amount=amount, reason=reason)
                res = {"success": True, "details": outcome}
            except Exception as exc:
                res = {"success": False, "error": str(exc)}

        return ctx.record("process_refund", {"payment_id": payment_id, "amount": amount}, res)

    return [
        StructuredTool.from_function(get_order_details),
        StructuredTool.from_function(get_shipment_status),
        StructuredTool.from_function(cancel_order),
        StructuredTool.from_function(process_refund),
    ]
