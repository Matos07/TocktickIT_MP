import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
    fetchTicket,
    markResolvedByRequester,
    TicketDetail as TicketDetailType,
    TicketNotFoundError,
} from "../api/tickets.js";
import AttachmentSection from "../components/AttachmentSection.js";
import ActionsTakenSection from "../components/ActionsTakenSection.js";
import CommentsSection from "../components/CommentsSection.js";
import { PriorityBadge, StatusBadge } from "../components/Badges.js";
type LoadState = "loading" | "success" | "not-found" | "error";

export default function TicketDetail() {
    const { id } = useParams<{ id: string }>();

    const [loadState, setLoadState] = useState<LoadState>("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [ticket, setTicket] = useState<TicketDetailType | null>(null);
    const [resolving, setResolving] = useState(false);
    const [resolveError, setResolveError] = useState("");

    const load = useCallback(async () => {
        if (!id) return;
        setLoadState("loading");
        try {
            setTicket(await fetchTicket(Number(id)));
            setLoadState("success");
        } catch (err) {
            if (err instanceof TicketNotFoundError) {
                setLoadState("not-found");
                return;
            }
            setErrorMessage(err instanceof Error ? err.message : "Failed to load ticket.");
            setLoadState("error");
        }
    }, [id]);

    useEffect(() => {
        load();
    }, [load]);

    // AC-10 / BR-05: a hint for IT Staff only — the formal status is never changed from here.
    async function handleMarkResolved() {
        if (!ticket) return;
        setResolving(true);
        setResolveError("");
        try {
            await markResolvedByRequester(ticket.id);
            setTicket({ ...ticket, requesterConfirmedResolved: true });
        } catch (err) {
            setResolveError(err instanceof Error ? err.message : "Failed to update ticket.");
        } finally {
            setResolving(false);
        }
    }

    if (loadState === "loading") {
        return (
            <div className="container py-4">
                <p>Loading ticket…</p>
            </div>
        );
    }

    if (loadState === "not-found") {
        return (
            <div className="container py-4">
                <div className="alert alert-warning">
                    <strong>Ticket not found</strong>
                    <p className="mb-0 mt-1">This ticket doesn't exist, or you don't have access to it.</p>
                </div>
            </div>
        );
    }

    if (loadState === "error") {
        return (
            <div className="container py-4">
                <div className="alert alert-danger">
                    <strong>Unable to load ticket</strong>
                    <p className="mb-0 mt-1">{errorMessage}</p>
                </div>
            </div>
        );
    }

    if (!ticket) return null;

    const fieldStyle = { backgroundColor: "#F1F3EE", border: "none" };

    return (
        <div className="container py-4" style={{ maxWidth: 800 }}>
            <h1 className="h4 mb-4">Ticket <span>{ticket.ticketNumber}</span></h1>

            <div className="card mb-4">
                <div className="card-body">
                    <div className="row g-3">
                        <div className="col-6 col-md-3">
                            <label htmlFor="ticket-number" className="form-label small fw-semibold">Ticket No.</label>
                            <input id="ticket-number" className="form-control" style={fieldStyle} readOnly value={ticket.ticketNumber} />
                        </div>
                        <div className="col-6 col-md-3">
                            <label htmlFor="ticket-date" className="form-label small fw-semibold">Ticket Date</label>
                            <input
                                id="ticket-date"
                                className="form-control"
                                style={fieldStyle}
                                readOnly
                                value={new Date(ticket.createdAt).toLocaleString()}
                            />
                        </div>
                        <div className="col-6 col-md-3">
                            <span className="form-label small fw-semibold d-block">Requested Priority</span>
                            <PriorityBadge value={ticket.requestedPriority} />
                        </div>
                        <div className="col-6 col-md-3">
                            <span className="form-label small fw-semibold d-block">Current Status</span>
                            <StatusBadge value={ticket.currentStatus} />
                        </div>
                        <div className="col-6 col-md-3">
                            <span className="form-label small fw-semibold d-block">IT Priority</span>
                            <PriorityBadge value={ticket.itPriority} />
                        </div>
                        <div className="col-12">
                            <label htmlFor="ticket-summary" className="form-label small fw-semibold">Summary</label>
                            <input id="ticket-summary" className="form-control" style={fieldStyle} readOnly value={ticket.summary} />
                        </div>

                        <div className="col-12">
                            <label htmlFor="ticket-description" className="form-label small fw-semibold">Description</label>
                            <textarea
                                id="ticket-description"
                                className="form-control"
                                style={fieldStyle}
                                readOnly
                                rows={4}
                                value={ticket.description}
                            />
                        </div>
                    </div>

                    <div className="mt-3">
                        {ticket.requesterConfirmedResolved ? (
                            <div className="small" style={{ color: "#0B7A46" }}>
                                ✓ You indicated this problem appears resolved. IT Staff will review and formally resolve the ticket.
                            </div>
                        ) : (
                            <button
                                className="btn btn-outline-success btn-sm"
                                disabled={resolving}
                                onClick={handleMarkResolved}
                            >
                                {resolving ? "Saving…" : "Mark problem as resolved"}
                            </button>
                        )}
                        {resolveError && <div className="text-danger small mt-1">{resolveError}</div>}
                    </div>
                </div>
            </div>

            <AttachmentSection ticketId={ticket.id} attachments={ticket.attachments} onChange={load} />
            <ActionsTakenSection ticketId={ticket.id} readOnly />
            <CommentsSection ticketId={ticket.id} />
        </div>
    );
}