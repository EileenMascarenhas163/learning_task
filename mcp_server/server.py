import json
import os
from typing import Optional

from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.server import Context

from agent.guardrails import validate_cancellation_invariant, validate_refund_threshold
from app.repositories.order_repository import OrderRepository
from app.repositories.shipment_repository import ShipmentRepository
from app.schemas.ticket import TicketCreate, TicketUpdateStatus
from app.services.order_service import OrderService
from app.services.payment_service import PaymentService
from app.services.ticket_service import TicketService
from db.session import SessionLocal
from knowledge.retriever import lookup_policy
from mcp_server.auth import is_authorized_order, verify_bearer_token

MCP_HOST = os.getenv("MCP_HOST", "127.0.0.1")
MCP_PORT = int(os.getenv("MCP_PORT", "8001"))

mcp = FastMCP("retailco-support", host=MCP_HOST, port=MCP_PORT)


def _get_authenticated_user(ctx: Context) -> dict:
    """Extract and verify the caller's Bearer JWT from the MCP HTTP request headers."""
    request = getattr(ctx.request_context, "request", None)
    auth_header = request.headers.get("authorization") if request else None
    return verify_bearer_token(auth_header)


@mcp.tool()
def get_order_details(order_id: str, ctx: Context) -> str:
    """Retrieves order details (status, total, items, payments) for the authenticated customer."""
    user = _get_authenticated_user(ctx)
    with SessionLocal() as db:
        order = OrderRepository.get_by_id(db, order_id)
        if not order or not is_authorized_order(user, order):
            return json.dumps({"error": f"Order '{order_id}' not found"})
        return json.dumps({
            "order_id": order.order_id,
            "customer_id": order.customer_id,
            "status": order.status,
            "total_amount": float(order.total_amount),
            "created_at": str(order.created_at),
            "items": [{"product_id": i.product_id, "quantity": i.quantity} for i in order.order_items],
            "payments": [{"payment_id": p.payment_id, "amount": float(p.amount), "status": p.status} for p in order.payments],
        })


@mcp.tool()
def get_shipment_status(order_id: str, ctx: Context) -> str:
    """Retrieves carrier, tracking number, and delivery status for an order."""
    user = _get_authenticated_user(ctx)
    with SessionLocal() as db:
        order = OrderRepository.get_by_id(db, order_id)
        if not order or not is_authorized_order(user, order):
            return json.dumps({"shipment_found": False, "error": f"Order '{order_id}' not found"})
        shipments = ShipmentRepository.get_by_order_id(db, order_id)
        if not shipments:
            return json.dumps({"shipment_found": False, "status": "not_dispatched", "carrier": "Unassigned"})
        s = shipments[0]
        return json.dumps({
            "shipment_found": True,
            "shipment_id": s.shipment_id,
            "carrier": s.carrier,
            "tracking_number": s.tracking_number,
            "status": s.status,
            "estimated_delivery_date": str(s.estimated_delivery_date) if s.estimated_delivery_date else None,
        })


@mcp.tool()
def policy_lookup(query: str) -> str:
    """Searches corporate policy documents (returns, refunds, shipping SLAs, warranties)."""
    matches = lookup_policy(query, top_k=2)
    return json.dumps([
        {"section": m["section"], "source": m["source"], "text": m["text"]}
        for m in matches
    ])


@mcp.tool()
def cancel_order(order_id: str, ctx: Context, reason: str = "Customer request") -> str:
    """Cancels an unshipped order and restores inventory stock."""
    user = _get_authenticated_user(ctx)
    with SessionLocal() as db:
        order = OrderRepository.get_by_id(db, order_id)
        if not order or not is_authorized_order(user, order):
            return json.dumps({"success": False, "error": f"Order '{order_id}' not found"})


        outcome = OrderService.cancel_order_with_restock(db, order_id, reason)
        return json.dumps({"success": True, "details": outcome})


@mcp.tool()
def process_refund(payment_id: str, amount: float, ctx: Context, reason: str = "Customer requested refund") -> str:
    """Executes a payment refund within the ₹10,000.00 autonomous limit."""
    _get_authenticated_user(ctx)
    check = validate_refund_threshold(amount)
    if not check["passed"]:
        return json.dumps({"success": False, "error": check["message"], "escalation_required": True})

    with SessionLocal() as db:
        outcome = PaymentService.process_refund(db, payment_id, amount=amount, reason=reason)
        return json.dumps({"success": True, "details": outcome})


@mcp.tool()
def create_ticket(
    subject: str,
    description: str,
    ctx: Context,
    category: str = "GENERAL",
    priority: str = "MEDIUM",
    order_id: Optional[str] = None,
    status: str = "OPEN",
) -> str:
    """Creates a support ticket for the authenticated customer."""
    user = _get_authenticated_user(ctx)
    customer_id = user.get("customer_id")
    if not customer_id:
        return json.dumps({"success": False, "error": "Authenticated customer_id is required"})

    with SessionLocal() as db:
        payload = TicketCreate(
            customer_id=customer_id,
            order_id=order_id,
            category=category,
            priority=priority,
            subject=subject,
            description=description,
        )
        ticket = TicketService.create_ticket(db, payload)
        if status != "OPEN":
            ticket = TicketService.update_status(
                db,
                ticket.ticket_id,
                TicketUpdateStatus(status=status, resolution_notes=description),
            )
        return json.dumps({
            "success": True,
            "ticket_id": ticket.ticket_id,
            "status": ticket.status,
            "priority": ticket.priority,
        })


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
