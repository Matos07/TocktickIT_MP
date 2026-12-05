import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ActionsTakenSection from "../../src/components/ActionsTakenSection.js";
import * as actionsApi from "../../src/api/actionsTaken.js";

vi.mock("../../src/context/AuthContext.js", () => ({
    useAuth: () => ({ user: { id: 3, name: "Michael Brown", email: "m@example.com", role: "IT_STAFF" } }),
}));

const sampleAction: actionsApi.ActionTakenDto = {
    id: 10,
    ticketId: 42,
    actionDateTime: "2026-12-01T09:30:00.000Z",
    description: "Replaced laptop battery",
    result: "Battery health 100%",
    performedBy: { id: 3, name: "Michael Brown", role: "IT_STAFF" },
    followUpRequired: true,
    followUpNote: "Check after 24h",
    attachmentNotes: "battery.png",
    createdAt: "2026-12-01T09:31:00.000Z",
    updatedAt: "2026-12-01T09:31:00.000Z",
};

describe("ActionsTakenSection (Issue #47)", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("UI-01: validates required fields & conditional follow-up note, preserves input on error, and creates action", async () => {
        const fetchSpy = vi.spyOn(actionsApi, "fetchActionsTaken").mockResolvedValue([sampleAction]);
        const createSpy = vi.spyOn(actionsApi, "createActionTaken").mockResolvedValue({
            ...sampleAction,
            id: 11,
            description: "Updated BIOS",
            result: "Power draw normalized",
            followUpRequired: false,
            followUpNote: null,
        });

        render(<ActionsTakenSection ticketId={42} />);
        await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith(42));
        expect(await screen.findByText("Replaced laptop battery")).toBeInTheDocument();
        expect(screen.getByText(/Check after 24h/)).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: /Add Action Taken/i }));

        // Fill description & result, check follow-up without note -> client validation error
        await userEvent.type(screen.getByLabelText(/Action Description/i), "Updated BIOS");
        await userEvent.type(screen.getByLabelText(/^Result/i), "Power draw normalized");
        await userEvent.click(screen.getByLabelText(/Follow-Up Required/i));
        await userEvent.click(screen.getByRole("button", { name: /Save Action/i }));

        expect(createSpy).not.toHaveBeenCalled();
        expect(await screen.findByText(/Follow-up note is required/i)).toBeInTheDocument();
        // Preserves entered description
        expect((screen.getByLabelText(/Action Description/i) as HTMLTextAreaElement).value).toBe("Updated BIOS");

        // Uncheck follow-up and submit -> succeeds
        await userEvent.click(screen.getByLabelText(/Follow-Up Required/i));
        await userEvent.click(screen.getByRole("button", { name: /Save Action/i }));

        await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1));
        expect(await screen.findByText("Updated BIOS")).toBeInTheDocument();
    });

    it("UI-01 (edit): allows IT Staff to edit an existing Action Taken", async () => {
        vi.spyOn(actionsApi, "fetchActionsTaken").mockResolvedValue([sampleAction]);
        const updateSpy = vi.spyOn(actionsApi, "updateActionTaken").mockResolvedValue({
            ...sampleAction,
            result: "Verified 100% after 24h",
            followUpRequired: false,
            followUpNote: null,
        });

        render(<ActionsTakenSection ticketId={42} />);
        await screen.findByText("Replaced laptop battery");

        await userEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
        const resultInput = screen.getByLabelText(/^Result/i);
        await userEvent.clear(resultInput);
        await userEvent.type(resultInput, "Verified 100% after 24h");
        await userEvent.click(screen.getByLabelText(/Follow-Up Required/i));
        await userEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

        await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1));
        expect(await screen.findByText("Verified 100% after 24h")).toBeInTheDocument();
    });

    it("UI-02: renders read-only list for Requester with no Add or Edit controls", async () => {
        vi.spyOn(actionsApi, "fetchActionsTaken").mockResolvedValue([sampleAction]);

        render(<ActionsTakenSection ticketId={42} readOnly />);
        expect(await screen.findByText("Replaced laptop battery")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Add Action Taken/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Edit$/i })).not.toBeInTheDocument();
    });
});
