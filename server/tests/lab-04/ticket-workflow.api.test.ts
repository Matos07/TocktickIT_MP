import { describe, it, expect, beforeAll } from "vitest";
import { getPrisma } from "../../src/prisma.js";
import { createLoggedInUser } from "../helpers/auth.js";

const prisma = getPrisma();
type Session = Awaited<ReturnType<typeof createLoggedInUser>>;

let categoryId: number;
let relatedSystemId: number;
let requester: Session;
let staffA: Session;
let staffB: Session;

async function createTicket() {
    const res = await requester.agent.post("/api/tickets").send({
        categoryId,
        relatedSystemId,
        summary: "Workflow & concurrency test ticket",
        description: "Description long enough to satisfy Lab 2 validation rules.",
        requestedPriority: "MEDIUM",
    });
    expect(res.status).toBe(201);
    return res.body.id as number;
}

beforeAll(async () => {
    categoryId = (await prisma.category.findFirstOrThrow()).id;
    relatedSystemId = (await prisma.relatedSystem.findFirstOrThrow({ where: { isActive: true } })).id;
    requester = await createLoggedInUser("REQUESTER");
    staffA = await createLoggedInUser("IT_STAFF");
    staffB = await createLoggedInUser("IT_STAFF");
});

describe("Ticket Workflow & Optimistic Concurrency (Issue #46)", () => {
    it("UNIT-02 / API-04: version increments on mutations and stale version returns 409 STALE_TICKET_UPDATE", async () => {
        const ticketId = await createTicket();

        const initial = await staffA.agent.get(`/api/staff/tickets/${ticketId}`);
        expect(initial.status).toBe(200);
        expect(initial.body.version).toBe(1);

        // staffA claims with version 1 -> succeeds, version becomes 2
        const claimed = await staffA.agent
            .patch(`/api/staff/tickets/${ticketId}/claim`)
            .send({ version: 1 });
        expect(claimed.status).toBe(200);
        expect(claimed.body.version).toBe(2);
        expect(claimed.body.currentStatus).toBe("OPEN");

        // staffB still holds stale version 1 and tries to update priority -> 409 Conflict
        const stalePriority = await staffB.agent
            .patch(`/api/staff/tickets/${ticketId}/priority`)
            .send({ itPriority: "HIGH", version: 1 });
        expect(stalePriority.status).toBe(409);
        expect(stalePriority.body.error.code).toBe("STALE_TICKET_UPDATE");
        expect(stalePriority.body.currentTicket.version).toBe(2);

        // staffA updates status with fresh version 2 -> succeeds, version becomes 3
        const inProgress = await staffA.agent
            .patch(`/api/staff/tickets/${ticketId}/status`)
            .send({ status: "IN_PROGRESS", version: 2 });
        expect(inProgress.status).toBe(200);
        expect(inProgress.body.version).toBe(3);

        // staffB tries to assign with stale version 2 -> 409 Conflict
        const staleAssign = await staffB.agent
            .patch(`/api/staff/tickets/${ticketId}/assign`)
            .send({ ticketOwnerId: staffB.user.id, version: 2 });
        expect(staleAssign.status).toBe(409);
        expect(staleAssign.body.error.code).toBe("STALE_TICKET_UPDATE");

        // staffB tries to update status with stale version 2 -> 409 Conflict
        const staleStatus = await staffB.agent
            .patch(`/api/staff/tickets/${ticketId}/status`)
            .send({ status: "CANCELLED", version: 2 });
        expect(staleStatus.status).toBe(409);
        expect(staleStatus.body.error.code).toBe("STALE_TICKET_UPDATE");

        // Confirm DB was not overwritten
        const finalState = await staffA.agent.get(`/api/staff/tickets/${ticketId}`);
        expect(finalState.body.currentStatus).toBe("IN_PROGRESS");
        expect(finalState.body.ticketOwnerId).toBe(staffA.user.id);
        expect(finalState.body.version).toBe(3);
    });

    it("API-05 / BR-10: disallowed status transition returns 400 and requester resolution hint leaves status unchanged", async () => {
        const ticketId = await createTicket();

        // Cannot jump NEW -> RESOLVED directly
        const badTransition = await staffA.agent
            .patch(`/api/staff/tickets/${ticketId}/status`)
            .send({ status: "RESOLVED", version: 1 });
        expect(badTransition.status).toBe(400);
        expect(badTransition.body.error.code).toBe("INVALID_TRANSITION");

        // Requester hint does not change currentStatus
        const hint = await requester.agent.patch(`/api/tickets/${ticketId}/resolved-by-requester`).send({});
        expect(hint.status).toBe(200);
        expect(hint.body.requesterConfirmedResolved).toBe(true);

        const check = await staffA.agent.get(`/api/staff/tickets/${ticketId}`);
        expect(check.body.currentStatus).toBe("NEW");
    });
});
