# Entity-Relationship (ER) Diagram

Database engine: **SQLite** (`sqlite:///./retailco.db`) with `PRAGMA foreign_keys=ON`.

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : places
    CUSTOMERS ||--o{ SUPPORT_TICKETS : opens
    FULFILMENT_CENTRES ||--o{ INVENTORY : stores
    PRODUCTS ||--o{ INVENTORY : stocked_in
    PRODUCTS ||--o{ ORDER_ITEMS : included_in
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : paid_by
    ORDERS ||--o{ SHIPMENTS : fulfilled_by
    ORDERS ||--o{ SUPPORT_TICKETS : referenced_by

    CUSTOMERS {
        string customer_id PK
        string name
        string email UK
        text address
        string city
        string phone_number
        string hashed_password
    }

    FULFILMENT_CENTRES {
        string centre_id PK
        string city
        int capacity
        int current_load
        string location
    }

    PRODUCTS {
        string product_id PK
        string name
        float price
        string category
        float weight
    }

    INVENTORY {
        string inventory_id PK
        string product_id FK
        string centre_id FK
        int quantity_available
        int quantity_reserved
        string status
    }

    ORDERS {
        string order_id PK
        string customer_id FK
        string status
        datetime created_at
        float total_amount
    }

    ORDER_ITEMS {
        string order_id PK,FK
        string product_id PK,FK
        int quantity
    }

    PAYMENTS {
        string payment_id PK
        string order_id FK
        float amount
        string payment_method
        string status
    }

    SHIPMENTS {
        string shipment_id PK
        string order_id FK
        string carrier
        string tracking_number
        string status
        datetime estimated_delivery_date
    }

    SUPPORT_TICKETS {
        string ticket_id PK
        string customer_id FK
        string order_id FK
        string category
        string status
        string priority
        string subject
        text description
        text resolution_notes
        datetime created_at
        datetime updated_at
    }
```
