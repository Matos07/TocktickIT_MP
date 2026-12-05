import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { createLoggedInUser } from "../helpers/auth.js";

const prisma = getPrisma();
type Session = Awaited<ReturnType<typeof createLoggedInUser>>;

let categoryId: number;
let relatedSystemId: number;
let owner: Session;
let otherRequester: Session;
let staffA: Session;
let staffB: Session;
let admin: Session;

async function createTicket(s: Session) {
    const res = await s.agent.post("/api/tickets").send({
        categoryId,
        relatedSystemId,
        summary: "Ticket for actions taken tests",
        description: "Description long enough to satisfy Lab 2 ticket creation validation.",
        requestedPriority: "MEDIUM",
    });
    expect(res.status).toBe(201);
    return res.body.id as number;
}

beforeAll(async () => {
    categoryId = (await prisma.category.findFirstOrThrow()).id;
    relatedSystemId = (await prisma.relatedSystem.findFirstOrThrow({ where: { isActive: true } })).id;
    owner = await createLoggedInUser("REQUESTER");
    otherRequester = await createLoggedInUser("REQUESTER");
    staffA = await createLoggedInUser("IT_STAFF");
    staffB = await createLoggedInUser("IT_STAFF");
    admin = await createLoggedInUser("ADMINISTRATOR");
});

