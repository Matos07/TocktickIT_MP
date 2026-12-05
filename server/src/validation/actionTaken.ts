export interface ActionTakenInput {
    actionDateTime?: Date;
    description: string;
    result: string;
    followUpRequired: boolean;
    followUpNote: string | null;
    attachmentNotes: string | null;
}

type ValidationResult<T> =
    | { valid: true; data: T }
    | { valid: false; fields: Record<string, string> };

function validateRequiredText(value: unknown, field: string, maxLen = 2000): string | null {
    if (typeof value !== "string") return `${field} is required.`;
    const trimmed = value.trim();
    if (trimmed.length === 0) return `${field} cannot be empty.`;
    if (trimmed.length > maxLen) return `${field} must be at most ${maxLen} characters.`;
    return null;
}

function parseOptionalDate(value: unknown): { ok: true; date?: Date } | { ok: false; error: string } {
    if (value === undefined || value === null || value === "") return { ok: true };
    if (typeof value !== "string") return { ok: false, error: "actionDateTime must be a valid ISO-8601 date." };
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return { ok: false, error: "actionDateTime must be a valid ISO-8601 date." };
    }
    return { ok: true, date: parsed };
}

function validateOptionalNote(value: unknown, maxLen: number, label: string): { ok: true; value: string | null } | { ok: false; error: string } {
    if (value === undefined || value === null) return { ok: true, value: null };
    if (typeof value !== "string") return { ok: false, error: `${label} must be text.` };
    const trimmed = value.trim();
    if (trimmed.length > maxLen) return { ok: false, error: `${label} must be at most ${maxLen} characters.` };
    return { ok: true, value: trimmed.length > 0 ? trimmed : null };
}

export function validateCreateActionTaken(body: Record<string, unknown>): ValidationResult<ActionTakenInput> {
    const fields: Record<string, string> = {};

    const descErr = validateRequiredText(body.description, "Description");
    if (descErr) fields.description = descErr;

    const resErr = validateRequiredText(body.result, "Result");
    if (resErr) fields.result = resErr;

    const dateRes = parseOptionalDate(body.actionDateTime);
    if (!dateRes.ok) fields.actionDateTime = dateRes.error;

    if (body.followUpRequired !== undefined && typeof body.followUpRequired !== "boolean") {
        fields.followUpRequired = "followUpRequired must be a boolean.";
    }
    const followUpRequired = body.followUpRequired === true;

    const followUpRes = validateOptionalNote(body.followUpNote, 1000, "Follow-up note");
    if (!followUpRes.ok) {
        fields.followUpNote = followUpRes.error;
    } else if (followUpRequired && !followUpRes.value) {
        fields.followUpNote = "Follow-up note is required when follow-up is needed.";
    }

    const attachRes = validateOptionalNote(body.attachmentNotes, 500, "Attachment notes");
    if (!attachRes.ok) fields.attachmentNotes = attachRes.error;

    if (Object.keys(fields).length > 0) return { valid: false, fields };

    return {
        valid: true,
        data: {
            actionDateTime: dateRes.ok ? dateRes.date : undefined,
            description: (body.description as string).trim(),
            result: (body.result as string).trim(),
            followUpRequired,
            followUpNote: followUpRequired && followUpRes.ok ? followUpRes.value : null,
            attachmentNotes: attachRes.ok ? attachRes.value : null,
        },
    };
}

export function validateUpdateActionTaken(
    body: Record<string, unknown>,
    existing: {
        actionDateTime: Date;
        description: string;
        result: string;
        followUpRequired: boolean;
        followUpNote: string | null;
        attachmentNotes: string | null;
    }
): ValidationResult<ActionTakenInput> {
    const merged: Record<string, unknown> = {
        actionDateTime: body.actionDateTime !== undefined ? body.actionDateTime : existing.actionDateTime.toISOString(),
        description: body.description !== undefined ? body.description : existing.description,
        result: body.result !== undefined ? body.result : existing.result,
        followUpRequired: body.followUpRequired !== undefined ? body.followUpRequired : existing.followUpRequired,
        followUpNote:
            body.followUpNote !== undefined
                ? body.followUpNote
                : body.followUpRequired === false
                  ? null
                  : existing.followUpNote,
        attachmentNotes: body.attachmentNotes !== undefined ? body.attachmentNotes : existing.attachmentNotes,
    };
    return validateCreateActionTaken(merged);
}
