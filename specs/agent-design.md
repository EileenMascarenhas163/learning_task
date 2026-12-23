# Agent Design Architecture & Process Flow

## 1. Agent Design Architecture

* **Framework**: LangChain (`ChatGoogleGenerativeAI`, `StructuredTool`) + LangGraph (`StateGraph`, `ToolNode`).
* **Modular Structure**:
  * [agent/core.py](../agent/core.py): `SupportAgent` (`run` and `stream` orchestration).
  * [agent/graph.py](../agent/graph.py): `AgentState` and `build_support_graph(...)`.
  * [agent/context.py](../agent/context.py): `extract_text`, `to_langchain_messages`, `is_explicit_confirmation`, and `get_customer_context`.
  * [agent/tools/](../agent/tools/__init__.py): `order_tools.py` (`get_order_details`, `get_shipment_status`, `cancel_order`, `process_refund`) and `support_tools.py` (`policy_lookup`, `create_ticket`).
* **Config ([agent/config.py](../agent/config.py))**: Loaded from `.env` (`GEMINI_API_KEY` as `SecretStr`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODELS`, `GEMINI_TEMPERATURE`, `GEMINI_THINKING_BUDGET=0`, `MAX_AUTO_REFUND_LIMIT=10000.00`, `MAX_AGENT_ITERATIONS=6`).
* **Guardrails ([agent/guardrails.py](../agent/guardrails.py))**:
  * `validate_refund_threshold(amount)`: blocks autonomous refunds `> ₹10,000.00` (requires supervisor approval).
  * `validate_cancellation_invariant(shipment_status, order_status)`: blocks cancelling `shipped`, `in-transit`, or `delivered` orders.
* **Persona & Behavioral Rules ([agent/prompts.py](../agent/prompts.py))**:
  * Natural, concise live-chat persona (**Mira**), 2–3 sentence replies without tool narration.
  * **No Proactive Cancellation**: never suggests cancelling or refunding unless the customer explicitly asks.
  * **Strict Confirmation Gate**: `cancel_order`, `process_refund`, and `create_ticket` require `has_prior_turns == True` and `user_confirmed == True`.
  * **Clarification-First Ticket Flow**: asks clarifying questions first; if still unresolved, asks *"Would you like me to raise a support ticket? A support agent will reply back within 24 hours."* before calling `create_ticket`.
* **Security / Identity Isolation**:
  * `customer_id` is resolved strictly from the verified JWT in `_resolve_customer_id`.
  * `get_customer_context()` pre-loads only `WHERE Order.customer_id == self.customer_id`.
  * `ToolkitContext.is_authorized_order(order)` enforces row-level ownership on every tool call.

## 2. Support Agent Process Flow

```mermaid
flowchart TD
    U["Customer sends message\nPOST /api/v1/support/chat/stream"] --> JWT["Verify JWT & resolve customer_id\n(_resolve_customer_id)"]
    JWT --> CTX["Pre-load recent orders & detect confirmation\n(get_customer_context + is_explicit_confirmation)"]
    CTX --> AGENT["LangGraph: agent node\n(ChatGoogleGenerativeAI + SYSTEM_INSTRUCTION)"]
    AGENT --> DECIDE{"Tool calls requested\nand iterations < max?"}

    DECIDE -- "Yes" --> TOOLS["LangGraph: ToolNode\n(order_tools / support_tools)"]
    TOOLS --> WRITE{"Write tool?\n(cancel / refund / create_ticket)"}
    WRITE -- "No (Read-only)" --> EXEC["Execute lookup & record audit trail"]
    WRITE -- "Yes & NOT confirmed" --> BLOCK["Block & return confirmation_required\n(Ask customer first)"]
    WRITE -- "Yes & confirmed" --> EXEC
    BLOCK --> AGENT
    EXEC --> AGENT

    DECIDE -- "No (Final Text)" --> SSE["Stream text chunks via SSE\ndata: {type: 'chunk', content}"]
    SSE --> DONE["Emit final event\ndata: {type: 'done', ticket_id, escalated}"]
```
