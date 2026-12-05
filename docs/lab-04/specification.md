# Lab 4 Sprint Engineering Specification

## 1. Sprint Goal

Complete the core TokTickIT service-desk workflow by introducing **Actions Taken** under each Ticket, finalizing Ticket status-transition and optimistic-concurrency rules, delivering concise **role-appropriate Dashboards** for Requesters, IT Staff, and Administrators, and hardening the full application across Labs 1–4 under the Zen Green design language.

## 2. Stakeholder Request Interpretation

IT Staff can already triage Tickets, update statuses, and communicate with Requesters, but they need a structured way to plan and record the actual technical work performed on each Ticket via **Actions Taken** (date/time, description, result, automatic performer, follow-up flag/note, and attachment notes). While a Ticket has one primary Owner, any active IT Staff member (or Administrator) can record Actions Taken. Requesters can view Actions Taken on their own Tickets and continue to flag when a problem appears resolved, while IT Staff remain the authority for formal status changes. Both Requesters and IT Staff also need concise Dashboards that summarize operational counts and surface recent or attention-required Tickets with direct drill-down links to detailed screens, backed by final regression and UI hardening.

## 3. Scope

### Included
- **Actions Taken** (parent-child under `Ticket`): create, list, and update Actions Taken with `actionDateTime`, `description`, `result`, `performedById` (auto from session), `followUpRequired`, `followUpNote` (required when `followUpRequired` is true), and `attachmentNotes`.
- **Ticket Workflow & Concurrency**: final permitted status-transition matrix, server-side resolution rules, and optimistic-concurrency (`version`) conflict detection on Ticket workflow updates.
- **Role Dashboards**:
  - **Requester Dashboard**: owned Ticket counts (Open, In Progress, Resolved, Closed, Waiting for Requester), recent/attention-required Tickets, Quick Actions, drill-down links.
  - **IT Staff Dashboard**: operational counts (New, Open, In Progress, Waiting for Requester, My Assigned, Unassigned), Tickets by IT Priority, recent/urgent Tickets, current-user Actions Taken, Quick Actions, drill-down links.
  - **Administrator Dashboard**: reuses IT Staff operational dashboard plus concise user-account summary counts (total, active, inactive).
- **Database Increment & Seed**: `ActionTaken` table, `Ticket.version` optimistic-concurrency column, migration preserving all Labs 1–3 data, legacy Ticket compatibility, and idempotent seed data covering zero and non-zero dashboard states.
- **Final Hardening & Regression**: duplicate-submit prevention, form-input preservation on recoverable errors, removal of console errors/broken links/placeholders, accessibility & responsive polish, and full regression across Labs 1–4.

### Excluded
- Automatic SLA clocks, escalation engines, on-call scheduling, or breach notifications.
- Email, SMS, LINE, push, or other external notification services.
- Inventory consumption, spare-parts management, purchasing, or cost accounting.
- Time-sheet billing, payroll, or detailed labor-cost calculation.
- Multi-level approval workflows or electronic signatures.
- Advanced BI tools, custom report builders, or export warehouses.
- Multi-tenant organizations and production-scale cloud infrastructure changes.

## 4. Functional Requirements

- **FR-01** IT Staff and Administrators can create an Action Taken on any Ticket.
- **FR-02** IT Staff and Administrators can update an existing Action Taken on any Ticket.
- **FR-03** When creating or updating an Action Taken, `performedById` is set automatically from the authenticated session (not trusted from the client).
- **FR-04** Requesters can view all Actions Taken on Tickets they own, in read-only mode, and cannot create or modify Actions Taken.
- **FR-05** Ticket status transitions and resolution rules are enforced server-side according to the final transition matrix (§5.1).
- **FR-06** Concurrent or stale updates to a Ticket's workflow fields (owner, IT priority, status) are detected via optimistic concurrency (`version`) and rejected with `409 Conflict`.
- **FR-07** An authenticated Requester can retrieve their own Dashboard summary (counts, recent Tickets, attention-required Tickets) strictly scoped to their `requesterId`.
- **FR-08** An authenticated IT Staff member or Administrator can retrieve the IT Staff Dashboard summary (operational status/priority counts, unassigned/assigned counts, recent/urgent Tickets, and current-user Actions Taken).
- **FR-09** Administrators also receive concise user-account counts (active/inactive/total) on the Dashboard.
- **FR-10** Dashboard metric cards and recent Ticket items provide direct drill-down links to filtered Ticket Queue, My Tickets, Create Ticket, or Ticket Detail views.
- **FR-11** All Labs 1–3 features (authentication, mandatory password change, RBAC, My Tickets, Attachments, Public Comments, Internal Notes, Staff Queue, Staff Ticket Detail, Admin User Management) continue to function without regression.
- **FR-12** The UI prevents duplicate submissions on in-flight requests, preserves form inputs on recoverable errors, and maintains accessible, responsive Zen Green presentation with zero console errors.

