import { apiFetch, ForbiddenError, readErrorMessage } from "./http.js";

export interface ActionTakenDto {
    id: number;
    ticketId: number;
    actionDateTime: string;
    description: string;
    result: string;
    performedBy: { id: number; name: string; role: string };
    followUpRequired: boolean;
    followUpNote: string | null;
    attachmentNotes: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ActionTakenPayload {
    actionDateTime?: string;
    description: string;
    result: string;
    followUpRequired: boolean;
    followUpNote?: string | null;
    attachmentNotes?: string | null;
}

export async function fetchActionsTaken(ticketId: number): Promise<ActionTakenDto[]> {
    const res = await apiFetch(`/api/tickets/${ticketId}/actions-taken`);
    if (res.status === 403) throw new ForbiddenError();
    if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load actions taken."));
    return res.json();
}

export async function createActionTaken(ticketId: number, payload: ActionTakenPayload): Promise<ActionTakenDto> {
    const res = await apiFetch(`/api/tickets/${ticketId}/actions-taken`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (res.status === 403) throw new ForbiddenError();
    if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to save action taken."));
    return res.json();
}

export async function updateActionTaken(
    ticketId: number,
    actionId: number,
    payload: Partial<ActionTakenPayload>
): Promise<ActionTakenDto> {
    const res = await apiFetch(`/api/tickets/${ticketId}/actions-taken/${actionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (res.status === 403) throw new ForbiddenError();
    if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to update action taken."));
    return res.json();
}
