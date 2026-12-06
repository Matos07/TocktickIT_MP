import { test, expect, devices, Page } from "@playwright/test";
import { accounts } from "../support/accounts.js";
import { createTicketViaApi } from "../support/api.js";
import { loginAs, newSession } from "../support/auth.js";
import { shotLab4 } from "../support/screenshots.js";

async function expectNoHorizontalOverflow(page: Page) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "the page must not scroll horizontally").toBeLessThanOrEqual(0);
}

test.describe("Actions Taken Flow (E2E-01)", () => {
    test("IT Staff creates and edits Actions Taken; Requester views read-only", async ({ browser }) => {
        const requester = await newSession(browser, accounts.requester.email);
        const ticket = await createTicketViaApi(requester, `E2E Actions Taken ${Date.now()}`);

        const staff = await newSession(browser, accounts.staff.email);
        await staff.goto(`/staff/tickets/${ticket.id}`);
        await expect(staff.getByRole("button", { name: "Add Action Taken" })).toBeVisible();

        // Create mode + validation for conditional Follow-up Note
        await staff.getByRole("button", { name: "Add Action Taken" }).click();
        await staff.getByLabel("Action Description").fill("Diagnosed power adapter voltage drop");
        await staff.getByLabel(/^Result/i).fill("Adapter needs replacement");
        await staff.getByLabel("Follow-Up Required?").check();
        await staff.getByRole("button", { name: "Save Action" }).click();
        await expect(staff.getByText(/Follow-up note is required/i)).toBeVisible();
        await expect(staff.getByLabel("Action Description")).toHaveValue("Diagnosed power adapter voltage drop");

        await staff.getByLabel("Follow-up Note").fill("Confirm replacement pickup tomorrow");
        await staff.getByLabel(/Attachment Notes/i).fill("voltage-test.png");
        await staff.getByRole("button", { name: "Save Action" }).click();

        await expect(staff.getByText("Diagnosed power adapter voltage drop")).toBeVisible();
        await expect(staff.getByText("Confirm replacement pickup tomorrow")).toBeVisible();
        await shotLab4(staff, "actions-taken/staff-create-desktop");

        // Second IT Staff member (BR-02) edits the Action Taken
        const staff2 = await newSession(browser, accounts.staff2.email);
        await staff2.goto(`/staff/tickets/${ticket.id}`);
        await expect(staff2.getByText("Diagnosed power adapter voltage drop")).toBeVisible();
        await staff2.getByRole("button", { name: /^Edit$/i }).click();
        await staff2.getByLabel(/^Result/i).fill("Replaced adapter and verified charging");
        await staff2.getByLabel("Follow-Up Required?").uncheck();
        await staff2.getByRole("button", { name: "Save Changes" }).click();
        await expect(staff2.getByText("Replaced adapter and verified charging")).toBeVisible();
        await shotLab4(staff2, "actions-taken/staff-edit-desktop");

        // Requester sees read-only Actions Taken without Add/Edit controls
        await requester.goto(`/tickets/${ticket.id}`);
        await expect(requester.getByText("Diagnosed power adapter voltage drop")).toBeVisible();
        await expect(requester.getByText("Replaced adapter and verified charging")).toBeVisible();
        await expect(requester.getByRole("button", { name: "Add Action Taken" })).toHaveCount(0);
        await expect(requester.getByRole("button", { name: /^Edit$/i })).toHaveCount(0);
        await shotLab4(requester, "actions-taken/requester-readonly");
    });

    test("Actions Taken responsive tablet & mobile", async ({ browser }) => {
        const requester = await newSession(browser, accounts.requester.email);
        const ticket = await createTicketViaApi(requester, `E2E Actions Responsive ${Date.now()}`);

        const staff = await newSession(browser, accounts.staff.email);
        await staff.request.post(`http://localhost:3000/api/tickets/${ticket.id}/actions-taken`, {
            data: {
                description: "Checked network interface",
                result: "Link speed 1Gbps verified",
                followUpRequired: false,
            },
        });

        for (const [name, viewport] of [
            ["tablet", { width: 820, height: 1180 }],
            ["mobile", devices["iPhone 13"].viewport],
        ] as const) {
            const ctx = await browser.newContext({ viewport });
            const page = await ctx.newPage();
            await loginAs(page, accounts.staff.email);
            await page.goto(`/staff/tickets/${ticket.id}`);
            await expect(page.getByText("Checked network interface")).toBeVisible();
            await shotLab4(page, `actions-taken/${name}`);
            await expectNoHorizontalOverflow(page);
            await ctx.close();
        }
    });
});
