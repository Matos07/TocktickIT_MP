import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { createLoggedInUser } from "../helpers/auth.js";

const prisma = getPrisma();
type Session = Awaited<ReturnType<typeof createLoggedInUser>>;

let categoryId: number;
let relatedSystemId: number;
let requester: Session;
let staff: Session;
let admin: Session;

beforeAll(async () => {
    categoryId = (await prisma.category.findFirstOrThrow()).id;
    relatedSystemId = (await prisma.relatedSystem.findFirstOrThrow({ where: { isActive: true } })).id;
    requester = await createLoggedInUser("REQUESTER");
    staff = await createLoggedInUser("IT_STAFF");
    admin = await createLoggedInUser("ADMINISTRATOR");
});

describe("IT Staff & Admin Dashboard API (Issue #48)", () => {
    it("API-07 / AC-07 / BR-13: returns authoritative DB counts and current-user recent actions", async () => {
        const created = await requester.agent.post("/api/tickets").send({
            categoryId,
            relatedSystemId,
            summary: "Staff dashboard test ticket",
            description: "Description long enough for validation rules.",
            requestedPriority: "HIGH",
        });
        expect(created.status).toBe(201);
        const ticketId = created.body.id as number;

        await staff.agent.patch(`/api/staff/tickets/${ticketId}/claim`).send({});
        await staff.agent.post(`/api/tickets/${ticketId}/actions-taken`).send({
            description: "Checked system logs",
            result: "Identified root cause",
            followUpRequired: false,
        });

        const [
            expectedNew,
            expectedOpen,
            expectedInProgress,
            expectedWaiting,
            expectedMyAssigned,
            expectedUnassigned,
        ] = await Promise.all([
            prisma.ticket.count({ where: { currentStatus: "NEW" } }),
            prisma.ticket.count({ where: { currentStatus: "OPEN" } }),
            prisma.ticket.count({ where: { currentStatus: "IN_PROGRESS" } }),
            prisma.ticket.count({ where: { currentStatus: "WAITING_FOR_REQUESTER" } }),
            prisma.ticket.count({
                where: { ticketOwnerId: staff.user.id, currentStatus: { notIn: ["RESOLVED", "CLOSED", "CANCELLED"] } },
            }),
            prisma.ticket.count({
                where: { ticketOwnerId: null, currentStatus: { notIn: ["RESOLVED", "CLOSED", "CANCELLED"] } },
            }),
        ]);

        const res = await staff.agent.get("/api/dashboard/staff");
        expect(res.status).toBe(200);
        expect(res.body.metrics.newCount).toBe(expectedNew);
        expect(res.body.metrics.openCount).toBe(expectedOpen);
        expect(res.body.metrics.inProgressCount).toBe(expectedInProgress);
        expect(res.body.metrics.waitingForRequesterCount).toBe(expectedWaiting);
        expect(res.body.metrics.myAssignedCount).toBe(expectedMyAssigned);
        expect(res.body.metrics.unassignedCount).toBe(expectedUnassigned);
        expect(res.body.myRecentActions.length).toBeGreaterThanOrEqual(1);
        expect(res.body.myRecentActions[0].ticketId).toBe(ticketId);
        expect(res.body.userCounts).toBeNull();
    });

    it("AC-08: Administrator receives concise userCounts alongside staff metrics", async () => {
        const res = await admin.agent.get("/api/dashboard/staff");
        expect(res.status).toBe(200);
        expect(res.body.userCounts).toBeTruthy();
        expect(res.body.userCounts.total).toBeGreaterThanOrEqual(1);
        expect(res.body.userCounts.active).toBeGreaterThanOrEqual(1);
    });

    it("enforces 401 unauthenticated and 403 for Requester", async () => {
        const unauth = await request(app).get("/api/dashboard/staff");
        expect(unauth.status).toBe(401);

        const forbidden = await requester.agent.get("/api/dashboard/staff");
        expect(forbidden.status).toBe(403);
    });
});
