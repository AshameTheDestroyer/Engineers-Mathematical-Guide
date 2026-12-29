import { Bilingual, ToBilingual } from "@/services/Admin";

export type PracticeDraft = {
    id: string;
    question: Bilingual;
    choices: Array<Bilingual>;
    answer: Array<number>;
    explanation: Bilingual;
};

const Blank = (): Bilingual => ({ en: "", ar: "" });

export const NewChoice = Blank;

export function NewPractice(): PracticeDraft {
    return {
        id: Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) =>
            byte.toString(16).padStart(2, "0")
        ).join(""),
        question: Blank(),
        choices: [Blank(), Blank(), Blank()],
        answer: [],
        explanation: Blank(),
    };
}

export function ToPracticeDrafts(practice: Array<any> = []): Array<PracticeDraft> {
    return practice.map((problem) => {
        const en: Array<string> = problem.options ?? [];
        const ar: Array<string> = problem.optionsAr ?? [];
        return {
            id: problem.id,
            question: ToBilingual(problem.question),
            choices: Array.from(
                { length: Math.max(en.length, ar.length) },
                (_, i) => ({ en: en[i] ?? "", ar: ar[i] ?? "" })
            ),
            answer: problem.answer ?? [],
            explanation: ToBilingual(problem.explanation),
        };
    });
}

export function FromPracticeDrafts(drafts: Array<PracticeDraft>) {
    return drafts.map(({ id, question, choices, answer, explanation }) => ({
        id,
        question,
        options: choices.map((choice) => choice.en.trim()),
        optionsAr: choices.map((choice) => choice.ar.trim()),
        answer,
        explanation,
    }));
}
