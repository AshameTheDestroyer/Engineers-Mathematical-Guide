import { Bilingual, ToBilingual } from "@/services/Admin";
import { ENTRY_KINDS, EntryShape, IsGrid } from "@/schemas/EntrySchema";

export type AnswerKind = "choice" | EntryShape["kind"];
export const ANSWER_KINDS: Array<AnswerKind> = ["choice", ...ENTRY_KINDS];

export type ChoicesDraft = {
    choices: Array<Bilingual>;
    answer: Array<number>;
    /** Older exam questions may have several correct choices. */
    multiple?: boolean;
};

export type ParameterDraft = { name: string; min: string; max: string };

export type KeyDraft = ChoicesDraft & {
    kind?: AnswerKind;
    /** Present while generated numbers are on. */
    parameters?: Array<ParameterDraft>;
    expected?: string;
    tolerance?: string;
    rows?: number;
    columns?: number;
    entries?: Array<string>;
    /** One rejected expression per line. */
    rejected?: string;
};

export type PracticeDraft = KeyDraft & {
    id: string;
    question: Bilingual;
    explanation: Bilingual;
};

const Blank = (): Bilingual => ({ en: "", ar: "" });

export const NewChoice = Blank;

export function NewPractice(): PracticeDraft {
    return {
        id: Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) =>
            byte.toString(16).padStart(2, "0")
        ).join(""),
        kind: "choice",
        expected: "",
        tolerance: "0",
        question: Blank(),
        choices: [Blank(), Blank(), Blank()],
        answer: [],
        explanation: Blank(),
    };
}

export function ToChoices(record: { options?: Array<string>; optionsAr?: Array<string>; [key: string]: any }) {
    const en = record.options ?? [];
    const ar = record.optionsAr ?? [];
    return Array.from({ length: Math.max(en.length, ar.length) }, (_, i) => ({
        en: en[i] ?? "",
        ar: ar[i] ?? "",
    }));
}

export function FromChoices(choices: Array<Bilingual>) {
    return {
        options: choices.map((choice) => choice.en.trim()),
        optionsAr: choices.map((choice) => choice.ar.trim()),
    };
}

export const IsTyped = (draft: KeyDraft) => (draft.kind ?? "choice") != "choice";

export function ToKeyDraft(record: Record<string, any>): Partial<KeyDraft> {
    const kind = (ENTRY_KINDS as ReadonlyArray<string>).includes(record.kind) ? (record.kind as AnswerKind) : "choice";
    return {
        kind,
        expected: record.expected ?? "",
        tolerance: record.tolerance ?? "0",
        rows: record.rows ?? undefined,
        columns: record.columns ?? undefined,
        entries: record.entries ?? [],
        rejected: (record.rejected ?? []).join("\n"),
        parameters: record.parameters?.length
            ? record.parameters.map((p: any) => ({ name: p.name, min: String(p.min), max: String(p.max) }))
            : undefined,
    };
}

export function FromKeyDraft({ kind = "choice", expected, tolerance, rows, columns, entries, rejected, parameters }: KeyDraft) {
    const within = (tolerance ?? "").trim() || "0";
    switch (kind) {
        case "choice":
            return {};
        case "typed":
            return {
                kind,
                expected: (expected ?? "").trim(),
                tolerance: within,
                ...(parameters?.length
                    ? { parameters: parameters.map((p) => ({ name: p.name.trim(), min: Number(p.min), max: Number(p.max) })) }
                    : {}),
            };
        case "vector":
        case "matrix":
            return { kind, rows, columns, entries: (entries ?? []).map((cell) => cell.trim()), tolerance: within };
        case "expression":
            return {
                kind,
                expected: (expected ?? "").trim(),
                rejected: (rejected ?? "").split("\n").map((line) => line.trim()).filter(Boolean),
            };
    }
}

export function ToPracticeDrafts(practice: Array<any> = []): Array<PracticeDraft> {
    return practice.map((problem) => {
        return {
            ...ToKeyDraft(problem),
            id: problem.id,
            question: ToBilingual(problem.question),
            choices: ToChoices(problem),
            answer: problem.answer ?? [],
            explanation: ToBilingual(problem.explanation),
        };
    });
}

export function FromPracticeDrafts(drafts: Array<PracticeDraft>) {
    return drafts.map((draft) => {
        const { id, question, choices, answer, explanation } = draft;
        return IsTyped(draft)
            ? { id, ...FromKeyDraft(draft), question, explanation }
            : { id, question, ...FromChoices(choices), answer, explanation };
    });
}

/** A grid of another size, keeping the entries that still have a place. */
export function Resized({ rows = 0, columns = 0, entries = [] }: Partial<KeyDraft>, nextRows: number, nextColumns: number) {
    return {
        rows: nextRows,
        columns: nextColumns,
        entries: Array.from({ length: nextRows * nextColumns }, (_, i) => {
            const [row, column] = [Math.floor(i / nextColumns), i % nextColumns];
            return row < rows && column < columns ? (entries[row * columns + column] ?? "") : "";
        }),
    };
}

export function WithKind<T extends KeyDraft>(draft: T, kind: AnswerKind): T {
    const empty = kind == "choice" && draft.choices.length == 0;
    const next = { ...draft, kind, choices: empty ? [Blank(), Blank(), Blank()] : draft.choices };
    const base: Partial<KeyDraft> = IsGrid(draft) ? draft : {};
    if (kind == "vector") return { ...next, ...Resized(base, 1, Math.max(2, base.columns ?? 3)) };
    if (kind == "matrix") return { ...next, ...Resized(base, base.kind == "matrix" ? base.rows! : 2, Math.min(4, base.columns ?? 2)) };
    return next;
}
