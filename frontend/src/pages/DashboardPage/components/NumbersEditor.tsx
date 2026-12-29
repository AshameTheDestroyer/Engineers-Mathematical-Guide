import { FC, useState } from "react";
import { WithNumbers } from "@/components/EntryInput/EntryInput";
import { Button } from "@/components/Button/Button";
import { HTTPManager } from "@/managers/HTTPManager";
import { Bilingual, ErrorMessage } from "@/services/Admin";
import { Field, controlClassName, useAdminLocale } from "./AdminEditor";
import { FromKeyDraft, KeyDraft, ParameterDraft } from "./PracticeDrafts";

export type Sample = { values: Array<number>; question: Bilingual; explanation: Bilingual; expected: string };

export const ParametersEditor: FC<{
    name: string;
    draft: KeyDraft;
    text: { question: Bilingual; explanation: Bilingual };
    onChange: (changes: Partial<KeyDraft>) => void;
    onSamples: (samples: Array<Sample>) => void;
}> = ({ name, draft, text, onChange, onSamples }) => {
    const T = useAdminLocale();
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);
    const list = draft.parameters ?? [];
    const Add = () => {
        const next = ["a", "b", "c", "d"].find((n) => !list.some((p) => p.name == n)) ?? "";
        onChange({ parameters: [...list, { name: next, min: "1", max: "9" }] });
    };
    const Set = (i: number, key: keyof ParameterDraft, value: string) =>
        onChange({ parameters: list.with(i, { ...list[i], [key]: value }) });

    async function Preview() {
        setBusy(true);
        setError(undefined);
        try {
            const { data } = await HTTPManager.post<{ samples: Array<Sample> }>("/lessons/preview-numbers", {
                ...FromKeyDraft(draft),
                question: text.question,
                explanation: text.explanation,
            });
            onSamples(data.samples);
        } catch (e) {
            onSamples([]);
            setError(ErrorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex min-w-0 flex-col gap-3" data-numbers>
            <label className="flex cursor-pointer items-center gap-2 font-bold">
                <input
                    id={`input-${name}-generated`}
                    type="checkbox"
                    className="size-4"
                    checked={list.length > 0}
                    onChange={(e) => {
                        setError(undefined);
                        onSamples([]);
                        if (e.target.checked) Add();
                        else onChange({ parameters: undefined });
                    }}
                />
                {T("generated")}
            </label>
            {list.length > 0 && (
                <>
                    <p className="text-sm"><WithNumbers text={T("generated-hint")} /></p>
                    {list.map((p, i) => (
                        <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
                            {(["name", "min", "max"] as const).map((key) => (
                                <Field key={key} label={T(`parameter-${key}`)} htmlFor={`input-${name}-${key}-${i}`}>
                                    <input
                                        id={`input-${name}-${key}-${i}`}
                                        dir="ltr"
                                        autoComplete="off"
                                        className={`${controlClassName} min-w-0 px-2`}
                                        type={key == "name" ? "text" : "number"}
                                        step={1}
                                        required
                                        value={p[key]}
                                        onChange={(e) => Set(i, key, e.target.value)}
                                    />
                                </Field>
                            ))}
                            {list.length > 1 && (
                                <Button type="button" thickness="thin" onClick={() => onChange({ parameters: list.filter((_, j) => j != i) })}>
                                    {T("remove-parameter")}
                                </Button>
                            )}
                        </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" thickness="thin" disabled={list.length >= 3} onClick={Add}>
                            {T("add-parameter")}
                        </Button>
                        <Button type="button" thickness="thin" variant="information" disabled={busy} onClick={Preview}>
                            {T("preview-numbers")}
                        </Button>
                    </div>
                    {error && (
                        <p role="alert" className="text-vibrant-red-normal whitespace-pre-line font-bold">
                            {error}
                        </p>
                    )}
                </>
            )}
        </div>
    );
};
