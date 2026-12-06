import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchRequesterDashboard, RequesterDashboardDto } from "../api/dashboard.js";
import { ForbiddenError } from "../api/http.js";
import { StatusBadge } from "../components/Badges.js";
import { useAuth } from "../context/AuthContext.js";
import { Forbidden } from "../routes/RequireRole.js";

export default function RequesterDashboard() {
    const { user } = useAuth();
    const [data, setData] = useState<RequesterDashboardDto | null>(null);
    const [state, setState] = useState<"loading" | "ready" | "forbidden" | "error">("loading");
    const [errorMessage, setErrorMessage] = useState("");

    const load = useCallback(async () => {
        setState("loading");
        setErrorMessage("");
        try {
            const res = await fetchRequesterDashboard();
            setData(res);
            setState("ready");
        } catch (err) {
            if (err instanceof ForbiddenError) {
                setState("forbidden");
                return;
            }
            setErrorMessage(err instanceof Error ? err.message : "Failed to load dashboard.");
            setState("error");
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    if (state === "loading") {
        return <p className="text-muted">Loading dashboard…</p>;
    }
    if (state === "forbidden") return <Forbidden />;
    if (state === "error" || !data) {
        return (
            <div className="alert alert-danger" role="alert">
                <strong>Unable to load dashboard</strong>
                <p className="mb-2 mt-1">{errorMessage}</p>
                <button className="btn btn-outline-danger btn-sm" onClick={load}>
                    Retry
                </button>
            </div>
        );
    }

    const { metrics, recentTickets, attentionTickets } = data;
    const totalTickets =
        metrics.openCount +
        metrics.inProgressCount +
        metrics.waitingForRequesterCount +
        metrics.resolvedCount +
        metrics.closedCount;

    const cards = [
        { label: "My Open Tickets", value: metrics.openCount, to: "/" },
        { label: "In Progress", value: metrics.inProgressCount, to: "/" },
        { label: "Waiting for Me", value: metrics.waitingForRequesterCount, to: "/" },
        { label: "Resolved", value: metrics.resolvedCount, to: "/" },
        { label: "Closed", value: metrics.closedCount, to: "/" },
    ];

    return (
        <div className="py-2">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h1 className="h3 mb-1" style={{ color: "#006B3C" }}>
                        Welcome, {user?.name ?? "Requester"}!
                    </h1>
                    <p className="text-muted small mb-0">Here&apos;s the latest on your IT service requests.</p>
                </div>
                <button type="button" className="btn btn-outline-success btn-sm" onClick={load}>
                    Refresh
                </button>
            </div>

            <div className="row g-3 mb-4">
                {cards.map((c) => (
                    <div key={c.label} className="col-6 col-md-4 col-lg">
                        <div className="card h-100" style={{ borderColor: "#CFE6D8" }}>
                            <div className="card-body">
                                <div className="small text-muted mb-1">{c.label}</div>
                                <div className="h2 mb-2" style={{ color: "#006B3C" }}>
                                    {c.value}
                                </div>
                                <Link to={c.to} className="small text-success text-decoration-none fw-semibold">
                                    View all →
                                </Link>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-8">
                    {attentionTickets.length > 0 && (
                        <div className="card mb-4" style={{ borderColor: "#E0B15A" }}>
                            <div className="card-header fw-semibold" style={{ backgroundColor: "#FCEFD8" }}>
                                Needs Your Attention ({attentionTickets.length})
                            </div>
                            <div className="list-group list-group-flush">
                                {attentionTickets.map((t) => (
                                    <Link
                                        key={t.id}
                                        to={`/tickets/${t.id}`}
                                        className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                                    >
                                        <div>
                                            <span className="fw-semibold text-success me-2">{t.ticketNumber}</span>
                                            <span>{t.summary}</span>
                                        </div>
                                        <StatusBadge value={t.currentStatus} />
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="card" style={{ borderColor: "#CFE6D8" }}>
                        <div
                            className="card-header fw-semibold d-flex justify-content-between align-items-center"
                            style={{ backgroundColor: "#EAF6EF" }}
                        >
                            <span>My Recent Tickets</span>
                            <Link to="/" className="small text-success text-decoration-none">
                                View all
                            </Link>
                        </div>
                        <div className="card-body p-0">
                            {totalTickets === 0 || recentTickets.length === 0 ? (
                                <div className="p-4 text-center text-muted">
                                    <p className="mb-2">No tickets yet.</p>
                                    <Link to="/create-ticket" className="btn btn-success btn-sm">
                                        Create your first ticket
                                    </Link>
                                </div>
                            ) : (
                                <div className="list-group list-group-flush">
                                    {recentTickets.map((t) => (
                                        <Link
                                            key={t.id}
                                            to={`/tickets/${t.id}`}
                                            className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                                        >
                                            <div>
                                                <div className="fw-semibold text-success">{t.ticketNumber}</div>
                                                <div className="small text-muted">{t.summary}</div>
                                            </div>
                                            <div className="d-flex align-items-center gap-2">
                                                <StatusBadge value={t.currentStatus} />
                                                <span className="small text-muted">
                                                    {new Date(t.updatedAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-lg-4">
                    <div className="card" style={{ borderColor: "#CFE6D8" }}>
                        <div className="card-header fw-semibold" style={{ backgroundColor: "#EAF6EF" }}>
                            Quick Actions
                        </div>
                        <div className="card-body d-flex flex-column gap-2">
                            <Link to="/create-ticket" className="btn btn-success">
                                + Create Ticket
                            </Link>
                            <Link to="/" className="btn btn-outline-success">
                                View My Tickets
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
