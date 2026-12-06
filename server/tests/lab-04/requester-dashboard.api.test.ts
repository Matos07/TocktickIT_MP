import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { createLoggedInUser } from "../helpers/auth.js";

const prisma = getPrisma();
type Session = Awaited<ReturnType<typeof createLoggedInUser>>;

let categoryId: number;
let relatedSystemId: number;
let reqWithTickets: Session;
let reqEmpty: Session;
let otherReq: Session;
let staff: Session;

async function createTicket(s: Session, summary: string, priority: "LOW" | "MEDIUM" | "HIGH" = "MEDIUM") {
    const res = await s.agent.post("/api/tickets").send({
        categoryId,
        relatedSystemId,
        summary,
        description: "Description long enough to pass Lab 2 ticket validation.",
        requestedPriority: priority,
    });
    expect(res.status).toBe(201);
    return res.body.id as number;
}

beforeAll(async () => {
    categoryId = (await prisma.category.findFirstOrThrow()).id;
    relatedSystemId = (await prisma.relatedSystem.findFirstOrThrow({ where: { isActive: true } })).id;
    reqWithTickets = await createLoggedInUser("REQUESTER");
    reqEmpty = await createLoggedInUser("REQUESTER");
    otherReq = await createLoggedInUser("REQUESTER");
    staff = await createLoggedInUser("IT_STAFF");
});

describe("Requester Dashboard API (Issue #48)", () => {
    it("API-06 / AC-02 / BR-14: returns only authenticated Requester metrics & recent/attention tickets", async () => {
        const t1 = await createTicket(reqWithTickets, "My open ticket");
        const t2 = await createTicket(reqWithTickets, "My waiting ticket");
        await createTicket(otherReq, "Foreign requester ticket");

        // Move t2 to OPEN -> WAITING_FOR_REQUESTER
        await staff.agent.patch(`/api/staff/tickets/${t2}/claim`).send({});
        await staff.agent.patch(`/api/staff/tickets/${t2}/status`).send({ status: "WAITING_FOR_REQUESTER" });

        const res = await reqWithTickets.agent.get("/api/dashboard/requester");
        expect(res.status).toBe(200);
        expect(res.body.metrics).toEqual({
            openCount: 1,
            inProgressCount: 0,
            waitingForRequesterCount: 1,
            resolvedCount: 0,
            closedCount: 0,
        });
        expect(res.body.recentTickets.map((t: { id: number }) => t.id)).toContain(t1);
        expect(res.body.recentTickets.map((t: { id: number }) => t.id)).toContain(t2);
        expect(res.body.recentTickets.every((t: { summary: string }) => t.summary !== "Foreign requester ticket")).toBe(true);
        expect(res.body.attentionTickets).toHaveLength(1);
        expect(res.body.attentionTickets[0].id).toBe(t2);
    });

    it("AC-09: returns zero counts and empty lists for a Requester with no tickets", async () => {
        const res = await reqEmpty.agent.get("/api/dashboard/requester");
        expect(res.status).toBe(200);
        expect(res.body.metrics).toEqual({
            openCount: 0,
            inProgressCount: 0,
            waitingForRequesterCount: 0,
            resolvedCount: 0,
            closedCount: 0,
        });
        expect(res.body.recentTickets).toEqual([]);
        expect(res.body.attentionTickets).toEqual([]);
    });

    it("enforces 401 unauthenticated and 403 for IT Staff", async () => {
        const unauth = await request(app).get("/api/dashboard/requester");
        expect(unauth.status).toBe(401);

        const forbidden = await staff.agent.get("/api/dashboard/requester");
        expect(forbidden.status).toBe(403);
    });
});
