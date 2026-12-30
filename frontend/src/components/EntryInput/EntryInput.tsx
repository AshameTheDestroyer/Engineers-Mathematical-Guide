import { FC, KeyboardEvent } from "react";
import { Entry, EntryShape, FitEntry, IsGrid } from "@/schemas/EntrySchema";
import { useStudyText } from "@/hooks/useStudyText";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

/** Fills a translated sentence with a number, kept left to right inside Arabic text. */
export const WithNumbers: FC<{ text: string }> = ({ text }) => (
    <>
        {text.split(/\[([^\]]+)\]/).map((part, i) =>
            i % 2 ? (
                <bdi key={i} dir="ltr" className="[unicode-bidi:isolate] whitespace-nowrap">
                    {part}
                </bdi>
            ) : (
                part
            )
        )}
    </>
);

export const LTR = { direction: "ltr", unicodeBidi: "isolate", textAlign: "left" } as const;

export function GridStyle(rows: number, columns: number) {
    return {
        ...LTR,
        display: "grid",
        gridTemplateRows: `repeat(${rows}, auto)`,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 5.5rem))`,
    };
}

export const INPUT_PROPS = {
    type: "text",
    // A full keyboard, because phone number pads can lack "-" or "/".
    inputMode: "text",
    dir: "ltr",
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "off",
    spellCheck: false,
} as const;

const SYNTAX = "+ - * / ^ ( )";
const FUNCTIONS = ["sin", "cos", "tan", "sqrt", "abs", "ln", "exp"].map((f) => `[${f}]`);

/** The boxes in which a student types an answer. */
export const EntryInput: FC<{
    id: string;
    shape: EntryShape;
    value: Entry;
    invalid: boolean;
    disabled?: boolean;
    note?: string;
    onChange: (value: Entry) => void;
    onEnter?: () => void;
    onLeave?: () => void;
}> = ({ id, shape, value, invalid, disabled, note, onChange, onEnter, onLeave }) => {
    const T = useStudyText();
    const { language } = useLocalization();
    const entry = FitEntry(shape, value);
    const isExpression = shape.kind == "expression";
    const hint = IsGrid(shape) ? "grid-hint" : isExpression ? "expression-hint" : "typed-hint";
    const common = {
        ...INPUT_PROPS,
        disabled,
        "aria-invalid": invalid,
        "aria-describedby": invalid ? `${id}-hint` : isExpression ? `${id}-syntax` : undefined,
        onBlur: onLeave,
        onKeyDown: (e: KeyboardEvent) => {
            if (e.key == "Enter" && !e.nativeEvent.isComposing) onEnter?.();
        },
    };
    const box = "border-tertiary-light-active focus:border-tertiary-normal-active rounded-xl border-2 bg-transparent py-2 outline-none";
    const label = `${T("typed-label")}${isExpression ? ` (${T("entry-expression")})` : ""}`;

    return (
        <div className="flex min-w-0 flex-col gap-2" dir={language == "ar" ? "rtl" : "ltr"}>
            {Array.isArray(entry) ? (
                <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-col items-start gap-2">
                    <span id={`${id}-label`} className="font-bold">
                        {T("typed-label")} ({T(shape.kind == "vector" ? "entry-vector" : "entry-matrix")})
                    </span>
                    <div
                        data-grid
                        dir="ltr"
                        className="border-background-darker max-w-full gap-1 rounded-lg border-x-4 p-1.5 sm:gap-2 sm:p-2"
                        style={GridStyle(shape.rows!, shape.columns!)}
                    >
                        {entry.map((cell, i) => (
                            <input
                                key={i}
                                id={i == 0 ? id : `${id}-${i}`}
                                {...common}
                                aria-label={
                                    shape.kind == "vector"
                                        ? T("entry-cell", String(i + 1))
                                        : T("entry-position")
                                              .replace("{row}", String(Math.floor(i / shape.columns!) + 1))
                                              .replace("{column}", String((i % shape.columns!) + 1))
                                }
                                className={`${box} w-full min-w-0 px-0.5 sm:px-2`}
                                style={{ ...LTR, textAlign: "center" }}
                                maxLength={100}
                                value={cell}
                                onChange={(e) => onChange(entry.with(i, e.target.value))}
                            />
                        ))}
                    </div>
                </div>
            ) : (
                <>
                    <label className="font-bold" htmlFor={id}>
                        {label}
                    </label>
                    <input
                        id={id}
                        {...common}
                        className={`${box} w-full px-4 ${isExpression ? "max-w-md" : "max-w-xs"}`}
                        style={LTR}
                        // Longer text is left for the server to refuse with a hint.
                        maxLength={isExpression ? 2000 : 100}
                        value={entry}
                        onChange={(e) => onChange(e.target.value)}
                    />
                </>
            )}
            {isExpression && (
                <p id={`${id}-syntax`} className="text-sm">
                    {(shape.variables ?? []).length > 0 && (
                        <>
                            <WithNumbers text={T("expression-variables", shape.variables!.join(", "))} />{" "}
                        </>
                    )}
                    <WithNumbers
                        text={T("expression-syntax").replace("{operators}", SYNTAX).replace("{functions}", FUNCTIONS.join(language == "ar" ? "، " : ", "))}
                    />
                </p>
            )}
            {invalid && (
                <p id={`${id}-hint`} role="alert" className="text-vibrant-red-normal font-bold">
                    <WithNumbers text={T(hint)} /> {note}
                </p>
            )}
        </div>
    );
};

/** A typed answer shown as read-only text. */
export const EntryView: FC<{ shape: Pick<EntryShape, "kind" | "rows" | "columns">; value: Entry | null | undefined }> = ({
    shape,
    value,
}) =>
    Array.isArray(value) ? (
        <span
            dir="ltr"
            data-grid-view
            className="max-w-full gap-x-3 gap-y-1 overflow-x-auto rounded border-x-2 border-current px-2 py-1 font-bold"
            style={{ ...GridStyle(shape.rows ?? 1, shape.columns ?? (value.length || 1)), gridTemplateColumns: `repeat(${shape.columns ?? (value.length || 1)}, auto)`, width: "fit-content" }}
        >
            {value.map((cell, i) => (
                <span key={i} className="text-center">
                    {cell.trim() || "…"}
                </span>
            ))}
        </span>
    ) : (
        <bdi dir="ltr" className="font-bold break-all [unicode-bidi:isolate]">
            {value?.trim() || "…"}
        </bdi>
    );
