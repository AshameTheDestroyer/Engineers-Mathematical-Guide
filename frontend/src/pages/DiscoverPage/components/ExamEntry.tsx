import { FC, useEffect, useState } from "react";
import { twJoin } from "tailwind-merge";
import { EntryInput, EntryView } from "@/components/EntryInput/EntryInput";
import { ExamEntries, IsComplete } from "@/components/ExaminationProvider/ExamEntries";
import { Entry, EntryShape, FitEntry } from "@/schemas/EntrySchema";
import { useStudyText } from "@/hooks/useStudyText";

/** A typed exam answer that the student is still writing. */
export const ExamEntry: FC<{
    index: number;
    shape: EntryShape;
    typed?: ExamEntries[number];
    saved?: Entry;
    disabled: boolean;
    onChange: (entry: Entry) => void;
}> = ({ index, shape, typed, saved, disabled, onChange }) => {
    const T = useStudyText();
    const entry = FitEntry(shape, typed?.entry ?? saved);
    const invalid = typed?.status == "invalid";
    // Give the student time to type before calling an entry wrong.
    const [patient, setPatient] = useState(false);
    const content = JSON.stringify(entry);
    useEffect(() => {
        if (!invalid || !IsComplete(entry)) return;
        const timer = setTimeout(() => setPatient(true), 900);
        return () => clearTimeout(timer);
    }, [invalid, content]);
    const [left, setLeft] = useState(invalid && !IsComplete(entry));

    return (
        <div
            className="flex min-w-0 flex-col gap-2"
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setLeft(true);
            }}
        >
            <EntryInput
                id={`exam-entry-${index}`}
                shape={shape}
                value={entry}
                invalid={invalid && (patient || left)}
                note={T("entry-unanswered")}
                disabled={disabled}
                onChange={(next) => {
                    setPatient(false);
                    setLeft(false);
                    onChange(next);
                }}
                onEnter={() => (typed?.status == "failed" ? onChange(entry) : setLeft(true))}
            />
            {typed?.status == "failed" && (
                <p role="alert" className="text-vibrant-red-normal">
                    {T("entry-not-saved")}
                </p>
            )}
        </div>
    );
};

/** A graded typed exam answer beside the expected one. */
export const ExamEntryReview: FC<{
    shape: EntryShape;
    given?: Entry | null;
    expected: Entry;
    correct: boolean;
}> = ({ shape, given, expected, correct }) => {
    const T = useStudyText();
    const box = "flex min-w-0 flex-col items-start gap-2 rounded-2xl border-2 p-4";
    const mark = "rounded-full border-2 border-current px-2 text-sm font-bold";
    return (
        <div className="grid min-w-0 gap-4 md:grid-cols-2" data-entry-review={correct ? "correct" : "wrong"}>
            <div className={twJoin(box, correct ? "border-vibrant-green-normal" : "border-vibrant-red-normal")}>
                <span className="flex flex-wrap gap-2">
                    <span className={mark}>{`${correct ? "✓" : "✗"} ${T("review-yours")}`}</span>
                    <span className={twJoin("text-sm font-bold", correct ? "text-vibrant-green-normal" : "text-vibrant-red-normal")}>
                        {T(correct ? "entry-right" : "entry-wrong")}
                    </span>
                </span>
                {given != null ? <EntryView shape={shape} value={given} /> : <span>{T("entry-empty")}</span>}
            </div>
            <div className={twJoin(box, "border-vibrant-green-normal")}>
                <span className={mark}>{`✓ ${T("review-correct")}`}</span>
                <EntryView shape={shape} value={expected} />
            </div>
        </div>
    );
};
