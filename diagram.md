# Entity Relationship Diagram — Internal Request & Asset Management Portal

```mermaid
erDiagram
    DEPARTMENT ||--o{ USER : "has members (department_id)"
    USER       |o--o| DEPARTMENT : "manages (manager_id)"
    DEPARTMENT ||--o{ TICKET : "handles (department_id)"
    USER       ||--o{ TICKET : "requests (requester_id)"
    USER       |o--o{ TICKET : "handles (assignee_id)"
    TICKET     ||--o{ COMMENT : "has"
    USER       ||--o{ COMMENT : "writes (author_id)"
    TICKET     ||--o{ AUDIT_LOG : "tracked by"
    USER       ||--o{ AUDIT_LOG : "performs (performed_by)"
    USER       ||--o{ NOTIFICATION : "receives (recipient_id)"

    DEPARTMENT {
        int id PK
        string name
        string code
        int manager_id FK "an employee, nullable"
        boolean requires_approval
        datetime created_at
    }

    USER {
        int id PK
        string name
        string email
        string password_hash
        boolean is_admin
        int department_id FK "home department"
        datetime created_at
    }

    TICKET {
        int id PK
        string ticket_number
        string title
        text description
        string status "OPEN | PENDING_APPROVAL | IN_PROGRESS | RESOLVED | CLOSED | REJECTED"
        string priority "LOW | MEDIUM | HIGH | CRITICAL"
        int requester_id FK
        int assignee_id FK
        int department_id FK "target department"
        datetime created_at
        datetime updated_at
    }

    COMMENT {
        int id PK
        int ticket_id FK
        int author_id FK
        text body
        boolean is_internal
        datetime created_at
    }

    AUDIT_LOG {
        int id PK
        string entity_type
        int entity_id
        string action
        int performed_by FK
        text old_value
        text new_value
        datetime timestamp
    }

    NOTIFICATION {
        int id PK
        int recipient_id FK
        string title
        string message
        boolean is_read
        datetime sent_at
    }
```
````

**Rules this model implies:**
- `USER.department_id` is where the person works. `TICKET.department_id` is the department that must handle the request. They can differ. For example, a Finance employee raises a ticket to IT.
- A user is a manager if `DEPARTMENT.manager_id = user.id`. Nothing is stored on the user, so there is no role to get out of sync.
- A manager cannot approve or reject their own ticket. Another manager or an admin must do it.

## api_spec.md

````markdown api_spec.md
# API Spec: Internal Request & Asset Management Portal

**Base URL:** `/api/v1`
**Auth:** JWT in an HTTP-only cookie. All endpoints except `/auth/login` require authentication.

**Access levels.** Every user is an Employee, and the other two levels are added on top of that:
- `E`: any logged-in employee
- `M`: the employee who manages the ticket's department
- `A`: admin (`is_admin = true`)

## 1. Auth
| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/auth/login` | Log in and set the JWT cookie | Public |
| POST | `/auth/logout` | Clear the cookie | E |
| GET | `/auth/me` | Current user, plus `is_admin`, `is_manager` and `managed_department_id` | E |

## 2. Users
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/users` | List users (paginated, filter by `department_id`) | A |
| POST | `/users` | Create an employee | A |
| GET | `/users/{id}` | Get a user | A |
| PATCH | `/users/{id}` | Update details, home department or `is_admin` | A |
| DELETE | `/users/{id}` | Deactivate a user | A |

## 3. Departments (replaces categories)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/departments` | List departments (used for the "raise to" dropdown) | E |
| POST | `/departments` | Create a department | A |
| PATCH | `/departments/{id}` | Update the name, code or `requires_approval` | A |
| PUT | `/departments/{id}/manager` | Set the manager, body: `{ "user_id": 12 }` | A |
| DELETE | `/departments/{id}/manager` | Remove the manager | A |

## 4. Tickets
| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/tickets` | Create a ticket, body includes `department_id` (starts as `OPEN`) | E |
| GET | `/tickets` | List tickets with pagination, filters and search | E (scoped) |
| GET | `/tickets/{id}` | Get ticket details with comments and status history | E (scoped) |
| PATCH | `/tickets/{id}` | Edit title, description or priority | Requester (while `OPEN`), M, A |
| POST | `/tickets/{id}/assign` | Assign or reassign the ticket | M, A |
| POST | `/tickets/{id}/transition` | Change status, body: `{ "to_status": "...", "reason": "..." }` | M, A (requester can close their own `RESOLVED` ticket) |

**List query params:** `page`, `page_size`, `status`, `priority`, `department_id`, `q` (ticket number or title), `sort`, `view` (`mine` | `department`)

**Visibility scope:**
- **Employee:** tickets they requested.
- **Manager:** their own tickets, plus all tickets for the department they manage.
- **Admin:** all tickets.

**Allowed status transitions** (anything else returns `409`):
```
OPEN → PENDING_APPROVAL → IN_PROGRESS → RESOLVED → CLOSED
PENDING_APPROVAL → REJECTED
```

**Business rules:**
- Approve and reject are done by `M` or `A`, and never by the ticket's own requester.
- If the department has `requires_approval = false`, a ticket may move from `OPEN` straight to `IN_PROGRESS`.

## 5. Comments
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/tickets/{id}/comments` | List comments (internal notes hidden from the requester unless they are M or A) | E (scoped) |
| POST | `/tickets/{id}/comments` | Add a comment (`is_internal` allowed for M and A only) | E (scoped) |

