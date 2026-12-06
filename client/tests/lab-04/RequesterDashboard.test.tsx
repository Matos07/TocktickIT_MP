import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RequesterDashboard from "../../src/pages/RequesterDashboard.js";
import * as dashboardApi from "../../src/api/dashboard.js";

vi.mock("../../src/context/AuthContext.js", () => ({
    useAuth: () => ({ user: { id: 1, name: "Jennifer Anderson", role: "REQUESTER" } }),
}));

describe("RequesterDashboard (Issue #48)", () => {
    beforeEach(() => vi.restoreAllMocks());

    it("UI-05: renders owned metrics, recent tickets, attention tickets, and drill-down links", async () => {
        vi.spyOn(dashboardApi, "fetchRequesterDashboard").mockResolvedValue({
            metrics: { openCount: 3, inProgressCount: 2, waitingForRequesterCount: 1, resolvedCount: 5, closedCount: 12 },
            recentTickets: [
                {
                    id: 42,
                    ticketNumber: "TKT-2026-000042",
                    summary: "Laptop battery drains",
                    currentStatus: "IN_PROGRESS",
                    itPriority: "MEDIUM",
                    updatedAt: "2026-12-05T09:14:00.000Z",
                },
            ],
            attentionTickets: [
                {
                    id: 45,
                    ticketNumber: "TKT-2026-000045",
                    summary: "VPN token reset",
                    currentStatus: "WAITING_FOR_REQUESTER",
                    updatedAt: "2026-12-05T08:00:00.000Z",
                },
            ],
        });

        render(
            <MemoryRouter>
                <RequesterDashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/Welcome, Jennifer Anderson/i)).toBeInTheDocument();
        expect(screen.getByText("3")).toBeInTheDocument();
        expect(screen.getByText("TKT-2026-000042")).toBeInTheDocument();
        expect(screen.getByText("TKT-2026-000045")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Create Ticket/i })).toHaveAttribute("href", "/create-ticket");
        expect(screen.getByRole("link", { name: /View My Tickets/i })).toHaveAttribute("href", "/");
    });

    it("renders empty state cleanly when Requester has zero tickets", async () => {
        vi.spyOn(dashboardApi, "fetchRequesterDashboard").mockResolvedValue({
            metrics: { openCount: 0, inProgressCount: 0, waitingForRequesterCount: 0, resolvedCount: 0, closedCount: 0 },
            recentTickets: [],
            attentionTickets: [],
        });

        render(
            <MemoryRouter>
                <RequesterDashboard />
            </MemoryRouter>
        );

        expect(await screen.findByText(/No tickets yet/i)).toBeInTheDocument();
    });
});
