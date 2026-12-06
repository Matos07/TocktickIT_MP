# Lab 4 REST API Contract

Extends `docs/lab-03/api-spec.md`. All endpoints require an authenticated session cookie (`401` if missing/expired, `403` if `mustChangePassword` is true).

---

## 1. Actions Taken Endpoints

### 1.1. `GET /api/tickets/:id/actions-taken`
- **Roles:** `REQUESTER` (only if `ticket.requesterId === req.user.id`, else `403`), `IT_STAFF`, `ADMINISTRATOR`.
- **Response (`200 OK`):** Array ordered by `actionDateTime DESC, id DESC`:
```json
[
  {
    "id": 1,
    "ticketId": 42,
    "actionDateTime": "2026-12-05T10:30:00.000Z",
    "description": "Replaced laptop battery and ran diagnostics",
    "result": "Battery health restored to 100%",
    "performedBy": { "id": 3, "name": "Michael Brown", "role": "IT_STAFF" },
    "followUpRequired": false,
    "followUpNote": null,
    "attachmentNotes": "battery-diag.png",
    "createdAt": "2026-12-05T10:31:00.000Z",
    "updatedAt": "2026-12-05T10:31:00.000Z"
  }
]
```
- **Errors:** `400` (invalid `:id`), `401` (unauthenticated), `403` (non-owner Requester), `404` (Ticket not found for Staff/Admin; non-owner Requester always gets `403` without leaking existence).

### 1.2. `POST /api/tickets/:id/actions-taken`
- **Roles:** `IT_STAFF`, `ADMINISTRATOR` (`403` for `REQUESTER`).
- **Request Body:**
```json
{
  "actionDateTime": "2026-12-05T10:30:00.000Z",
  "description": "string (1..2000 trimmed, required)",
  "result": "string (1..2000 trimmed, required)",
  "followUpRequired": true,
  "followUpNote": "string (1..1000 trimmed, required if followUpRequired=true)",
  "attachmentNotes": "string (0..500 trimmed, optional)"
}
```
- **Behavior:** `performedById` is set server-side from `req.user.id` (any client `performedById` is ignored). `actionDateTime` defaults to `new Date()` if omitted.
- **Response (`201 Created`):** Created `ActionTaken` object (same shape as 1.1).
- **Errors:** `400` (validation failure, e.g. missing `followUpNote` when `followUpRequired: true`, empty `description`/`result`, invalid date), `401`, `403`, `404`.

### 1.3. `PATCH /api/tickets/:id/actions-taken/:actionId`
- **Roles:** `IT_STAFF`, `ADMINISTRATOR` (`403` for `REQUESTER`).
- **Request Body:** Partial or full update of `actionDateTime`, `description`, `result`, `followUpRequired`, `followUpNote`, `attachmentNotes`.
- **Validation:** Merging existing + patched `followUpRequired`/`followUpNote` must satisfy BR-06 (`followUpRequired === true` requires non-empty `followUpNote`).
- **Response (`200 OK`):** Updated `ActionTaken` object.
- **Errors:** `400`, `401`, `403`, `404` (Ticket or ActionTaken not found on that Ticket).

---

## 2. Ticket Workflow & Optimistic Concurrency

Existing Lab 3 endpoints (`PATCH /api/staff/tickets/:id/claim`, `/assign`, `/priority`, `/status`) and `GET /api/staff/tickets/:id` / `GET /api/tickets/:id` now include `version: number` in Ticket responses.

- **Concurrency Rule (BR-11, BR-12):**
  - When `version` (positive integer) is supplied in the request body of `claim`, `assign`, `priority`, or `status`, the backend executes an atomic conditional update (`where: { id, version }`).
  - If `version` does not match the current row in PostgreSQL, the server returns **`409 Conflict`**:
    ```json
    {
      "error": "This ticket was updated by another user. Please refresh and try again.",
      "code": "STALE_TICKET_UPDATE",
      "currentTicket": { "id": 42, "version": 4, "currentStatus": "IN_PROGRESS", "ticketOwnerId": 3, "itPriority": "HIGH" }
    }
    ```
  - On success, `version` increments by `1` and the updated Ticket (with new `version`) is returned.

