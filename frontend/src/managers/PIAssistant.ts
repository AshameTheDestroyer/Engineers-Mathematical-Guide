import { isAxiosError } from "axios";
import { HTTPManager } from "./HTTPManager";

function Notice(text: string) {
    return JSON.stringify([{ element: "p", children: text }], null, 2);
}

export class PIAssistant {
    static instance?: PIAssistant;
    #subscribers = new Set<() => void>();
    #messages = [] as Array<{
        answer: string;
        question: string;
        finished: boolean;
    }>;

    static get Instance() {
        return (this.instance ??= new PIAssistant());
    }

    get messages() {
        return [...this.#messages];
    }

    #NotifySubscribers() {
        this.#subscribers.forEach((fn) => fn());
    }

    Subscribe(delegate: () => void) {
        this.#subscribers.add(delegate);
        return () => {
            this.#subscribers.delete(delegate);
        };
    }

    async Ask(question: string) {
        const message: (typeof this.messages)[number] = {
            question,
            answer: "",
            finished: false,
        };

        this.#messages.push(message);
        this.#NotifySubscribers();

        try {
            const response = await HTTPManager.post<{ answer: string }>(
                "/assistant",
                { question },
                { timeout: 60000 }
            );
            message.answer = response.data.answer;
        } catch (error) {
            const status = isAxiosError(error)
                ? error.response?.status
                : undefined;
            message.answer = Notice(
                status == 401
                    ? "Please log in to use PI Assistant."
                    : status == 429
                      ? "PI Assistant has reached its usage limit. Please try again later."
                      : "PI Assistant is unavailable right now."
            );
        }

        message.finished = true;
        this.#NotifySubscribers();
        return message;
    }
}
