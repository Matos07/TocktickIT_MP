import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import StaffTicketDetail from "../../src/pages/StaffTicketDetail.js";
import * as staffApi from "../../src/api/staff.js";
import * as ticketsApi from "../../src/api/tickets.js";

vi.mock("../../src/context/AuthContext.js", () => ({
    useAuth: () => ({ user: { id: 2, name: "Michael Brown", email: "m@example.com", role: "IT_STAFF" } }),
}));

const baseTicket: staffApi.StaffTicketDetail = {
    id: 42,
    ticketNumber: "TKT-2026-000042",
    requesterId: 1,
    requesterName: "Jennifer Anderson",
    categoryId: 1,
    categoryName: "Hardware",
    relatedSystemId: 1,
    relatedSystemName: "Corporate Laptop",
    summary: "Battery drains fast",
    description: "Battery drops 50% in one hour.",
    requestedPriority: "MEDIUM",
    itPriority: "MEDIUM",
    currentStatus: "OPEN",
    ticketOwnerId: 2,
    ticketOwnerName: "Michael Brown",
    requesterConfirmedResolved: false,
    version: 3,
    allowedTransitions: ["IN_PROGRESS", "WAITING_FOR_REQUESTER", "CANCELLED"],
    attachments: [],
    createdAt: "2026-12-01T08:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
};

function renderDetail() {
    return render(
        <MemoryRouter initialEntries={["/staff/tickets/42"]}>
            <Routes>
                <Route path="/staff/tickets/:id" element={<StaffTicketDetail />} />
            </Routes>
        </MemoryRouter>
    );
}

describe("TicketWorkflow & Concurrency UI (Issue #46)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(staffApi, "fetchStaffTicket").mockResolvedValue(baseTicket);
        vi.spyOn(staffApi, "fetchAssignees").mockResolvedValue([{ id: 2, name: "Michael Brown", role: "IT_STAFF" }]);
        vi.spyOn(ticketsApi, "fetchComments").mockResolvedValue([]);
        vi.spyOn(staffApi, "fetchInternalNotes").mockResolvedValue([]);
    });

    it("UI-03: sends ticket.version on status update and shows conflict banner on 409 STALE_TICKET_UPDATE", async () => {
        const refreshedTicket: staffApi.StaffTicketDetail = {
            ...baseTicket,
            currentStatus: "IN_PROGRESS",
            version: 4,
            allowedTransitions: ["WAITING_FOR_REQUESTER", "RESOLVED", "CANCELLED"],
        };
        const staleErr = new staffApi.StaleTicketError(
            "This ticket was updated by another user. Please refresh and try again.",
            refreshedTicket
        );
        const statusSpy = vi.spyOn(staffApi, "setTicketStatus").mockRejectedValueOnce(staleErr);

        renderDetail();
        await screen.findByText("TKT-2026-000042");

        const statusSelect = screen.getByLabelText(/Current Status/i);
        await userEvent.selectOptions(statusSelect, "IN_PROGRESS");

        await waitFor(() => expect(statusSpy).toHaveBeenCalledWith(42, "IN_PROGRESS", 3));
        expect(await screen.findByText(/updated by another user/i)).toBeInTheDocument();
        // State refreshed to latest server version (4), so status is now IN_PROGRESS
        expect((screen.getByLabelText(/Current Status/i) as HTMLSelectElement).value).toBe("IN_PROGRESS");
    });
});