---

## 3. Dashboard Endpoints

All dashboard calculations are performed by PostgreSQL queries on the backend (`UTC` date boundaries for any date-based filtering).

### 3.1. `GET /api/dashboard/requester`
- **Roles:** `REQUESTER` (`403` for `IT_STAFF`, `ADMINISTRATOR` — they use `/api/dashboard/staff`).
- **Scoping:** Strictly filtered to `Ticket.requesterId === req.user.id`.
- **Response (`200 OK`):**
```json
{
  "metrics": {
    "openCount": 3,
    "inProgressCount": 2,
    "waitingForRequesterCount": 1,
    "resolvedCount": 5,
    "closedCount": 12
  },
  "recentTickets": [
    {
      "id": 42,
      "ticketNumber": "TKT-2026-00042",
      "summary": "Laptop battery drains quickly",
      "currentStatus": "IN_PROGRESS",
      "itPriority": "MEDIUM",
      "updatedAt": "2026-12-05T09:14:00.000Z"
    }
  ],
  "attentionTickets": [
    {
      "id": 45,
      "ticketNumber": "TKT-2026-00045",
      "summary": "VPN token reset",
      "currentStatus": "WAITING_FOR_REQUESTER",
      "updatedAt": "2026-12-05T08:00:00.000Z"
    }
  ]
}
```
- **Metric Definitions:**
  - `openCount`: count of owned Tickets with `currentStatus IN (NEW, OPEN, REOPENED)`
  - `inProgressCount`: `currentStatus = IN_PROGRESS`
  - `waitingForRequesterCount`: `currentStatus = WAITING_FOR_REQUESTER`
  - `resolvedCount`: `currentStatus = RESOLVED`
  - `closedCount`: `currentStatus = CLOSED`
  - `recentTickets`: top 5 owned Tickets ordered by `updatedAt DESC`
  - `attentionTickets`: top 5 owned Tickets where `currentStatus = WAITING_FOR_REQUESTER`, ordered by `updatedAt DESC`
- **Empty Behavior:** Returns `0` for all counts and `[]` for arrays.

### 3.2. `GET /api/dashboard/staff`
- **Roles:** `IT_STAFF`, `ADMINISTRATOR` (`403` for `REQUESTER`).
- **Response (`200 OK`):**
```json
{
  "metrics": {
    "newCount": 4,
    "openCount": 6,
    "inProgressCount": 5,
    "waitingForRequesterCount": 2,
    "myAssignedCount": 3,
    "unassignedCount": 4,
    "highPriorityOpenCount": 2
  },
  "recentTickets": [
    {
      "id": 42,
      "ticketNumber": "TKT-2026-00042",
      "summary": "Laptop battery drains quickly",
      "currentStatus": "IN_PROGRESS",
      "itPriority": "HIGH",
      "ticketOwner": { "id": 3, "name": "Michael Brown" },
      "updatedAt": "2026-12-05T09:14:00.000Z"
    }
  ],
  "myRecentActions": [
    {
      "id": 1,
      "ticketId": 42,
      "ticketNumber": "TKT-2026-00042",
      "description": "Replaced battery",
      "actionDateTime": "2026-12-05T10:30:00.000Z",
      "followUpRequired": false
    }
  ],
  "userCounts": {
    "total": 12,
    "active": 10,
    "inactive": 2
  }
}
```
- **Notes:**
  - `userCounts` is populated for `ADMINISTRATOR` and `null` for `IT_STAFF`.
  - `myAssignedCount`: Tickets where `ticketOwnerId = req.user.id` and `currentStatus NOT IN (RESOLVED, CLOSED, CANCELLED)`.
  - `unassignedCount`: Tickets where `ticketOwnerId IS NULL` and `currentStatus NOT IN (RESOLVED, CLOSED, CANCELLED)`.
  - `highPriorityOpenCount`: Tickets where `COALESCE(itPriority, requestedPriority) = HIGH` and `currentStatus NOT IN (RESOLVED, CLOSED, CANCELLED)`.
  - `myRecentActions`: top 5 `ActionTaken` rows where `performedById = req.user.id`, ordered by `actionDateTime DESC, id DESC`.
