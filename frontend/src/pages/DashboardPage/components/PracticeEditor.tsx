import { FC, useState } from "react";
import { HasValidPracticeChoices } from "@/schemas/LessonSchema";
import { Button } from "@/components/Button/Button";
import {
    BilingualField,
    Field,
    controlClassName,
    useAdminLocale,
} from "./AdminEditor";
import { QuestionPreview } from "./QuestionPreview";
import { ChoicesDraft, NewChoice, NewPractice, PracticeDraft } from "./PracticeDrafts";
import { ParametersEditor, Sample } from "./NumbersEditor";
import { KeyEditor } from "./KeyEditor";

const LANGUAGES = ["en", "ar"] as const;

/** Pairs of English and Arabic choices, with the correct one marked. */
export const ChoicesEditor: FC<{
    name: string;
    label?: string;
    range?: "choice-range" | "exam-choice-range";
    draft: ChoicesDraft;
    onChange: (changes: Partial<ChoicesDraft>) => void;
}> = ({ name, label, range = "choice-range", draft, onChange: Change }) => {
    const T = useAdminLocale();
    return (
    <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 font-bold">{label ?? T("choices")}</legend>
        {draft.choices.map((choice, i) => (
            <div
                key={i}
                className="border-background-darker flex flex-col gap-2 rounded-xl border-2 p-2"
            >
                <div className="flex flex-wrap items-center gap-3">
                    <span className="grow font-bold">
                        {T("choice")} {i + 1}
                    </span>
                    <label className="flex cursor-pointer items-center gap-2">
                        <input
                            type={draft.multiple ? "checkbox" : "radio"}
                            className="size-4"
                            name={`${name}-answer`}
                            aria-label={`${T("correct-choice")}: ${T("choice")} ${i + 1}`}
                            checked={draft.answer.includes(i)}
                            onChange={(e) =>
                                Change({
                                    answer: !draft.multiple
                                        ? [i]
                                        : e.target.checked
                                          ? [...draft.answer, i]
                                          : draft.answer.filter((a) => a != i),
                                })
                            }
                        />
                        {T("correct-choice")}
                    </label>
                    <Button
                        type="button"
                        thickness="thin"
                        aria-label={`${T("remove-choice")} ${i + 1}`}
                        onClick={() =>
                            Change({
                                choices: draft.choices.filter(
                                    (_, j) => j != i
                                ),
                                answer: draft.answer
                                    .filter((a) => a != i)
                                    .map((a) => (a > i ? a - 1 : a)),
                            })
                        }
                    >
                        {T("remove-choice")}
                    </Button>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                    {LANGUAGES.map((language) => {
                        const id = `input-${name}-choice-${i}-${language}`;
                        return (
                            <Field
                                key={language}
                                label={T(
                                    language == "en"
                                        ? "english"
                                        : "arabic"
                                )}
                                htmlFor={id}
                            >
                                <input
                                    id={id}
                                    className={`${controlClassName} min-w-0`}
                                    dir={language == "ar" ? "rtl" : "ltr"}
                                    value={choice[language]}
                                    onChange={(e) =>
                                        Change({
                                            choices: draft.choices.map(
                                                (other, j) =>
                                                    j == i
                                                        ? {
                                                              ...other,
                                                              [language]:
                                                                  e
                                                                      .target
                                                                      .value,
                                                          }
                                                        : other
                                            ),
                                        })
                                    }
                                />
                            </Field>
                        );
                    })}
                </div>
            </div>
        ))}
        <div className="flex flex-wrap gap-3">
        <Button
            type="button"
            thickness="thin"
            className="self-start"
            onClick={() =>
                Change({ choices: [...draft.choices, NewChoice()] })
            }
        >
            {T("add-choice")}
        </Button>
        <Button
            type="button"
            id={`${name}-copy-choices`}
            thickness="thin"
            className="self-start text-start"
            disabled={!draft.choices.some(
                ({ en, ar }) => (en.trim() == "") != (ar.trim() == "")
            )}
            onClick={() =>
                Change({
                    choices: draft.choices.map(({ en, ar }) =>
                        en.trim() == "" && ar.trim() != ""
                            ? { en: ar, ar }
                            : ar.trim() == "" && en.trim() != ""
                              ? { en, ar: en }
                              : { en, ar }
                    ),
                })
            }
        >
            {T("copy-choices")}
        </Button>
        </div>
        <p
            className={
                HasValidPracticeChoices(draft.choices.length)
                    ? ""
                    : "text-vibrant-red-normal font-bold"
            }
        >
            {T(range)}
        </p>
    </fieldset>
    );
};

