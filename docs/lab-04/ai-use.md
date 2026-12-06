# Lab 4 — AI Use and Reflection

**LLM / Agents Used:** Antigravity AI Specification Agent & Coding Agent (Gemini 4 Hydrogen)

## Selected Key Prompts (6)

| # | Theme | Prompt (Summarised) | What I Did With the Result |
|---|---|---|---|
| 1 | Lab 4 Scoping & GitHub Kanban Issues | *"Here is the Lab 4 instructions PDF. Please start by listing all lab expectations and transforming them into a list of GitHub issues integrated directly into the repo and the '@Matos07's Lab4 Kanban' board."* | Extracted all Lab 4 requirements and exclusions into 7 structured GitHub Issues (#43–#49) linked directly to `@Matos07's Lab4 Kanban`. |
| 2 | Sprint 4 Engineering Contract (Spec DD) | *"Let's start the first issue if everything is ready."* | Produced `specification.md`, `api-spec.md`, `ui-spec.md`, and `tests.md` in `docs/lab-04/` before any implementation code, locking down `ActionTaken`, `Ticket.version` (`409` concurrency), and Dashboard queries. |
| 3 | Git & Dev Workflow Alignment | *"Before moving on to issue 2, can we clearly specify the Git and dev workflow rules required by the lab?"* | Confirmed the strict `feature/lab4-*` → peer-reviewed PR → `lab4-staging` → `main` flow and Spec DD → TDD discipline. |
| 4 | Database Increment & Report Readiness | *"Let's go [with issue 2]. Remember to make sure generating the final report at the end of the lab will be straightforward."* | Evolved `schema.prisma` (`ActionTaken` + `Ticket.version`), ran non-destructive Prisma migration, and created idempotent seed data covering all 8 statuses and 0/1/N Actions Taken. |
| 5 | Explicit TDD RED → GREEN Discipline | *"Can you make one RED commit and one GREEN commit for TDD from now on?"* | Enforced separate RED (failing tests) and GREEN (minimal implementation + regression pass) commits on Issues #45, #46, #47, and #48. |
| 6 | Full E2E, Hardening & Final Release | *"Everything is good, let's move on to issue 7!"* | Added Playwright E2E suites (`actions-taken-flow`, `ticket-resolution`, `dashboards`), captured responsive screenshots, verified 38/38 E2E + full Labs 1–4 regression, and compiled the final PDF report. |

## My Reflection

Using explicit **RED** and **GREEN** commits alongside upfront **Spec DD** made Lab 4 noticeably cleaner and easier to review than earlier labs: every PR (`#50`–`#55`) had clear test-first intent and passed peer review smoothly. The coding agent also caught subtle regression interactions early — for example, when `ActionsTakenSection` and `StaffTicketQueue` initially called `useAuth()` unconditionally and broke isolated Lab 2/Lab 3 unit tests that render without `<AuthProvider>`, or when passing `undefined` as a 3rd `version` argument broke Lab 3's `toHaveBeenCalledWith(42, "HIGH")` spy assertions. Requiring full regression runs after every GREEN implementation ensured zero regressions across Labs 1–4.
