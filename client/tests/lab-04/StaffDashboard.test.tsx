import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StaffDashboard from "../../src/pages/StaffDashboard.js";
import * as dashboardApi from "../../src/api/dashboard.js";

let currentRole: "IT_STAFF" | "ADMINISTRATOR" = "IT_STAFF";
vi.mock("../../src/context/AuthContext.js", () => ({
    useAuth: () => ({ user: { id: 2, name: "Michael Brown", role: currentRole } }),
}));

describe("StaffDashboard (Issue #48)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        currentRole = "IT_STAFF";
    });

    it("UI-04: renders operational metrics, drill-down links, and recent actions for IT Staff", async () => {
        vi.spyOn(dashboardApi, "fetchStaffDashboard").mockResolvedValue({
            metrics: {
                newCount: 4,
                openCount: 6,
                inProgressCount: 5,
                waitingForRequesterCount: 2,
                myAssignedCount: 3,
                unassignedCount: 4,
                highPriorityOpenCount: 2,
            },
            recentTickets: [
                {
                    id: 42,
                    ticketNumber: "TKT-2026-000042",
                    summary: "Laptop battery drains",
                    currentStatus: "IN_PROGRESS",
                    itPriority: "HIGH",
                    ticketOwner: { id: 2, name: "Michael Brown" },
                    updatedAt: "2026-12-05T09:14:00.000Z",
                },
            ],
            myRecentActions: [
                {
                    id: 9,
                    ticketId: 42,
                    ticketNumber: "TKT-2026-000042",
                    description: "Replaced battery",
                    actionDateTime: "2026-12-05T10:30:00.000Z",
                    followUpRequired: false,
                },
            ],
            userCounts: null,
        });

        render(
            <MemoryRouter>
                <StaffDashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Welcome back, Michael Brown/i)).toBeInTheDocument();
        expect(screen.getAllByText("TKT-2026-000042").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("Replaced battery")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /My Queue/i })).toHaveAttribute("href", "/queue?owner=me");
        expect(screen.queryByText(/Total Users/i)).not.toBeInTheDocument();
    });

    it("AC-08: renders userCounts summary strip for Administrator", async () => {
        currentRole = "ADMINISTRATOR";
        vi.spyOn(dashboardApi, "fetchStaffDashboard").mockResolvedValue({
            metrics: {
                newCount: 0,
                openCount: 0,
                inProgressCount: 0,
                waitingForRequesterCount: 0,
                myAssignedCount: 0,
                unassignedCount: 0,
                highPriorityOpenCount: 0,
            },
            recentTickets: [],
            myRecentActions: [],
            userCounts: { total: 10, active: 8, inactive: 2 },
        });

        render(
            <MemoryRouter>
                <StaffDashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Total Users/i)).toBeInTheDocument();
        expect(screen.getByText("10")).toBeInTheDocument();
    });
});
