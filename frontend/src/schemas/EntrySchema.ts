import { z } from "zod";

export const ENTRY_KINDS = ["typed", "vector", "matrix", "expression"] as const;

/** One typed answer, or one per cell in reading order. */
export type Entry = string | Array<string>;

/** What a student knows about a typed answer before answering. */
export const EntryShapeSchema = z.object({
    kind: z.enum(ENTRY_KINDS),
    rows: z.number().int().positive().optional(),
    columns: z.number().int().positive().optional(),
    variables: z.array(z.string()).optional(),
});
export type EntryShape = z.infer<typeof EntryShapeSchema>;

export const IsGrid = (shape: { kind?: string }) =>
    shape.kind == "vector" || shape.kind == "matrix";

export function ToEntryShape(value: Partial<EntryShape> & { kind?: string }): EntryShape | undefined {
    const { kind, rows, columns, variables } = value;
    if (!ENTRY_KINDS.includes(kind as EntryShape["kind"])) return undefined;
    if (IsGrid({ kind })) return rows && columns ? { kind: kind!, rows, columns } : undefined;
    return kind == "expression" ? { kind, variables: variables ?? [] } : { kind: kind! };
}

/** The entry in the form its shape takes, padded with empty cells. */
export function FitEntry(shape: EntryShape, value: unknown): Entry {
    if (!IsGrid(shape)) return typeof value == "string" ? value : "";
    const cells = Array.isArray(value) ? value : [];
    return Array.from({ length: (shape.rows ?? 1) * (shape.columns ?? 1) }, (_, i) =>
        typeof cells[i] == "string" ? cells[i] : ""
    );
}
