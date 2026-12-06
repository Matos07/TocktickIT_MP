# Lab 4 Test Plan and Results

## 1. Test Strategy

Follows the same TDD and regression discipline as Labs 2 and 3: planned tests are defined upfront and mapped to Acceptance Criteria (`AC-01`–`AC-13`), covering unit, API/integration, authorization, concurrency/workflow, UI component, UI style, responsive, accessibility, migration/regression across Labs 1–3, and end-to-end (E2E) verification.

## 2. Planned Tests

| Test ID | Type | Requirement / AC | What It Tests | Expected Result | Automated Test File | Final |
|---|---|---|---|---|---|---|
| UNIT-01 | Unit | BR-05, BR-06 | Action Taken payload validator | Rejects empty description/result or `followUpRequired=true` without `followUpNote` | `server/tests/lab-04/actions-taken.api.test.ts` | Pass |
| UNIT-02 | Unit | BR-11, BR-12 | Ticket optimistic concurrency helper | Rejects mismatched `version`, increments on match | `server/tests/lab-04/ticket-workflow.api.test.ts` | Pass |
| API-01 | API | AC-01, BR-03 | `POST /api/tickets/:id/actions-taken` as IT Staff | `201`, `performedById` set from session, client `performedById` ignored | `server/tests/lab-04/actions-taken.api.test.ts` | Pass |
| API-02 | API | AC-03, BR-06 | `POST /api/tickets/:id/actions-taken` with `followUpRequired: true` & empty note | `400`, no record created | `server/tests/lab-04/actions-taken.api.test.ts` | Pass |
| API-03 | API | AC-04, BR-02 | Different IT Staff updates Action Taken on another owner's Ticket | `200`, updated fields saved, stable ordering preserved | `server/tests/lab-04/actions-taken.api.test.ts` | Pass |
| AUTH-01 | Security/Authorization | AC-05, BR-09 | Requester calls `POST`/`PATCH` on Actions Taken or reads another's Ticket actions | `403`, no data leaked | `server/tests/lab-04/actions-taken.api.test.ts` | Pass |
| API-04 | API / Concurrency | AC-06, BR-11 | Concurrent workflow update with stale `version` | `409 Conflict` with `STALE_TICKET_UPDATE`, DB unchanged | `server/tests/lab-04/ticket-workflow.api.test.ts` | Pass |
| API-05 | API / Workflow | FR-05, BR-10 | Disallowed status transition & Requester resolution advisory rule | Disallowed transition `400`; `resolved-by-requester` leaves status unchanged | `server/tests/lab-04/ticket-workflow.api.test.ts` | Pass |
| API-06 | API | AC-02, AC-09, BR-14 | `GET /api/dashboard/requester` | Only owned Ticket counts/lists returned; `0`/`[]` when empty; `403` for non-Requester | `server/tests/lab-04/requester-dashboard.api.test.ts` | Pass |
| API-07 | API | AC-07, AC-08, BR-13 | `GET /api/dashboard/staff` | Accurate DB counts, recent Tickets, `myRecentActions`; `userCounts` for Admin only; `403` for Requester | `server/tests/lab-04/staff-dashboard.api.test.ts` | Pass |
| UI-01 | UI | AC-01, AC-03, AC-11 | `ActionsTaken` create/edit form validation, busy lock & input preservation | Blocks empty/missing follow-up note; disables button while submitting; preserves inputs on error | `client/tests/lab-04/ActionsTaken.test.tsx` | Pass |
| UI-02 | UI | AC-05 | `ActionsTaken` read-only mode for Requester | Renders list without Create/Edit controls | `client/tests/lab-04/ActionsTaken.test.tsx` | Pass |
| UI-03 | UI | AC-06, FR-05 | `TicketWorkflow` permitted transitions & `409` conflict banner | Only permitted options offered; `409` shows conflict alert and refreshes | `client/tests/lab-04/TicketWorkflow.test.tsx` | Pass |
| UI-04 | UI | AC-07, AC-08, AC-09, AC-10 | `StaffDashboard` metrics, empty state, drill-down links & Admin user counts | Renders counts, links to `/queue?...`, handles empty/forbidden/error | `client/tests/lab-04/StaffDashboard.test.tsx` | Pass |
| UI-05 | UI | AC-02, AC-09, AC-10 | `RequesterDashboard` metrics, empty state & drill-down links | Renders owned counts, Quick Actions, handles empty/forbidden/error | `client/tests/lab-04/RequesterDashboard.test.tsx` | Pass |
| REGR-01 | Regression | AC-12 | All Labs 1–3 server API/authorization/regression tests | All pass on `main` | `server/tests/lab-01`, `lab-02/*`, `lab-03/*` | Pass |
| REGR-02 | Regression | AC-12 | All Labs 2–3 client component/style tests | All pass on `main` | `client/tests/lab-02/*`, `lab-03/*` | Pass |
| E2E-01 | E2E | AC-01, AC-04, AC-05 | Staff creates & edits Actions Taken; Requester views read-only | Full parent-child flow persisted and visible | `e2e/lab-04/actions-taken-flow.spec.ts` | Pass |
| E2E-02 | E2E | AC-06, AC-12 | Ticket resolution lifecycle & stale-update conflict handling | Permitted transitions & `409` conflict verified end-to-end | `e2e/lab-04/ticket-resolution.spec.ts` | Pass |
| E2E-03 | E2E + Responsive | AC-07, AC-10, AC-13 | Requester & Staff Dashboards + drill-down + 3 viewports screenshots | Counts match DB, drill-down works, zero overflow/clipping | `e2e/lab-04/dashboards.spec.ts` | Pass |

## 3. Acceptance-Criterion Traceability

| AC | Covered By |
|---|---|
| AC-01 | API-01, UI-01, E2E-01 |
| AC-02 | API-06, UI-05, E2E-03 |
| AC-03 | UNIT-01, API-02, UI-01 |
| AC-04 | API-03, E2E-01 |
| AC-05 | AUTH-01, UI-02, E2E-01 |
| AC-06 | UNIT-02, API-04, UI-03, E2E-02 |
| AC-07 | API-07, UI-04, E2E-03 |
| AC-08 | API-07, UI-04 |
| AC-09 | API-06, API-07, UI-04, UI-05 |
| AC-10 | UI-04, UI-05, E2E-03 |
| AC-11 | UI-01 |
| AC-12 | REGR-01, REGR-02, E2E-02 |
| AC-13 | E2E-03 |

## 4. Test Commands

```bash
# Backend (Vitest + Supertest) — Labs 1–4
cd server && npm run test -- tests/lab-01 tests/lab-02/create-ticket.api.test.ts tests/lab-02/my-tickets.api.test.ts tests/lab-02/attachments.api.test.ts tests/lab-03 tests/lab-04

# Frontend (Vitest + RTL) — Labs 2–4
cd client && npm run test

# E2E + Responsive (Playwright, from repo root)
npx playwright test e2e/lab-03 e2e/lab-04
```

## 5. Final Results

All Lab 4 test suites and Labs 1–3 regression suites pass on `main`:
- **Server (Vitest + Supertest):** `cd server && npm run test -- tests/lab-01 tests/lab-02/create-ticket.api.test.ts tests/lab-02/my-tickets.api.test.ts tests/lab-02/attachments.api.test.ts tests/lab-03 tests/lab-04` — **15 test files passed (176/176 tests)**.
- **Client (Vitest + RTL):** `cd client && npm run test` — **16 test files passed (130/130 tests)**.
- **E2E & Responsive (Playwright):** `npx playwright test e2e/lab-03 e2e/lab-04` — **38 passed (38/38 tests)**.
