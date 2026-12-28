import axios from "axios";
import { HTTPManager } from "./HTTPManager";
import { LocalStorageManager } from "./LocalStorageManager";

export type PIAssistantError = "unconfigured" | "signed-out" | "failed";

export class PIAssistant {
    static instance?: PIAssistant;
    #subscribers = new Set<() => void>();
    #messages = [] as Array<{
        answer: string;
        question: string;
        finished: boolean;
        error?: PIAssistantError;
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

        if (LocalStorageManager.Instance.items.token == null) {
            message.error = "signed-out";
        } else {
            try {
                const response = await HTTPManager.post<{ answer: string }>(
                    "/assistant",
                    { question },
                    { timeout: 65000 }
                );
                message.answer = response.data.answer;
            } catch (error) {
                const status = axios.isAxiosError(error)
                    ? error.response?.status
                    : undefined;
                message.error =
                    status == 503
                        ? "unconfigured"
                        : status == 401
                          ? "signed-out"
                          : "failed";
            }
        }

        message.finished = true;
        this.#NotifySubscribers();
        return message;
    }
}
