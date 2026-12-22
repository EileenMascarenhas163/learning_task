# API Specification

Base URL: `http://127.0.0.1:8000` (proxied via Vite at `/api`, `/v1`, `/health` in development).

## Authentication & Session
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/login` | Public | OAuth2 password login; returns `access_token` JSON + sets `HttpOnly` `refresh_token` cookie (`Path=/`). |
| `POST` | `/api/v1/auth/refresh` | Cookie | Reads `refresh_token` cookie, rotates cookie, and returns a new `access_token`. |
| `POST` | `/api/v1/auth/logout` | Public | Clears the `refresh_token` cookie. |
| `GET` | `/health` | Public | Liveness probe (`{"status": "ok"}`). |

---

## Customers (`/v1/customers`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/v1/customers/signup` | Public | Register a new customer account. |
| `GET` | `/v1/customers/` | `admin` | List all customers. |
| `POST` | `/v1/customers/` | Authenticated | Create customer record. |
| `GET` | `/v1/customers/{customer_id}` | `admin` / owner | Get customer profile. |
| `PATCH` | `/v1/customers/{customer_id}` | `admin` / owner | Update customer profile. |

---

## Products, Inventory & Centres (`/v1`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/v1/products/` | Authenticated | List (with `search`, `category`, `skip`, `limit`) or create product. |
| `GET` / `PATCH` / `DELETE` | `/v1/products/{product_id}` | Authenticated | Read, update, or delete a product. |
| `GET` / `POST` | `/v1/inventory/` | Authenticated | List or create/restock inventory records. |
| `PATCH` / `PUT` / `DELETE` | `/v1/inventory/{inventory_id}` | Authenticated | Adjust stock/status or delete inventory record. |
| `GET` / `POST` | `/v1/center/` | Authenticated | List or create fulfilment centres. |
| `GET` / `PATCH` / `PUT` / `DELETE` | `/v1/center/{centre_id}` | Authenticated | Read, update, or delete a fulfilment centre. |

---

## Orders, Shipments & Payments (`/v1`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/v1/orders/` | `admin` / owner | Place order, reserve stock, create payment record. |
| `GET` | `/v1/orders/` | `admin` (all) / `customer` (own) | List orders with `status`, `search`, `skip`, `limit`. |
| `GET` | `/v1/orders/{order_id}` | `admin` / owner | Get single order details. |
| `PUT` | `/v1/orders/{order_id}/status` | `admin` (any) / owner (`confirmed`, `cancelled`) | Update order status & sync inventory/shipment. |
| `POST` | `/v1/orders/{order_id}/cancel` | `admin` / owner | Cancel eligible order and restock inventory. |
| `GET` / `POST` | `/v1/shipments/` | Authenticated | List or create shipments. |
| `GET` | `/v1/shipments/by-order/{order_id}` | Authenticated | Get shipments for an order. |
| `PUT` | `/v1/shipments/{shipment_id}/status` | Authenticated | Update shipment status (`created`, `in-transit`, `delivered`, `cancelled`). |
| `GET` / `POST` / `PUT` | `/v1/payment/*` | Authenticated | Create, list, update status, or refund payments. |

---

## Analytics (`/v1/analytics`)
| Method | Endpoint | Role | Query Params | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/v1/analytics/dashboard-kpis` | Authenticated | `region`, `category`, `date_range` (`today`, `7d`, `30d`, `all`) | Returns `kpis` (`total_revenue`, `order_count`, `aov`), `category_revenue`, and `revenue_trend`. |

---

## Support AI Agent & Tickets (`/api/v1`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/support/chat` | `admin` / owner | Non-streaming support agent turn (`SupportChatRequest` → `SupportChatResponse`). |
| `POST` | `/api/v1/support/chat/stream` | `admin` / owner | SSE stream (`data: {"type": "chunk", "content": "..."}` → `{"type": "done", ...}`). |
| `GET` | `/api/v1/tickets/` | `support` / `admin` | List all support tickets (optional `status`, `skip`, `limit`). |
| `POST` | `/api/v1/tickets/` | `support` / `admin` / owner | Create a support ticket. |
| `GET` | `/api/v1/tickets/{ticket_id}` | `support` / `admin` / owner | Get single ticket. |
| `GET` | `/api/v1/tickets/customer/{customer_id}` | `support` / `admin` / owner | List tickets for a customer. |
| `PUT` | `/api/v1/tickets/{ticket_id}/status` | `support` / `admin` | Update ticket status (`OPEN`, `ESCALATED`, `RESOLVED`, `CLOSED`) and `resolution_notes`. |
