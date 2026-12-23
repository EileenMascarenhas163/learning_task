# Class Diagram

```mermaid
classDiagram
    class AgentSettings {
        +SecretStr gemini_api_key
        +str gemini_model
        +str gemini_fallback_models
        +float gemini_temperature
        +int gemini_thinking_budget
        +float max_auto_refund_limit
        +int max_agent_iterations
        +fallback_model_list() List~str~
    }

    class ToolkitContext {
        +Session db
        +str customer_id
        +list action_audit_trail
        +list guardrail_checks
        +bool escalated
        +str created_ticket_id
        +bool has_prior_turns
        +bool user_confirmed
        +is_authorized_order(order) bool
        +record(tool, input, output) str
    }

    class AgentToolkit {
        +get_langchain_tools() List~StructuredTool~
    }

    class SupportAgent {
        +Session db
        +str customer_id
        +AgentToolkit toolkit
        +list tools
        -_build_graph(model_name) CompiledStateGraph
        -_prepare_turn(user_message, session_history) list
        +run(user_message, session_history) dict
        +stream(user_message, session_history) Iterator~dict~
    }

    class OrderService {
        +place_order(db, order_data, product_ids, payment_method) Order
        +get_order(db, order_id) Order
        +update_order_status(db, order_id, status) Order
        +cancel_order_with_restock(db, order_id, reason) dict
    }

    class ShipmentService {
        +create_shipment(db, shipment_data) Shipment
        +get_shipment(db, shipment_id) Shipment
        +update_shipment_status(db, shipment_id, status) Shipment
    }

    class TicketService {
        +create_ticket(db, payload) SupportTicket
        +get_ticket(db, ticket_id) SupportTicket
        +list_customer_tickets(db, customer_id, skip, limit) list
        +update_status(db, ticket_id, payload) SupportTicket
    }

    class AnalyticsService {
        +Session db
        +get_dashboard_kpis(region, category, date_range) DashboardAnalyticsResponse
    }

    ToolkitContext <|-- AgentToolkit
    SupportAgent --> AgentToolkit : uses
    SupportAgent --> AgentSettings : reads
    AgentToolkit --> OrderService : invokes
    AgentToolkit --> TicketService : invokes
    ShipmentService --> OrderService : syncs status
```
