import { Entry } from "@/schemas/EntrySchema";

/** What the student has typed in the open exam, including text the server has not accepted. */
export type ExamEntries = Record<number, { entry: Entry; status: "pending" | "valid" | "invalid" | "failed" }>;

const KEY = "exam-entries";

export const IsBlank = (entry: Entry) => [entry].flat().every((cell) => cell.trim() == "");
export const IsComplete = (entry: Entry) => [entry].flat().every((cell) => cell.trim() != "");

/** Restores this browser tab's entries wherever they agree with the answers the server holds. */
export function LoadEntries(attempt: string, answers: Array<unknown>): ExamEntries {
    try {
        const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
        if (saved?.attempt != attempt) return {};
        const entries: ExamEntries = {};
        for (const [key, { entry, status }] of Object.entries<ExamEntries[number]>(saved.entries)) {
            const tab = Number(key);
            const tidy = JSON.stringify(Array.isArray(entry) ? entry.map((cell) => cell.trim()) : entry.trim());
            if ((status == "pending" || status == "failed") && IsComplete(entry)) entries[tab] = { entry, status: "pending" };
            else if (answers[tab] == null) entries[tab] = { entry, status: IsBlank(entry) ? "valid" : "invalid" };
            else if (tidy == JSON.stringify(answers[tab])) entries[tab] = { entry, status: "valid" };
        }
        return entries;
    } catch {
        return {};
    }
}

export function StoreEntries(attempt: string, entries: ExamEntries) {
    try {
        sessionStorage.setItem(KEY, JSON.stringify({ attempt, entries }));
    } catch {
        // Accepted answers are kept on the server either way.
    }
}
