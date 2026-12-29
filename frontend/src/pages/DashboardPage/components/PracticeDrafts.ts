import { Bilingual, ToBilingual } from "@/services/Admin";

export type ChoicesDraft = {
    choices: Array<Bilingual>;
    answer: Array<number>;
    /** Older exam questions may have several correct choices. */
    multiple?: boolean;
};

export type PracticeDraft = ChoicesDraft & {
    id: string;
    question: Bilingual;
    explanation: Bilingual;
    typed?: boolean;
    expected?: string;
    tolerance?: string;
};

const Blank = (): Bilingual => ({ en: "", ar: "" });

export const NewChoice = Blank;

export function NewPractice(): PracticeDraft {
    return {
        id: Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) =>
            byte.toString(16).padStart(2, "0")
        ).join(""),
        typed: false,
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

export function ToPracticeDrafts(practice: Array<any> = []): Array<PracticeDraft> {
    return practice.map((problem) => {
        return {
            id: problem.id,
            typed: problem.kind == "typed",
            expected: problem.expected ?? "",
            tolerance: problem.tolerance ?? "0",
            question: ToBilingual(problem.question),
            choices: ToChoices(problem),
            answer: problem.answer ?? [],
            explanation: ToBilingual(problem.explanation),
        };
    });
}

export function FromPracticeDrafts(drafts: Array<PracticeDraft>) {
    return drafts.map(({ id, question, choices, answer, explanation, typed, expected, tolerance }) => typed ? {
        id,
        kind: "typed",
        question,
        expected: (expected ?? "").trim(),
        tolerance: (tolerance ?? "").trim() || "0",
        explanation,
    } : ({
        id,
        question,
        ...FromChoices(choices),
        answer,
        explanation,
    }));
}

export function WithKind(draft: PracticeDraft, typed: boolean): PracticeDraft {
    const choices = !typed && draft.choices.length == 0
        ? [Blank(), Blank(), Blank()]
        : draft.choices;
    return { ...draft, typed, choices };
}