const PracticeFields: FC<{
    draft: PracticeDraft;
    onChange: (draft: PracticeDraft) => void;
    onSamples: (samples: Array<Sample>) => void;
}> = ({ draft, onChange, onSamples }) => {
    const T = useAdminLocale();
    const name = `practice-${draft.id}`;
    const Change = (changes: Partial<PracticeDraft>) =>
        onChange({ ...draft, ...changes });

    return (
        <>
            <BilingualField
                name={`${name}-question`}
                label={T("practice-question")}
                value={draft.question}
                multiline
                rows={2}
                onChange={(question) => Change({ question })}
            />
            <KeyEditor
                name={name}
                draft={draft}
                onChange={(next) => onChange({ ...draft, ...next })}
                choices={<ChoicesEditor name={name} draft={draft} onChange={Change} />}
                numbers={<ParametersEditor name={name} draft={draft} text={draft} onChange={Change} onSamples={onSamples} />}
            />
            <BilingualField
                name={`${name}-explanation`}
                label={T("practice-explanation")}
                value={draft.explanation}
                multiline
                rows={2}
                onChange={(explanation) => Change({ explanation })}
            />
        </>
    );
};

export const PracticeEditor: FC<{
    label: string;
    value: Array<PracticeDraft>;
    onChange: (value: Array<PracticeDraft>) => void;
}> = ({ label, value, onChange }) => {
    const T = useAdminLocale();
    const [open, setOpen] = useState<Array<string>>(() =>
        value
            .filter((d) => d.question.en == "" && d.question.ar == "")
            .map((draft) => draft.id)
    );

    const [samples, setSamples] = useState<Record<string, Array<Sample>>>({});

    const Move = (from: number, to: number) => {
        const next = [...value];
        [next[from], next[to]] = [next[to], next[from]];
        onChange(next);
    };

    return (
        <section id="practice-editor" className="flex min-w-0 flex-col gap-3">
            <h3 className="text-xl font-bold">{label}</h3>
            {value.length == 0 && <p>{T("empty")}</p>}
            {value.map((draft, i) => {
                const title = `${T("practice-number")} ${i + 1}`;
                const isOpen = open.includes(draft.id);
                return (
                    <section
                        key={draft.id}
                        aria-label={title}
                        className="border-tertiary-light-active flex min-w-0 flex-col gap-3 rounded-xl border-2 p-3"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className="grow text-lg font-bold">{title}</h4>
                            <Button
                                type="button"
                                thickness="thin"
                                variant="information"
                                aria-expanded={isOpen}
                                onClick={() =>
                                    setOpen(
                                        isOpen
                                            ? open.filter((id) => id != draft.id)
                                            : [...open, draft.id]
                                    )
                                }
                            >
                                {T(isOpen ? "hide-practice" : "edit-practice")}
                            </Button>
                            <Button
                                type="button"
                                thickness="thin"
                                disabled={i == 0}
                                onClick={() => Move(i, i - 1)}
                            >
                                {T("move-up")}
                            </Button>
                            <Button
                                type="button"
                                thickness="thin"
                                disabled={i == value.length - 1}
                                onClick={() => Move(i, i + 1)}
                            >
                                {T("move-down")}
                            </Button>
                            <Button
                                type="button"
                                thickness="thin"
                                variant="error"
                                onClick={() =>
                                    onChange(value.filter((d) => d != draft))
                                }
                            >
                                {T("remove-practice")}
                            </Button>
                        </div>
                        {isOpen && (
                            <PracticeFields
                                draft={draft}
                                onSamples={(list) => setSamples((all) => ({ ...all, [draft.id]: list }))}
                                onChange={(next) =>
                                    onChange(
                                        value.map((d, j) => (j == i ? next : d))
                                    )
                                }
                            />
                        )}
                        {isOpen && draft.kind == "typed" && draft.parameters && samples[draft.id]?.length ? (
                            samples[draft.id].map((sample) => (
                                <div key={sample.values.join()} data-sample>
                                    <QuestionPreview value={{ ...draft, ...sample }} />
                                </div>
                            ))
                        ) : (
                            <QuestionPreview value={draft} />
                        )}
                    </section>
                );
            })}
            <Button
                type="button"
                variant="secondary"
                className="self-start"
                onClick={() => {
                    const draft = NewPractice();
                    setOpen([...open, draft.id]);
                    onChange([...value, draft]);
                }}
            >
                {T("add-practice")}
            </Button>
        </section>
    );
};
