# Class Diagram

```mermaid
classDiagram
    direction TB

    namespace Schema_Entities {
        class Customer {
            +str customer_id
            +str name
            +str email
            +str address
            +str city
            +str phone_number
        }

        class Product {
            +str product_id
            +str name
            +float price
            +str category
            +float weight
        }

        class FulfilmentCentre {
            +str centre_id
            +str city
            +int capacity
            +int current_load
            +str location
            +has_capacity(load) bool
        }

        class Inventory {
            +str inventory_id
            +str product_id
            +str centre_id
            +int quantity_available
            +int quantity_reserved
            +str status
        }

        class Order {
            +str order_id
            +str customer_id
            +str status
            +datetime created_at
            +float total_amount
        }

        class OrderItem {
            +str order_id
            +str product_id
            +int quantity
        }

        class Payment {
            +str payment_id
            +str order_id
            +float amount
            +str payment_method
            +str status
        }

        class Shipment {
            +str shipment_id
            +str order_id
            +str carrier
            +str tracking_number
            +str status
            +datetime estimated_delivery_date
        }

        class SupportTicket {
            +str ticket_id
            +str customer_id
            +str order_id
            +str category
            +str status
            +str priority
            +str subject
            +str description
            +str resolution_notes
            +datetime created_at
            +datetime updated_at
        }
    }

    namespace Service_Layer {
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
            +get_dashboard_kpis(region, category, date_range) dict
        }
    }

    namespace Agent_Layer {
        class AgentSettings {
            +str gemini_model
            +str gemini_fallback_models
            +float gemini_temperature
            +int gemini_thinking_budget
            +float max_auto_refund_limit
            +int max_agent_iterations
            +fallback_model_list() list
        }

        class ToolkitContext {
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
            +get_langchain_tools() list
        }

        class SupportAgent {
            +str customer_id
            +AgentToolkit toolkit
            +list tools
            -_build_graph(model_name)
            -_prepare_turn(user_message, session_history) list
            +run(user_message, session_history) dict
            +stream(user_message, session_history)
        }
    }

    %% Schema Relationships
    Customer "1" --> "*" Order : places
    Customer "1" --> "*" SupportTicket : opens
    FulfilmentCentre "1" --> "*" Inventory : stores
    Product "1" --> "*" Inventory : stocked in
    Product "1" --> "*" OrderItem : included in
    Order "1" *-- "1..*" OrderItem : contains
    Order "1" --> "*" Payment : paid by
    Order "1" --> "*" Shipment : fulfilled by
    Order "0..1" --> "*" SupportTicket : referenced by

    %% Service & Agent Relationships
    ToolkitContext <|-- AgentToolkit
    SupportAgent --> AgentToolkit : uses
    SupportAgent --> AgentSettings : reads
    AgentToolkit --> OrderService : invokes
    AgentToolkit --> TicketService : invokes
    OrderService --> Order : manages
    OrderService --> Inventory : reserves/restocks
    ShipmentService --> Shipment : manages
    ShipmentService --> OrderService : syncs status
    TicketService --> SupportTicket : manages
```
