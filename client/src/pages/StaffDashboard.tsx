import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchStaffDashboard, StaffDashboardDto } from "../api/dashboard.js";
import { ForbiddenError } from "../api/http.js";
import { StatusBadge } from "../components/Badges.js";
import { useAuth } from "../context/AuthContext.js";
import { Forbidden } from "../routes/RequireRole.js";

export default function StaffDashboard() {
    const { user } = useAuth();
    const [data, setData] = useState<StaffDashboardDto | null>(null);
    const [state, setState] = useState<"loading" | "ready" | "forbidden" | "error">("loading");
    const [errorMessage, setErrorMessage] = useState("");

    const load = useCallback(async () => {
        setState("loading");
        setErrorMessage("");
        try {
            const res = await fetchStaffDashboard();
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

    const { metrics, recentTickets, myRecentActions, userCounts } = data;

    const cards = [
        { label: "New", value: metrics.newCount, to: "/queue?status=NEW" },
        { label: "Open", value: metrics.openCount, to: "/queue?status=OPEN" },
        { label: "In Progress", value: metrics.inProgressCount, to: "/queue?status=IN_PROGRESS" },
        { label: "Waiting for Requester", value: metrics.waitingForRequesterCount, to: "/queue?status=WAITING_FOR_REQUESTER" },
        { label: "My Assigned", value: metrics.myAssignedCount, to: "/queue?owner=me" },
        { label: "Unassigned", value: metrics.unassignedCount, to: "/queue?owner=unassigned" },
    ];

    return (
        <div className="py-2">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h1 className="h3 mb-1" style={{ color: "#006B3C" }}>
                        Welcome back, {user?.name ?? "IT Staff"}!
                    </h1>
                    <p className="text-muted small mb-0">
                        Operational overview &mdash; High-priority active tickets:{" "}
                        <strong>{metrics.highPriorityOpenCount}</strong>
                    </p>
                </div>
                <button type="button" className="btn btn-outline-success btn-sm" onClick={load}>
                    Refresh
                </button>
            </div>

            {userCounts && (
                <div
                    className="alert d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4"
                    style={{ backgroundColor: "#EAF6EF", borderColor: "#CFE6D8", color: "#14532d" }}
                >
                    <div className="d-flex flex-wrap gap-4 small">
                        <span>
                            <strong>Total Users:</strong> <span>{userCounts.total}</span>
                        </span>
                        <span>
                            <strong>Active:</strong> <span>{userCounts.active}</span>
                        </span>
                        <span>
                            <strong>Inactive:</strong> <span>{userCounts.inactive}</span>
                        </span>
                    </div>
                    <Link to="/admin/users" className="btn btn-outline-success btn-sm">
                        Manage Users →
                    </Link>
                </div>
            )}

            <div className="row g-3 mb-4">
                {cards.map((c) => (
                    <div key={c.label} className="col-6 col-md-4 col-lg-2">
                        <Link to={c.to} className="text-decoration-none">
                            <div className="card h-100" style={{ borderColor: "#CFE6D8" }}>
                                <div className="card-body">
                                    <div className="small text-muted mb-1">{c.label}</div>
                                    <div className="h2 mb-0" style={{ color: "#006B3C" }}>
                                        {c.value}
                                    </div>
                                </div>
                            </div>
                        </Link>
                    </div>
                ))}
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-8 d-flex flex-column gap-4">
                    <div className="card" style={{ borderColor: "#CFE6D8" }}>
                        <div
                            className="card-header fw-semibold d-flex justify-content-between align-items-center"
                            style={{ backgroundColor: "#EAF6EF" }}
                        >
                            <span>Recent Tickets</span>
                            <Link to="/queue" className="small text-success text-decoration-none">
                                View all
                            </Link>
                        </div>
                        <div className="card-body p-0">
                            {recentTickets.length === 0 ? (
                                <p className="p-4 text-center text-muted mb-0">No tickets in the system yet.</p>
                            ) : (
                                <div className="list-group list-group-flush">
                                    {recentTickets.map((t) => (
                                        <Link
                                            key={t.id}
                                            to={`/staff/tickets/${t.id}`}
                                            className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                                        >
                                            <div>
                                                <div className="fw-semibold text-success">{t.ticketNumber}</div>
                                                <div className="small text-muted">{t.summary}</div>
                                            </div>
                                            <div className="d-flex align-items-center gap-2">
                                                <StatusBadge value={t.currentStatus} />
                                                <span className="small text-muted">
                                                    {t.ticketOwner ? t.ticketOwner.name : "Unassigned"}
                                                </span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="card" style={{ borderColor: "#CFE6D8" }}>
                        <div className="card-header fw-semibold" style={{ backgroundColor: "#EAF6EF" }}>
                            My Recent Actions Taken
                        </div>
                        <div className="card-body p-0">
                            {myRecentActions.length === 0 ? (
                                <p className="p-4 text-center text-muted mb-0">You have not recorded any actions yet.</p>
                            ) : (
                                <div className="list-group list-group-flush">
                                    {myRecentActions.map((a) => (
                                        <Link
                                            key={a.id}
                                            to={`/staff/tickets/${a.ticketId}`}
                                            className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                                        >
                                            <div>
                                                <div className="fw-semibold text-success">{a.ticketNumber}</div>
                                                <div className="small text-muted">{a.description}</div>
                                            </div>
                                            <div className="d-flex align-items-center gap-2">
                                                {a.followUpRequired && (
                                                    <span className="badge text-bg-warning">Follow-Up</span>
                                                )}
                                                <span className="small text-muted">
                                                    {new Date(a.actionDateTime).toLocaleDateString()}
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
                            <Link to="/queue?owner=me" className="btn btn-success">
                                My Queue
                            </Link>
                            <Link to="/queue?owner=unassigned" className="btn btn-outline-success">
                                Unassigned Queue
                            </Link>
                            <Link to="/queue" className="btn btn-outline-secondary">
                                All Tickets
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
