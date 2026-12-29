import { FC, ReactNode } from "react";
import { GridStyle, INPUT_PROPS, WithNumbers } from "@/components/EntryInput/EntryInput";
import { IsGrid } from "@/schemas/EntrySchema";
import { Field, controlClassName, useAdminLocale } from "./AdminEditor";
import { ANSWER_KINDS, AnswerKind, KeyDraft, Resized, WithKind } from "./PracticeDrafts";

const SelectClassName = () => `${controlClassName} bg-background-light`;

/** The answer type and the key of a practice problem or exam question. */
export const KeyEditor: FC<{
    name: string;
    draft: KeyDraft;
    forExam?: boolean;
    choices: ReactNode;
    numbers?: ReactNode;
    onChange: (draft: KeyDraft) => void;
}> = ({ name, draft, forExam, choices, numbers, onChange }) => {
    const T = useAdminLocale();
    const kind = draft.kind ?? "choice";
    const Change = (changes: Partial<KeyDraft>) => onChange({ ...draft, ...changes });
    const id = (key: string) => `input-${name}-${key}`;

    const Text = (key: "expected" | "tolerance", label = T(key)) => (
        <Field key={key} label={label} htmlFor={id(key)}>
            <input
                {...INPUT_PROPS}
                id={id(key)}
                className={`${controlClassName} min-w-0`}
                maxLength={key == "expected" && kind != "vector" ? 400 : 100}
                value={draft[key] ?? ""}
                onChange={(e) => Change({ [key]: e.target.value })}
            />
        </Field>
    );
    const { rows = 1, columns = 1, entries = [] } = draft;
    const Size = (key: string, label: string, value: number, from: number, to: number, set: (n: number) => void) => (
        <Field label={label} htmlFor={id(key)}>
            <select id={id(key)} className={SelectClassName()} value={value} onChange={(e) => set(Number(e.target.value))}>
                {Array.from({ length: to - from + 1 }, (_, i) => (
                    <option key={i} value={from + i}>
                        {from + i}
                    </option>
                ))}
            </select>
        </Field>
    );

    return (
        <>
            <Field label={T("problem-kind")} htmlFor={id("kind")}>
                <select
                    id={id("kind")}
                    className={SelectClassName()}
                    value={kind}
                    onChange={(e) => onChange(WithKind(draft, e.target.value as AnswerKind))}
                >
                    {ANSWER_KINDS.map((option) => (
                        <option key={option} value={option}>{T(`kind-${option}`)}</option>
                    ))}
                </select>
                <p className="text-sm">{T(forExam ? "exam-kind-change" : "kind-change")}</p>
            </Field>
            {kind == "choice" && choices}
            {kind == "typed" && (
                <>
                    <div className="grid gap-3 md:grid-cols-2">
                        {Text("expected", numbers != null && draft.parameters ? T("formula") : undefined)}
                        {Text("tolerance")}
                    </div>
                    <p className="text-sm">{T("tolerance-hint")}</p>
                    {numbers}
                </>
            )}
            {IsGrid({ kind }) && (
                <div className="flex min-w-0 flex-col gap-3">
                    <div className="grid grid-cols-2 gap-3">
                        {kind == "vector" ? (
                            Size("columns", T("vector-size"), columns, 2, 6, (n) => Change(Resized(draft, 1, n)))
                        ) : (
                            <>
                                {Size("rows", T("matrix-rows"), rows, 1, 4, (n) => Change(Resized(draft, n, n == 1 ? Math.max(2, columns) : columns)))}
                                {Size("columns", T("matrix-columns"), columns, 1, 4, (n) => Change(Resized(draft, n == 1 ? Math.max(2, rows) : rows, n)))}
                            </>
                        )}
                    </div>
                    <div role="group" aria-label={T("grid-expected")} className="flex min-w-0 flex-col items-start gap-2">
                        <span className="font-bold">{T("grid-expected")}</span>
                        <div dir="ltr" className="max-w-full gap-1 sm:gap-2" style={GridStyle(rows, columns)}>
                            {entries.map((cell, i) => (
                                <input
                                    key={i}
                                    {...INPUT_PROPS}
                                    id={id(`entry-${i}`)}
                                    aria-label={`${T("grid-cell")} ${Math.floor(i / columns) + 1}, ${T("grid-column")} ${(i % columns) + 1}`}
                                    className={`${controlClassName} min-w-0 px-1 text-center`}
                                    maxLength={100}
                                    value={cell}
                                    onChange={(e) => Change({ entries: entries.with(i, e.target.value) })}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="max-w-xs">{Text("tolerance")}</div>
                    <p className="text-sm">{T("grid-hint")}</p>
                </div>
            )}
            {kind == "expression" && (
                <>
                    {Text("expected", T("expression-expected"))}
                    <p className="text-sm"><WithNumbers text={T("expression-hint")} /></p>
                    <Field label={T("rejected")} htmlFor={id("rejected")}>
                        <textarea
                            id={id("rejected")}
                            dir="ltr"
                            rows={2}
                            spellCheck={false}
                            autoCapitalize="off"
                            className={controlClassName}
                            value={draft.rejected ?? ""}
                            onChange={(e) => Change({ rejected: e.target.value })}
                        />
                    </Field>
                    <p className="text-sm">{T("rejected-hint")}</p>
                </>
            )}
        </>
    );
};