## 5. Business Rules

- **BR-01** Every Action Taken belongs to exactly one Ticket (`ticketId` required, immutable).
- **BR-02** A Ticket has at most one primary `ticketOwnerId`, but an Action Taken may be performed and recorded by any active IT Staff or Administrator, even if different from the Ticket Owner.
- **BR-03** `performedById` is always derived from the authenticated session user on the server; any client-supplied `performedById` is ignored.
- **BR-04** `actionDateTime` defaults to the server's current timestamp if omitted, or accepts a valid ISO-8601 timestamp provided by IT Staff/Administrator.
- **BR-05** `description` (1–2000 chars trimmed) and `result` (1–2000 chars trimmed) are required; whitespace-only values are rejected with `400`.
- **BR-06** When `followUpRequired` is `true`, `followUpNote` is required (1–1000 chars trimmed); when `followUpRequired` is `false`, `followUpNote` is cleared or optional.
- **BR-07** `attachmentNotes` is optional (0–500 chars trimmed) and stores plain-text references to related attachment filenames.
- **BR-08** Actions Taken are ordered stably by `actionDateTime DESC, id DESC` (newest first) across both API and UI.
- **BR-09** Requesters may view Actions Taken only on their own Tickets (`Ticket.requesterId === session.userId`); attempting to access another user's Ticket returns `403` without leaking Ticket existence, and attempting to create/edit an Action Taken returns `403`.
- **BR-10** A Requester's "problem appears resolved" action (`requesterConfirmedResolved = true`) remains advisory only and never transitions `currentStatus` to `RESOLVED` or `CLOSED`.
- **BR-11** Ticket workflow mutations (`claim`, `assign`, `priority`, `status`) accept the client's known `version` integer; if `version !== ticket.version` in the database, the server rejects the update with `409 Conflict` and returns the current Ticket state so the user does not silently overwrite another user's change.
- **BR-12** Every successful Ticket workflow mutation increments `Ticket.version` by 1 atomically in the database.
- **BR-13** Dashboard metrics are computed server-side from authoritative PostgreSQL queries (never approximated from paginated client lists) and return `0` / `[]` cleanly when no matching records exist.
- **BR-14** Requester Dashboard queries strictly filter by `requesterId = session.userId`; IT Staff Dashboard queries include all Tickets and scope `myAssignedCount` and `myRecentActions` to `session.userId`.

### 5.1. Final Ticket Status Transition Matrix

| From | Permitted To | Authorized Roles |
|---|---|---|
| `NEW` | `OPEN`, `IN_PROGRESS`, `CANCELLED` | `IT_STAFF`, `ADMINISTRATOR` (also `NEW -> OPEN` automatically on claim) |
| `OPEN` | `IN_PROGRESS`, `WAITING_FOR_REQUESTER`, `CANCELLED` | `IT_STAFF`, `ADMINISTRATOR` |
| `IN_PROGRESS` | `WAITING_FOR_REQUESTER`, `RESOLVED`, `CANCELLED` | `IT_STAFF`, `ADMINISTRATOR` |
| `WAITING_FOR_REQUESTER` | `IN_PROGRESS`, `RESOLVED`, `CANCELLED` | `IT_STAFF`, `ADMINISTRATOR` |
| `RESOLVED` | `CLOSED`, `REOPENED` | `IT_STAFF`, `ADMINISTRATOR` |
| `CLOSED` | `REOPENED` | `IT_STAFF`, `ADMINISTRATOR` |
| `REOPENED` | `IN_PROGRESS`, `WAITING_FOR_REQUESTER`, `CANCELLED` | `IT_STAFF`, `ADMINISTRATOR` |
| `CANCELLED` | *(terminal — no transitions)* | — |

### 5.2. Authorization Matrix (Lab 4 Additions)

