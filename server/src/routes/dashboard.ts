import { Router, Request, Response } from "express";
import { getPrisma } from "../prisma.js";
import { requireAuth, requirePasswordChanged, requireRole } from "../middleware/auth.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requirePasswordChanged);

const NON_TERMINAL_STATUSES = ["NEW", "OPEN", "IN_PROGRESS", "WAITING_FOR_REQUESTER", "REOPENED"] as const;

// GET /api/dashboard/requester — AC-02, AC-09, BR-13, BR-14
dashboardRouter.get("/requester", requireRole("REQUESTER"), async (req: Request, res: Response) => {
    try {
        const prisma = getPrisma();
        const requesterId = req.user!.id;

        const [openCount, inProgressCount, waitingForRequesterCount, resolvedCount, closedCount, recentTickets, attentionTickets] =
            await Promise.all([
                prisma.ticket.count({
                    where: { requesterId, currentStatus: { in: ["NEW", "OPEN", "REOPENED"] } },
                }),
                prisma.ticket.count({
                    where: { requesterId, currentStatus: "IN_PROGRESS" },
                }),
                prisma.ticket.count({
                    where: { requesterId, currentStatus: "WAITING_FOR_REQUESTER" },
                }),
                prisma.ticket.count({
                    where: { requesterId, currentStatus: "RESOLVED" },
                }),
                prisma.ticket.count({
                    where: { requesterId, currentStatus: "CLOSED" },
                }),
                prisma.ticket.findMany({
                    where: { requesterId },
                    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                    take: 5,
                    select: {
                        id: true,
                        ticketNumber: true,
                        summary: true,
                        currentStatus: true,
                        itPriority: true,
                        updatedAt: true,
                    },
                }),
                prisma.ticket.findMany({
                    where: { requesterId, currentStatus: "WAITING_FOR_REQUESTER" },
                    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                    take: 5,
                    select: {
                        id: true,
                        ticketNumber: true,
                        summary: true,
                        currentStatus: true,
                        updatedAt: true,
                    },
                }),
            ]);

        res.status(200).json({
            metrics: {
                openCount,
                inProgressCount,
                waitingForRequesterCount,
                resolvedCount,
                closedCount,
            },
            recentTickets,
            attentionTickets,
        });
    } catch (err) {
        console.error("[GET /api/dashboard/requester]", err);
        res.status(500).json({ error: { code: "SERVER_ERROR", message: "Failed to load requester dashboard." } });
    }
});

// GET /api/dashboard/staff — AC-07, AC-08, BR-13, BR-14
dashboardRouter.get("/staff", requireRole("IT_STAFF", "ADMINISTRATOR"), async (req: Request, res: Response) => {
    try {
        const prisma = getPrisma();
        const userId = req.user!.id;
        const isAdmin = req.user!.role === "ADMINISTRATOR";

        const [
            newCount,
            openCount,
            inProgressCount,
            waitingForRequesterCount,
            myAssignedCount,
            unassignedCount,
            highPriorityOpenCount,
            recentTickets,
            recentActionsRaw,
            totalUsers,
            activeUsers,
        ] = await Promise.all([
            prisma.ticket.count({ where: { currentStatus: "NEW" } }),
            prisma.ticket.count({ where: { currentStatus: "OPEN" } }),
            prisma.ticket.count({ where: { currentStatus: "IN_PROGRESS" } }),
            prisma.ticket.count({ where: { currentStatus: "WAITING_FOR_REQUESTER" } }),
            prisma.ticket.count({
                where: { ticketOwnerId: userId, currentStatus: { in: [...NON_TERMINAL_STATUSES] } },
            }),
            prisma.ticket.count({
                where: { ticketOwnerId: null, currentStatus: { in: [...NON_TERMINAL_STATUSES] } },
            }),
            prisma.ticket.count({
                where: {
                    currentStatus: { in: [...NON_TERMINAL_STATUSES] },
                    OR: [
                        { itPriority: "HIGH" },
                        { itPriority: null, requestedPriority: "HIGH" },
                    ],
                },
            }),
            prisma.ticket.findMany({
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                take: 5,
                select: {
                    id: true,
                    ticketNumber: true,
                    summary: true,
                    currentStatus: true,
                    itPriority: true,
                    updatedAt: true,
                    ticketOwner: { select: { id: true, name: true } },
                },
            }),
            prisma.actionTaken.findMany({
                where: { performedById: userId },
                orderBy: [{ actionDateTime: "desc" }, { id: "desc" }],
                take: 5,
                select: {
                    id: true,
                    ticketId: true,
                    description: true,
                    actionDateTime: true,
                    followUpRequired: true,
                    ticket: { select: { ticketNumber: true } },
                },
            }),
            isAdmin ? prisma.user.count() : Promise.resolve(0),
            isAdmin ? prisma.user.count({ where: { isActive: true } }) : Promise.resolve(0),
        ]);

        const myRecentActions = recentActionsRaw.map(({ ticket, ...rest }) => ({
            ...rest,
            ticketNumber: ticket.ticketNumber,
        }));

        res.status(200).json({
            metrics: {
                newCount,
                openCount,
                inProgressCount,
                waitingForRequesterCount,
                myAssignedCount,
                unassignedCount,
                highPriorityOpenCount,
            },
            recentTickets,
            myRecentActions,
            userCounts: isAdmin
                ? { total: totalUsers, active: activeUsers, inactive: totalUsers - activeUsers }
                : null,
        });
    } catch (err) {
        console.error("[GET /api/dashboard/staff]", err);
        res.status(500).json({ error: { code: "SERVER_ERROR", message: "Failed to load staff dashboard." } });
    }
});
