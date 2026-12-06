import { test, expect, devices, Page } from "@playwright/test";
import { accounts } from "../support/accounts.js";
import { createTicketViaApi } from "../support/api.js";
import { loginAs, newSession } from "../support/auth.js";
import { shotLab4 } from "../support/screenshots.js";

const VIEWPORTS = {
    desktop: { width: 1280, height: 900 },
    tablet: { width: 820, height: 1180 },
    mobile: devices["iPhone 13"].viewport,
};

async function expectNoHorizontalOverflow(page: Page) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "the page must not scroll horizontally").toBeLessThanOrEqual(0);
}

test.describe("Role Dashboards & Drill-Down (E2E-03)", () => {
    test("IT Staff, Admin, and Requester Dashboards render metrics and drill-down", async ({ browser }) => {
        const requester = await newSession(browser, accounts.requester.email);
        const ticket = await createTicketViaApi(requester, `E2E Dashboard ${Date.now()}`);

        const staff = await newSession(browser, accounts.staff.email);
        await staff.getByRole("link", { name: "Dashboard" }).click();
        await expect(staff.getByRole("heading", { name: new RegExp(`Welcome back, ${accounts.staff.name}`) })).toBeVisible();
        await expect(staff.getByText(ticket.ticketNumber).first()).toBeVisible();
        await staff.getByRole("link", { name: "My Queue" }).click();
        await expect(staff.getByRole("heading", { name: "Ticket Queue" })).toBeVisible();

        const admin = await newSession(browser, accounts.admin.email);
        await admin.getByRole("link", { name: "Dashboard" }).click();
        await expect(admin.getByText(/Total Users:/i)).toBeVisible();
        await shotLab4(admin, "staff-dashboard/admin-desktop");

        await requester.getByRole("link", { name: "Dashboard" }).click();
        await expect(requester.getByRole("heading", { name: new RegExp(`Welcome, ${accounts.requester.name}`) })).toBeVisible();
        await expect(requester.getByText(ticket.ticketNumber).first()).toBeVisible();
    });

    for (const [name, viewport] of Object.entries(VIEWPORTS)) {
        test.describe(`Dashboard responsive, ${name}`, () => {
            test.use({ viewport });

            test("IT Staff Dashboard", async ({ page }) => {
                await loginAs(page, accounts.staff.email);
                await page.goto("/dashboard");
                await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
                await shotLab4(page, `staff-dashboard/${name}`);
                await expectNoHorizontalOverflow(page);
            });

            test("Requester Dashboard", async ({ page }) => {
                await loginAs(page, accounts.requester.email);
                await page.goto("/dashboard");
                await expect(page.getByRole("heading", { name: /Welcome,/i })).toBeVisible();
                await shotLab4(page, `requester-dashboard/${name}`);
                await expectNoHorizontalOverflow(page);
            });
        });
    }
});