| Operation | Requester (Owner) | Requester (Non-Owner) | IT Staff | Administrator | Unauthenticated |
|---|---|---|---|---|---|
| `GET /api/tickets/:id/actions-taken` | `200` | `403` | `200` | `200` | `401` |
| `POST /api/tickets/:id/actions-taken` | `403` | `403` | `201` | `201` | `401` |
| `PATCH /api/tickets/:id/actions-taken/:actionId` | `403` | `403` | `200` | `200` | `401` |
| `GET /api/dashboard/requester` | `200` (own data) | — | `403` | `403` | `401` |
| `GET /api/dashboard/staff` | `403` | `403` | `200` | `200` | `401` |

## 6. UI Specification Summary

See [ui-spec.md](./ui-spec.md) for full details. Summary:
- **Navigation**: Adds a `Dashboard` link (`/dashboard`) with active-page highlight for all roles while preserving `My Tickets`, `Create Ticket`, `Ticket Queue`, and `Users`.
- **IT Staff Dashboard & Requester Dashboard**: Concise metric cards with drill-down links, "My Recent Tickets" list, and "Quick Actions" card matching the Lab 4 handout mockups under Zen Green tokens.
- **Actions Taken on Ticket Detail**: Integrated into `StaffTicketDetail` (list, create form, inline/panel edit, auto performer, conditional follow-up note) and read-only into Requester `TicketDetail`.
- **Hardening**: Disabled/busy submit buttons to prevent double-clicks, preserved form fields on validation/conflict/API error, and zero horizontal overflow across desktop, tablet, and mobile.

## 7. Data Changes

### 7.1. Prisma Schema Additions
- **`Ticket.version`**: `Int @default(1)` added to `Ticket` for optimistic concurrency control.
- **`ActionTaken` model**:
```prisma
model ActionTaken {
  id               Int      @id @default(autoincrement())
  ticketId         Int
  ticket           Ticket   @relation(fields: [ticketId], references: [id])
  performedById    Int
  performedBy      User     @relation("PerformedActions", fields: [performedById], references: [id])
  actionDateTime   DateTime @default(now())
  description      String
  result           String
  followUpRequired Boolean  @default(false)
  followUpNote     String?
  attachmentNotes  String?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([ticketId])
  @@index([performedById])
}
```
- `User` gains `performedActions ActionTaken[] @relation("PerformedActions")`.
- `Ticket` gains `actionsTaken ActionTaken[]` and `version Int @default(1)`.

