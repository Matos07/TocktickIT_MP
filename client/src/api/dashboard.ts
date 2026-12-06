import { apiFetch, ForbiddenError, readErrorMessage } from "./http.js";
import { RequestedPriority, TicketStatus } from "./tickets.js";

export interface RequesterDashboardDto {
    metrics: {
        openCount: number;
        inProgressCount: number;
        waitingForRequesterCount: number;
        resolvedCount: number;
        closedCount: number;
    };
    recentTickets: {
        id: number;
        ticketNumber: string;
        summary: string;
        currentStatus: TicketStatus;
        itPriority: RequestedPriority | null;
        updatedAt: string;
    }[];
    attentionTickets: {
        id: number;
        ticketNumber: string;
        summary: string;
        currentStatus: TicketStatus;
        updatedAt: string;
    }[];
}

export interface StaffDashboardDto {
    metrics: {
        newCount: number;
        openCount: number;
        inProgressCount: number;
        waitingForRequesterCount: number;
        myAssignedCount: number;
        unassignedCount: number;
        highPriorityOpenCount: number;
    };
    recentTickets: {
        id: number;
        ticketNumber: string;
        summary: string;
        currentStatus: TicketStatus;
        itPriority: RequestedPriority | null;
        ticketOwner: { id: number; name: string } | null;
        updatedAt: string;
    }[];
    myRecentActions: {
        id: number;
        ticketId: number;
        ticketNumber: string;
        description: string;
        actionDateTime: string;
        followUpRequired: boolean;
    }[];
    userCounts: {
        total: number;
        active: number;
        inactive: number;
    } | null;
}

export async function fetchRequesterDashboard(): Promise<RequesterDashboardDto> {
    const res = await apiFetch("/api/dashboard/requester");
    if (res.status === 403) throw new ForbiddenError();
    if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load dashboard."));
    return res.json();
}

export async function fetchStaffDashboard(): Promise<StaffDashboardDto> {
    const res = await apiFetch("/api/dashboard/staff");
    if (res.status === 403) throw new ForbiddenError();
    if (!res.ok) throw new Error(await readErrorMessage(res, "Failed to load staff dashboard."));
    return res.json();
}