describe("Actions Taken API (Issue #45)", () => {
    it("API-01 / BR-03: IT Staff creates an Action Taken; performedBy comes from session, not client", async () => {
        const ticketId = await createTicket(owner);

        const res = await staffA.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "  Replaced power adapter  ",
            result: "  Device boots and charges normally  ",
            performedById: staffB.user.id, // must be ignored
            followUpRequired: false,
            attachmentNotes: "  charger-photo.jpg  ",
        });

        expect(res.status).toBe(201);
        expect(res.body.ticketId).toBe(ticketId);
        expect(res.body.description).toBe("Replaced power adapter");
        expect(res.body.result).toBe("Device boots and charges normally");
        expect(res.body.attachmentNotes).toBe("charger-photo.jpg");
        expect(res.body.followUpRequired).toBe(false);
        expect(res.body.followUpNote).toBeNull();
        expect(res.body.performedBy.id).toBe(staffA.user.id);
        expect(res.body.performedBy.name).toBe(staffA.user.name);
        expect(res.body.performedBy.role).toBe("IT_STAFF");
        expect(Number.isNaN(new Date(res.body.actionDateTime).getTime())).toBe(false);
    });

    it("UNIT-01 / API-02 / BR-05 / BR-06: validates required fields and conditional followUpNote", async () => {
        const ticketId = await createTicket(owner);

        // Missing/blank description or result
        for (const bad of [
            { description: "   ", result: "OK", followUpRequired: false },
            { description: "Checked logs", result: "   ", followUpRequired: false },
            { description: "x".repeat(2001), result: "OK", followUpRequired: false },
            // followUpRequired=true without followUpNote
            { description: "Checked logs", result: "Pending", followUpRequired: true },
            { description: "Checked logs", result: "Pending", followUpRequired: true, followUpNote: "   " },
            // invalid actionDateTime
            { description: "Checked logs", result: "OK", followUpRequired: false, actionDateTime: "not-a-date" },
        ]) {
            const res = await staffA.agent.post(`/api/tickets/${ticketId}/actions-taken`).send(bad);
            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe("VALIDATION_ERROR");
        }

        // Valid with followUpRequired=true and followUpNote
        const ok = await staffA.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "Applied temporary patch",
            result: "Service stabilized",
            followUpRequired: true,
            followUpNote: "Verify again tomorrow morning",
        });
        expect(ok.status).toBe(201);
        expect(ok.body.followUpRequired).toBe(true);
        expect(ok.body.followUpNote).toBe("Verify again tomorrow morning");
    });

    it("API-03 / BR-02 / BR-08: different IT Staff can act & update; list is ordered actionDateTime DESC", async () => {
        const ticketId = await createTicket(owner);

        // staffA claims ownership
        const claim = await staffA.agent.patch(`/api/staff/tickets/${ticketId}/claim`).send({});
        expect(claim.status).toBe(200);

        const older = await staffA.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            actionDateTime: "2026-12-01T08:00:00.000Z",
            description: "Initial triage",
            result: "Reproduced issue",
            followUpRequired: false,
        });
        expect(older.status).toBe(201);

        // staffB (not the Ticket Owner) creates & updates an Action Taken
        const newer = await staffB.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            actionDateTime: "2026-12-02T12:00:00.000Z",
            description: "Escalated network trace",
            result: "Found DNS timeout",
            followUpRequired: true,
            followUpNote: "Monitor DNS cache",
        });
        expect(newer.status).toBe(201);
        expect(newer.body.performedBy.id).toBe(staffB.user.id);

        const updated = await staffB.agent
            .patch(`/api/tickets/${ticketId}/actions-taken/${newer.body.id}`)
            .send({
                result: "DNS timeout resolved after flush",
                followUpRequired: false,
            });
        expect(updated.status).toBe(200);
        expect(updated.body.result).toBe("DNS timeout resolved after flush");
        expect(updated.body.followUpRequired).toBe(false);
        expect(updated.body.followUpNote).toBeNull();

        // Owner Requester & Admin can list in descending order
        const listAsReq = await owner.agent.get(`/api/tickets/${ticketId}/actions-taken`);
        expect(listAsReq.status).toBe(200);
        expect(listAsReq.body).toHaveLength(2);
        expect(listAsReq.body[0].id).toBe(newer.body.id);
        expect(listAsReq.body[1].id).toBe(older.body.id);

        // Admin can also create
        const adminCreate = await admin.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "Admin verification",
            result: "Confirmed working",
            followUpRequired: false,
        });
        expect(adminCreate.status).toBe(201);
    });

    it("AUTH-01 / BR-09: enforces 401 unauthenticated, 403 for Requester writes/foreign reads, and 404 for missing", async () => {
        const ticketId = await createTicket(owner);
        const created = await staffA.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "Initial check",
            result: "OK",
            followUpRequired: false,
        });
        expect(created.status).toBe(201);
        const actionId = created.body.id;

        // Unauthenticated
        const unauthGet = await request(app).get(`/api/tickets/${ticketId}/actions-taken`);
        expect(unauthGet.status).toBe(401);
        const unauthPost = await request(app).post(`/api/tickets/${ticketId}/actions-taken`).send({});
        expect(unauthPost.status).toBe(401);

        // Requester cannot create or update
        const reqPost = await owner.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "Should fail",
            result: "Should fail",
            followUpRequired: false,
        });
        expect(reqPost.status).toBe(403);

        const reqPatch = await owner.agent.patch(`/api/tickets/${ticketId}/actions-taken/${actionId}`).send({
            result: "Tampered",
        });
        expect(reqPatch.status).toBe(403);

        // Other Requester cannot read foreign Ticket's actions (403, not 404)
        const foreignGet = await otherRequester.agent.get(`/api/tickets/${ticketId}/actions-taken`);
        expect(foreignGet.status).toBe(403);

        // Foreign Requester on non-existent Ticket also gets 403 without leaking existence
        const foreignMissing = await otherRequester.agent.get("/api/tickets/999999/actions-taken");
        expect(foreignMissing.status).toBe(403);

        // Staff on non-existent Ticket or Action gets 404
        const staffMissingTicket = await staffA.agent.get("/api/tickets/999999/actions-taken");
        expect(staffMissingTicket.status).toBe(404);

        const staffMissingAction = await staffA.agent.patch(`/api/tickets/${ticketId}/actions-taken/999999`).send({
            result: "Updated",
        });
        expect(staffMissingAction.status).toBe(404);
    });
});