### 7.2. Justified Database Design Decisions
1. **Separate `ActionTaken` table (1-to-many) rather than JSON array on `Ticket`**: Enables indexed queries by `ticketId` and `performedById` (needed for the IT Staff Dashboard's "My Recent Actions Taken" query), foreign-key integrity to `User`, and individual row updates (`PATCH`) without rewriting sibling actions.
2. **Integer `version` column on `Ticket` for optimistic concurrency**: Using an explicit monotonically increasing `version Int @default(1)` instead of comparing `updatedAt` timestamps avoids sub-millisecond clock/serialization mismatches in JSON round-trips and makes `409 Conflict` checks deterministic in atomic `updateMany({ where: { id, version } })` queries.

### 7.3. Migration, Backfill & Seed Strategy
- **Migration & Legacy Compatibility**: The Prisma migration adds `ActionTaken` and `Ticket.version` with `DEFAULT 1`, preserving all existing `User`, `Session`, `Category`, `RelatedSystem`, `Ticket`, `Attachment`, `PublicComment`, and `InternalNote` rows. Legacy Tickets with 0 Actions Taken simply return `actionsTaken: []` and contribute accurately to dashboard counts.
- **Rollback**: Dropping `ActionTaken` and `Ticket.version` cleanly reverts the schema without touching Labs 1–3 tables.
- **Seed (`prisma/seed.ts`)**: Idempotent upserts ensuring realistic Tickets across all 8 statuses and 3 priorities (both assigned and unassigned), Tickets with 0, 1, and multiple Actions Taken (by different IT Staff), and accounts sufficient to demonstrate both non-zero and zero dashboard metrics.

## 8. API Contract

See [api-spec.md](./api-spec.md) for exact endpoints, request/response shapes, status codes, conflict responses, and dashboard query definitions.

## 9. Acceptance Criteria

- **AC-01** Given an authenticated IT Staff or Administrator and valid data, when an Action Taken is created on a Ticket, then it is saved under that Ticket with `performedById` set to the authenticated user and returned in stable `actionDateTime DESC` order.
- **AC-02** Given an authenticated Requester, when `GET /api/dashboard/requester` is called, then only metrics and recent Tickets owned by that Requester are returned (never another Requester's data).
- **AC-03** Given an Action Taken with `followUpRequired: true` and an empty `followUpNote`, when created or updated, then the backend rejects it with `400` and preserves user input in the UI.
- **AC-04** Given an IT Staff member updating an Action Taken on a Ticket owned by another IT Staff member, when valid data is submitted, then the update succeeds (`200`) and preserves the original/updated audit fields.
- **AC-05** Given a Requester viewing their own Ticket Detail, then they see Actions Taken in read-only mode without create/edit controls, and direct `POST`/`PATCH` calls to Actions Taken endpoints return `403`.
- **AC-06** Given two concurrent edits to the same Ticket's workflow (stale `version`), when the second request arrives, then the backend rejects it with `409 Conflict` without overwriting the first change, and the UI displays a clear conflict message.
- **AC-07** Given an IT Staff member or Administrator, when `GET /api/dashboard/staff` is called, then accurate counts (`newCount`, `openCount`, `inProgressCount`, `waitingForRequesterCount`, `myAssignedCount`, `unassignedCount`, priority breakdown), recent Tickets, and current-user Actions Taken are returned; Requesters receive `403`.
- **AC-08** Given an Administrator on `/dashboard`, then user-account summary counts (`totalUsers`, `activeUsers`, `inactiveUsers`) are also displayed alongside IT Staff metrics.
- **AC-09** Given a user with zero matching Tickets or Actions Taken, when a Dashboard loads, then zero counts (`0`) and clear empty states render without errors.
- **AC-10** Given Dashboard metric cards and recent Ticket items, when clicked, then the user navigates to the corresponding filtered Ticket Queue, My Tickets, Create Ticket, or Ticket Detail screen.
- **AC-11** Given a user double-clicking a submit button on Create/Edit Action Taken or Workflow controls, then duplicate requests are prevented while the request is in flight.
- **AC-12** Given all Labs 1–3 features (auth, password change, RBAC, My Tickets, Attachments, Public Comments, Internal Notes, Staff Queue, Staff Ticket Detail, Admin User Management), then all existing tests and E2E flows pass without regression.
- **AC-13** Given desktop (`1280x800`), tablet (`768x1024`), and mobile (`375x812`) viewports, when Staff Dashboard, Requester Dashboard, and Ticket Detail (with Actions Taken) are rendered, then no clipping, overlap, or horizontal overflow occurs.

## 10. Definition of Done

**Product Definition of Done**
- All FR-01–FR-12 and BR-01–BR-14 implemented and enforced server-side.
- Every AC-01–AC-13 maps to at least one passing automated test in `docs/lab-04/tests.md`.
- All Labs 1–4 server, client, and Playwright E2E tests pass on `main` without skipped or relaxed assertions.
- No console errors, broken links, placeholder text, or unfinished controls remain.
- `README.md` setup, seed, migration, and test instructions are up to date for Lab 4.

**Course Delivery Requirements**
- Feature branches merged via peer-reviewed PRs into `lab4-staging`, then released to `main`.
- `docs/lab-04/{specification,tests,ui-spec,api-spec,reviewer,ai-use}.md` complete and committed.
- Final PDF report (`Answer Part 1`–`Answer Part 9`) submitted.

## 11. Assumptions and Decisions

- **Dedicated `/dashboard` route alongside `/` home**: Requesters, IT Staff, and Administrators each have a `Dashboard` navigation link at `/dashboard` (and `/` can route to `/dashboard` or keep role home, with `Dashboard` clearly highlighted in the navbar) so existing Lab 2/Lab 3 navigation tests remain compatible while fulfilling Lab 4's Dashboard navigation requirement.
- **Optimistic concurrency via `Ticket.version` (`409 Conflict`)**: If a client omits `version` in legacy Lab 3 tests, backward compatibility is preserved for existing Lab 3 unit/API tests, while Lab 4 workflow calls and UI always send `version` and enforce `409 Conflict` on mismatch.
- **Actions Taken editability**: Any active IT Staff or Administrator can edit an existing Action Taken; `performedById` records the authenticated actor on creation (and `updatedAt` tracks edits).
