import { FormEvent, useCallback, useEffect, useState } from "react";
import {
    ActionTakenDto,
    createActionTaken,
    fetchActionsTaken,
    updateActionTaken,
} from "../api/actionsTaken.js";
import { useAuth } from "../context/AuthContext.js";

interface Props {
    ticketId: number;
    readOnly?: boolean;
}

function toLocalInputValue(iso?: string): string {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function useOptionalUser() {
    try {
        return useAuth().user;
    } catch {
        return null;
    }
}

export default function ActionsTakenSection({ ticketId, readOnly = false }: Props) {
    const user = useOptionalUser();
    const [items, setItems] = useState<ActionTakenDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [mode, setMode] = useState<"closed" | "create" | "edit">("closed");
    const [editingId, setEditingId] = useState<number | null>(null);
    const [actionDateTime, setActionDateTime] = useState("");
    const [description, setDescription] = useState("");
    const [result, setResult] = useState("");
    const [followUpRequired, setFollowUpRequired] = useState(false);
    const [followUpNote, setFollowUpNote] = useState("");
    const [attachmentNotes, setAttachmentNotes] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            setItems(await fetchActionsTaken(ticketId));
        } catch (err) {
            setLoadError(err instanceof Error ? err.message : "Failed to load actions taken.");
        } finally {
            setLoading(false);
        }
    }, [ticketId]);

    useEffect(() => {
        load();
    }, [load]);

    function openCreate() {
        setMode("create");
        setEditingId(null);
        setActionDateTime(toLocalInputValue());
        setDescription("");
        setResult("");
        setFollowUpRequired(false);
        setFollowUpNote("");
        setAttachmentNotes("");
        setFormError("");
    }

    function openEdit(item: ActionTakenDto) {
        setMode("edit");
        setEditingId(item.id);
        setActionDateTime(toLocalInputValue(item.actionDateTime));
        setDescription(item.description);
        setResult(item.result);
        setFollowUpRequired(item.followUpRequired);
        setFollowUpNote(item.followUpNote ?? "");
        setAttachmentNotes(item.attachmentNotes ?? "");
        setFormError("");
    }

    function closeForm() {
        setMode("closed");
        setEditingId(null);
        setFormError("");
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (saving) return;

        const trimmedDesc = description.trim();
        const trimmedRes = result.trim();
        const trimmedFollowUp = followUpNote.trim();
        const trimmedAttach = attachmentNotes.trim();

        if (!trimmedDesc) {
            setFormError("Action Description is required.");
            return;
        }
        if (!trimmedRes) {
            setFormError("Result is required.");
            return;
        }
        if (followUpRequired && !trimmedFollowUp) {
            setFormError("Follow-up note is required when follow-up is needed.");
            return;
        }

        const isoDate = actionDateTime ? new Date(actionDateTime).toISOString() : undefined;
        const payload = {
            ...(isoDate ? { actionDateTime: isoDate } : {}),
            description: trimmedDesc,
            result: trimmedRes,
            followUpRequired,
            followUpNote: followUpRequired ? trimmedFollowUp : null,
            attachmentNotes: trimmedAttach || null,
        };

        setSaving(true);
        setFormError("");
        try {
            if (mode === "edit" && editingId !== null) {
                const updated = await updateActionTaken(ticketId, editingId, payload);
                setItems((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            } else {
                const created = await createActionTaken(ticketId, payload);
                setItems((prev) => [created, ...prev]);
            }
            closeForm();
        } catch (err) {
            // Preserve form inputs on recoverable errors
            setFormError(err instanceof Error ? err.message : "Failed to save action taken.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="card mt-4" style={{ borderColor: "#CFE6D8" }}>
            <div
                className="card-header fw-semibold d-flex justify-content-between align-items-center"
                style={{ backgroundColor: "#EAF6EF" }}
            >
                <span>
                    Actions Taken <span className="text-muted small">({items.length})</span>
                </span>
                {!readOnly && mode === "closed" && (
                    <button type="button" className="btn btn-success btn-sm" onClick={openCreate}>
                        Add Action Taken
                    </button>
                )}
            </div>
            <div className="card-body">
                {!readOnly && mode !== "closed" && (
                    <form onSubmit={handleSubmit} className="border rounded p-3 mb-3 bg-light">
                        <h3 className="h6 mb-3">{mode === "edit" ? "Edit Action Taken" : "New Action Taken"}</h3>
                        {formError && (
                            <div className="alert alert-danger py-2 small" role="alert">
                                {formError}
                            </div>
                        )}
                        <div className="row g-3">
                            <div className="col-12 col-md-6">
                                <label htmlFor="action-datetime" className="form-label small fw-semibold">
                                    Action Date/Time
                                </label>
                                <input
                                    id="action-datetime"
                                    type="datetime-local"
                                    className="form-control form-control-sm"
                                    value={actionDateTime}
                                    onChange={(e) => setActionDateTime(e.target.value)}
                                    disabled={saving}
                                />
                            </div>
                            <div className="col-12 col-md-6">
                                <label htmlFor="action-performed-by" className="form-label small fw-semibold">
                                    Performed By (auto)
                                </label>
                                <input
                                    id="action-performed-by"
                                    type="text"
                                    className="form-control form-control-sm"
                                    readOnly
                                    value={user?.name ?? ""}
                                    style={{ backgroundColor: "#f1f5f9" }}
                                />
                            </div>
                            <div className="col-12">
                                <label htmlFor="action-description" className="form-label small fw-semibold">
                                    Action Description
                                </label>
                                <textarea
                                    id="action-description"
                                    className="form-control form-control-sm"
                                    rows={2}
                                    maxLength={2000}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    disabled={saving}
                                />
                            </div>
                            <div className="col-12">
                                <label htmlFor="action-result" className="form-label small fw-semibold">
                                    Result
                                </label>
                                <textarea
                                    id="action-result"
                                    className="form-control form-control-sm"
                                    rows={2}
                                    maxLength={2000}
                                    value={result}
                                    onChange={(e) => setResult(e.target.value)}
                                    disabled={saving}
                                />
                            </div>
                            <div className="col-12">
                                <div className="form-check">
                                    <input
                                        id="action-followup-required"
                                        type="checkbox"
                                        className="form-check-input"
                                        checked={followUpRequired}
                                        onChange={(e) => setFollowUpRequired(e.target.checked)}
                                        disabled={saving}
                                    />
                                    <label htmlFor="action-followup-required" className="form-check-label small fw-semibold">
                                        Follow-Up Required?
                                    </label>
                                </div>
                            </div>
                            {followUpRequired && (
                                <div className="col-12">
                                    <label htmlFor="action-followup-note" className="form-label small fw-semibold">
                                        Follow-up Note
                                    </label>
                                    <textarea
                                        id="action-followup-note"
                                        className="form-control form-control-sm"
                                        rows={2}
                                        maxLength={1000}
                                        value={followUpNote}
                                        onChange={(e) => setFollowUpNote(e.target.value)}
                                        disabled={saving}
                                    />
                                </div>
                            )}
                            <div className="col-12">
                                <label htmlFor="action-attachment-notes" className="form-label small fw-semibold">
                                    Attachment Notes (optional)
                                </label>
                                <input
                                    id="action-attachment-notes"
                                    type="text"
                                    className="form-control form-control-sm"
                                    maxLength={500}
                                    placeholder="e.g. battery-report.pdf"
                                    value={attachmentNotes}
                                    onChange={(e) => setAttachmentNotes(e.target.value)}
                                    disabled={saving}
                                />
                            </div>
                        </div>
                        <div className="d-flex gap-2 mt-3">
                            <button type="submit" className="btn btn-success btn-sm" disabled={saving}>
                                {saving ? "Saving…" : mode === "edit" ? "Save Changes" : "Save Action"}
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={closeForm}
                                disabled={saving}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                {loading && <p className="text-muted small mb-0">Loading actions taken…</p>}
                {!loading && loadError && (
                    <div className="alert alert-danger py-2 small mb-0" role="alert">
                        {loadError}
                    </div>
                )}
                {!loading && !loadError && items.length === 0 && (
                    <p className="text-muted small mb-0">No actions recorded yet.</p>
                )}
                {!loading && !loadError && items.length > 0 && (
                    <div className="d-flex flex-column gap-3">
                        {items.map((item) => (
                            <div key={item.id} className="border rounded p-3">
                                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                                    <div className="small text-muted">
                                        <strong>{item.performedBy.name}</strong> &middot;{" "}
                                        {new Date(item.actionDateTime).toLocaleString()}
                                    </div>
                                    <div className="d-flex align-items-center gap-2">
                                        {item.followUpRequired && (
                                            <span className="badge text-bg-warning">Follow-Up Required</span>
                                        )}
                                        {!readOnly && (
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary btn-sm"
                                                onClick={() => openEdit(item)}
                                            >
                                                Edit
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="small mb-1">
                                    <strong>Action:</strong> {item.description}
                                </div>
                                <div className="small mb-1">
                                    <strong>Result:</strong> {item.result}
                                </div>
                                {item.followUpRequired && item.followUpNote && (
                                    <div className="small text-warning-emphasis mt-1">
                                        <strong>Follow-up Note:</strong> {item.followUpNote}
                                    </div>
                                )}
                                {item.attachmentNotes && (
                                    <div className="small text-muted mt-1">
                                        <strong>Attachment Notes:</strong> {item.attachmentNotes}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
