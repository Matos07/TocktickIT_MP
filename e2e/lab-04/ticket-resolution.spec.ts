import { test, expect } from "@playwright/test";
import { accounts } from "../support/accounts.js";
import { createTicketViaApi } from "../support/api.js";
import { newSession } from "../support/auth.js";

test.describe("Ticket Resolution & Concurrency (E2E-02)", () => {
    test("full Ticket lifecycle and optimistic-concurrency 409 conflict handling", async ({ browser }) => {
        const requester = await newSession(browser, accounts.requester.email);
        const ticket = await createTicketViaApi(requester, `E2E Lifecycle ${Date.now()}`);

        const staffA = await newSession(browser, accounts.staff.email);
        const staffB = await newSession(browser, accounts.staff2.email);

        // Both staff open the same Ticket concurrently (both see version 1)
        await staffA.goto(`/staff/tickets/${ticket.id}`);
        await staffB.goto(`/staff/tickets/${ticket.id}`);
        await expect(staffA.getByText(ticket.ticketNumber)).toBeVisible();
        await expect(staffB.getByText(ticket.ticketNumber)).toBeVisible();

        // staffA claims the ticket (version 1 -> 2, status NEW -> OPEN)
        await staffA.getByRole("button", { name: "Claim this ticket" }).click();
        await expect(staffA.getByLabel("Current Status")).toHaveValue("OPEN");

        // staffB holds stale version 1 and attempts to update IT Priority -> 409 conflict banner + resync
        await staffB.getByLabel("IT Priority").selectOption("HIGH");
        await expect(staffB.getByText(/updated by another user/i)).toBeVisible();
        await expect(staffB.getByLabel("Current Status")).toHaveValue("OPEN");

        // staffA transitions OPEN -> IN_PROGRESS -> RESOLVED -> CLOSED -> REOPENED
        await staffA.getByLabel("Current Status").selectOption("IN_PROGRESS");
        await expect(staffA.getByLabel("Current Status")).toHaveValue("IN_PROGRESS");

        await staffA.getByLabel("Current Status").selectOption("RESOLVED");
        await expect(staffA.getByLabel("Current Status")).toHaveValue("RESOLVED");

        await staffA.getByLabel("Current Status").selectOption("CLOSED");
        await staffA.getByRole("button", { name: "Confirm" }).click();
        await expect(staffA.getByLabel("Current Status")).toHaveValue("CLOSED");

        await staffA.getByLabel("Current Status").selectOption("REOPENED");
        await expect(staffA.getByLabel("Current Status")).toHaveValue("REOPENED");
    });
});
