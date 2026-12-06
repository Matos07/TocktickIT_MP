# Lab 4 Zen Green UI Specification

Extends `docs/lab-02/ui-spec.md` and `docs/lab-03/ui-spec.md`. All Zen Green color tokens (`#006B3C` primary header/buttons, pale-green `#f0fdf4` cards/accents, amber warning family, muted gray), typography, badge styles, and responsive breakpoints (`desktop >= 1024px`, `tablet 768px`, `mobile 375px`) remain in force.

---

## 1. Navigation & Application Shell

- **All Roles** gain a `Dashboard` link (`/dashboard`) with clear active-page indication (`aria-current="page"` and active styling) alongside existing role links:
  - **Requester:** `Dashboard` (`/dashboard`), `My Tickets` (`/`), `Create Ticket` (`/create-ticket`)
  - **IT Staff:** `Dashboard` (`/dashboard`), `Ticket Queue` (`/queue`)
  - **Administrator:** `Dashboard` (`/dashboard`), `Ticket Queue` (`/queue`), `Users` (`/admin/users`)
- Visiting `/dashboard` as an unauthenticated user redirects to `/login`; visiting a role-restricted route directly renders a clear `403 Forbidden` state.

---

## 2. IT Staff Dashboard (`/dashboard` for `IT_STAFF` / `ADMINISTRATOR`)

Matches the Lab 4 handout mockup (§8.1):
- **Header:** Greeting (`Welcome back, {name}!`), subtitle, and `Refresh` button.
- **Metric Cards Row:** Concise cards with label, large numeric count, and drill-down link to `/queue` with matching filter query params:
  - `New` → `/queue?status=NEW`
  - `Open` → `/queue?status=OPEN`
  - `In Progress` → `/queue?status=IN_PROGRESS`
  - `Waiting for Requester` → `/queue?status=WAITING_FOR_REQUESTER`
  - `My Assigned` → `/queue?owner=me`
  - `Unassigned` → `/queue?owner=unassigned`
- **Admin User Summary Strip (Administrator only):** Concise inline counts (`Total Users`, `Active`, `Inactive`) with link to `/admin/users`.
- **Two-Column Body (stacks on mobile):**
  - Left: **Recent Tickets** (Ticket Number, Summary, Status badge, Updated timestamp, click → `/staff/tickets/:id`, plus `View all` → `/queue`) and **My Recent Actions Taken** (links to `/staff/tickets/:id`).
  - Right: **Quick Actions** card (`My Queue` → `/queue?owner=me`, `Unassigned Queue` → `/queue?owner=unassigned`, `All Tickets` → `/queue`).
- **States:** Loading spinner/skeleton, empty (`0` counts + helpful empty text), forbidden, and safe API-failure banner with retry.

---

## 3. Requester Dashboard (`/dashboard` for `REQUESTER`)

Matches the Lab 4 handout mockup (§8.2):
- **Header:** Greeting (`Welcome, {name}!`) and `Refresh` button.
- **Metric Cards Row:**
  - `My Open Tickets` (`openCount`) → `/?status=OPEN`
  - `In Progress` (`inProgressCount`) → `/?status=IN_PROGRESS`
  - `Waiting for Me` (`waitingForRequesterCount`) → `/?status=WAITING_FOR_REQUESTER`
  - `Resolved` (`resolvedCount`) → `/?status=RESOLVED`
  - `Closed` (`closedCount`) → `/?status=CLOSED`
- **Two-Column Body (stacks on mobile):**
  - Left: **My Recent Tickets** (and **Needs Your Attention** when `attentionTickets.length > 0`, clicking opens `/tickets/:id`) + `View all` → `/`.
  - Right: **Quick Actions** (`Create Ticket` → `/create-ticket`, `View My Tickets` → `/`).
- **States:** Loading, empty (`0` counts + "No tickets yet" call-to-action), forbidden, safe API-failure banner.

---

## 4. Actions Taken on Ticket Detail

### 4.1. IT Staff Ticket Detail (`StaffTicketDetail.tsx`)
- Positioned as a dedicated **Actions Taken** card/section alongside Public Comments, Internal Notes, and Attachments.
- **List / Table:** Displays each Action Taken in `actionDateTime DESC` order with `Action Date/Time`, `Description`, `Result`, `Performed By`, `Follow-Up Required` badge + `Follow-up Note` (if any), `Attachment Notes`, and an `Edit` button.
- **Create Mode:** Expandable or inline form with:
  - `Action Date/Time` (datetime-local input, defaults to now)
  - `Action Description` (textarea, required)
  - `Result` (textarea, required)
  - `Performed By` (read-only display of current authenticated user)
  - `Follow-Up Required?` (checkbox) → reveals/requires `Follow-up Note` when checked
  - `Attachment Notes` (optional text input)
  - `Save Action` button (disabled/busy while submitting to prevent duplicate submissions; preserves entered values on validation or API error).
- **Edit Mode:** Pre-populates the selected Action Taken for editing (`Save Changes` / `Cancel`).

### 4.2. Requester Ticket Detail (`TicketDetail.tsx`)
- Displays **Actions Taken** in a clean **read-only** list (Date/Time, Description, Result, Performed By, Follow-up status/note, Attachment Notes).
- No Create or Edit controls are rendered for Requesters.

---

## 5. Ticket Workflow & Concurrency Feedback

- Status dropdown on `StaffTicketDetail` offers only permitted transitions from the current status (per `specification.md §5.1`).
- Every workflow mutation (`claim`, `assign`, `priority`, `status`) sends the Ticket's current `version`.
- If the backend returns `409 Conflict` (`STALE_TICKET_UPDATE`), the UI displays a clear warning banner ("This ticket was updated by another user. Refreshing latest data...") and refreshes the Ticket state so the user never silently overwrites another user's work.

---

## 6. Visual & Accessibility Checklist (for Lab 4 Report Part 9)

| Check | Requirement |
|---|---|
| Zen Green consistency | Dashboards & Actions Taken reuse `#006B3C`, pale-green accents, and Lab 2/3 card/badge tokens |
| Active navigation | Current page (`Dashboard`, `Ticket Queue`, `My Tickets`, `Users`) visually indicated |
| Editable vs. read-only | Requester sees read-only Actions Taken; `Performed By` is read-only/auto |
| Validation & error preservation | Inline field errors + safe banners; form inputs preserved after recoverable errors |
| Duplicate-submit prevention | Submit buttons disabled with busy text while in flight |
| Keyboard focus & semantic labels | All form inputs, checkboxes, buttons, and cards are keyboard-reachable with visible focus |
| Responsive (Desktop/Tablet/Mobile) | Zero clipping, zero overlapping controls, zero horizontal page overflow |
