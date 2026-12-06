import { Router, Request, Response } from "express";
import { getPrisma } from "../prisma.js";
import { requireRole } from "../middleware/auth.js";
import { validateCreateActionTaken, validateUpdateActionTaken } from "../validation/actionTaken.js";

export const actionsTakenRouter = Router({ mergeParams: true });

function parsePositiveId(raw: string | undefined): number | null {
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
}

function toDto(a: {
    id: number;
    ticketId: number;
    actionDateTime: Date;
    description: string;
    result: string;
    followUpRequired: boolean;
    followUpNote: string | null;
    attachmentNotes: string | null;
    createdAt: Date;
    updatedAt: Date;
    performedBy: { id: number; name: string; role: string };
}) {
    return {
        id: a.id,
        ticketId: a.ticketId,
        actionDateTime: a.actionDateTime,
        description: a.description,
        result: a.result,
        performedBy: a.performedBy,
        followUpRequired: a.followUpRequired,
        followUpNote: a.followUpNote,
        attachmentNotes: a.attachmentNotes,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
    };
}

// GET /api/tickets/:id/actions-taken
// Requester: owned Tickets only (403 otherwise, without leaking existence).
// IT Staff / Administrator: any existing Ticket (404 if missing).
actionsTakenRouter.get("/", async (req: Request, res: Response) => {
    try {
        const ticketId = parsePositiveId(req.params.id);
        if (!ticketId) {
            res.status(400).json({ error: { code: "INVALID_ID", message: "Invalid ticket id." } });
            return;
        }

        const prisma = getPrisma();
        if (req.user!.role === "REQUESTER") {
            const owned = await prisma.ticket.findFirst({
                where: { id: ticketId, requesterId: req.user!.id },
                select: { id: true },
            });
            if (!owned) {
                res.status(403).json({
                    error: { code: "FORBIDDEN", message: "You do not have permission to view this resource." },
                });
                return;
            }
        } else {
            const exists = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true } });
            if (!exists) {
                res.status(404).json({ error: { code: "NOT_FOUND", message: "Ticket not found." } });
                return;
            }
        }

        const actions = await prisma.actionTaken.findMany({
            where: { ticketId },
            orderBy: [{ actionDateTime: "desc" }, { id: "desc" }],
            include: { performedBy: { select: { id: true, name: true, role: true } } },
        });

        res.status(200).json(actions.map(toDto));
    } catch (err) {
        console.error("[GET /api/tickets/:id/actions-taken]", err);
        res.status(500).json({ error: { code: "SERVER_ERROR", message: "Failed to load actions taken." } });
    }
});

// POST /api/tickets/:id/actions-taken — IT Staff / Administrator only.
actionsTakenRouter.post("/", requireRole("IT_STAFF", "ADMINISTRATOR"), async (req: Request, res: Response) => {
    try {
        const ticketId = parsePositiveId(req.params.id);
        if (!ticketId) {
            res.status(400).json({ error: { code: "INVALID_ID", message: "Invalid ticket id." } });
            return;
        }

        const prisma = getPrisma();
        const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true } });
        if (!ticket) {
            res.status(404).json({ error: { code: "NOT_FOUND", message: "Ticket not found." } });
            return;
        }

        const result = validateCreateActionTaken((req.body ?? {}) as Record<string, unknown>);
        if (!result.valid) {
            res.status(400).json({
                error: { code: "VALIDATION_ERROR", message: "Action Taken details are invalid.", fields: result.fields },
            });
            return;
        }

        const created = await prisma.actionTaken.create({
            data: {
                ticketId: ticket.id,
                performedById: req.user!.id, // BR-03: always from authenticated session
                actionDateTime: result.data.actionDateTime ?? new Date(),
                description: result.data.description,
                result: result.data.result,
                followUpRequired: result.data.followUpRequired,
                followUpNote: result.data.followUpNote,
                attachmentNotes: result.data.attachmentNotes,
            },
            include: { performedBy: { select: { id: true, name: true, role: true } } },
        });

        res.status(201).json(toDto(created));
    } catch (err) {
        console.error("[POST /api/tickets/:id/actions-taken]", err);
        res.status(500).json({ error: { code: "SERVER_ERROR", message: "Failed to save action taken." } });
    }
});

// PATCH /api/tickets/:id/actions-taken/:actionId — IT Staff / Administrator only.
actionsTakenRouter.patch(
    "/:actionId",
    requireRole("IT_STAFF", "ADMINISTRATOR"),
    async (req: Request, res: Response) => {
        try {
            const ticketId = parsePositiveId(req.params.id);
            const actionId = parsePositiveId(req.params.actionId);
            if (!ticketId || !actionId) {
                res.status(400).json({ error: { code: "INVALID_ID", message: "Invalid identifier." } });
                return;
            }

            const prisma = getPrisma();
            const existing = await prisma.actionTaken.findFirst({
                where: { id: actionId, ticketId },
            });
            if (!existing) {
                res.status(404).json({ error: { code: "NOT_FOUND", message: "Action Taken not found." } });
                return;
            }

            const result = validateUpdateActionTaken((req.body ?? {}) as Record<string, unknown>, existing);
            if (!result.valid) {
                res.status(400).json({
                    error: {
                        code: "VALIDATION_ERROR",
                        message: "Action Taken details are invalid.",
                        fields: result.fields,
                    },
                });
                return;
            }

            const updated = await prisma.actionTaken.update({
                where: { id: existing.id },
                data: {
                    actionDateTime: result.data.actionDateTime ?? existing.actionDateTime,
                    description: result.data.description,
                    result: result.data.result,
                    followUpRequired: result.data.followUpRequired,
                    followUpNote: result.data.followUpNote,
                    attachmentNotes: result.data.attachmentNotes,
                },
                include: { performedBy: { select: { id: true, name: true, role: true } } },
            });

            res.status(200).json(toDto(updated));
        } catch (err) {
            console.error("[PATCH /api/tickets/:id/actions-taken/:actionId]", err);
            res.status(500).json({ error: { code: "SERVER_ERROR", message: "Failed to update action taken." } });
        }
    }
);