## 6. Audit Logs
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/tickets/{id}/history` | Change history for a ticket | E (scoped) |
| GET | `/audit-logs` | Org-wide logs (filter by `entity_type`, `entity_id`, `performed_by`, date range) | A |

Audit logs are written automatically. There are no create, update or delete endpoints for them.

## 7. Dashboard
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/dashboard/me` | My ticket counts by status and recent tickets | E |
| GET | `/dashboard/manager` | Pending approvals and tickets assigned to me | M |
| GET | `/dashboard/admin` | Counts by status and by department | A |

## 8. Notifications
| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/notifications` | List my notifications (`?unread=true`) | E |
| PATCH | `/notifications/{id}/read` | Mark one as read | E |
| POST | `/notifications/read-all` | Mark all as read | E |

Notifications are triggered on ticket assignment and status change.

## 9. Conventions
**Paginated response:**
```json
{ "items": [], "page": 1, "page_size": 20, "total": 134 }
```

**Error response:**
```json
{ "error": { "code": "INVALID_TRANSITION", "message": "Cannot move OPEN to CLOSED" } }
```

| Code | Meaning |
|---|---|
| 200 / 201 | Success / created |
| 400 / 422 | Validation error |
| 401 | Not authenticated |
| 403 | Not permitted (for example, not the manager of this department) |
| 404 | Not found |
| 409 | Invalid status transition |
````

## design_spec.md changes

Only the affected parts are shown. Everything else stays the same.

**Section 1.** Change these two sentences:
```markdown specs/design_spec.md
// ... existing code ...

The workflow initiates when an authenticated Employee submits a structured service request to a department (for example IT, HR or Finance) with dynamic form attributes and priority levels. The system routes the ticket into a state-governed approval engine owned by that department. All users are Employees; an Employee who is set as a department's manager reviews its pending tickets, triggering multi-stage state transitions from Open and Pending Approval to In-Progress, Resolved, or Rejected.

// ... rest of section ...
```

**Section 2.** Replace the User, Department and Category rows and update Ticket:
```markdown specs/design_spec.md
// ... existing code ...

| **User** | id, name, email, password_hash, is_admin, department_id, created_at | **Class** | Every person is an Employee. Manager status is derived from `Department.manager_id`, so one person can raise tickets and also manage a department. `is_admin` grants org-wide access. |
| **Department** | id, name, code, manager_id, requires_approval, created_at | **Class** | Single entity for both the organisational unit and the request type. Owns the approval policy and the manager assignment, and is the routing target of every ticket. |
| **Ticket** | id, ticket_number, title, description, status, priority, requester_id, assignee_id, department_id, created_at, updated_at | **Class** | Central stateful aggregate root managing a strict lifecycle workflow (OPEN → PENDING_APPROVAL → IN_PROGRESS → RESOLVED → CLOSED/REJECTED). |

// ... rest of table ...
```
Delete the **Category** row.

**Section 3.** Use the new `diagram.md` ER diagram, and replace the relationship bullets:
```markdown specs/design_spec.md
// ... existing code ...

- **Department** has many **Users** as members (1:N) and optionally one **User** as manager (0..1).
- **Ticket** is raised to one **Department** (N:1). It has one requester and an optional assignee, both **Users**.
- **Ticket** owns its **Comment** (1:N) and **AuditLog** (1:N) records.

// ... rest of section ...
```

**Sections 5 and 8.** Replace the RBAC wording:
```markdown specs/design_spec.md
// ... existing code ...

2. **RBAC & Middleware Guard Implementation**: Implement JWT authentication, password hashing, and policy checks `is_authenticated`, `is_department_manager(ticket.department_id)` and `is_admin`. A manager cannot approve their own ticket.

// ... rest of plan ...
~~~
Also replace the schema list in step 1 with `Users`, `Departments`, `Tickets`, `Comments`, `AuditLogs`.

**Section 10.** Replace "Users, Departments, Categories, and Tickets" with "Users, Departments, and Tickets", and replace "across Employees, Managers, and Admins" with "across Employees, Department Managers, and Admins".

To save these files, use the **Apply** button on each code block. You can also switch to **Agent Mode** using the Mode Selector dropdown and I'll update `diagram.md`, `api_spec.md` and `design_spec.md` for you.