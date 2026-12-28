import { z } from "zod";
import { requireUser } from "./auth.js";
import { HttpError, json, limit, readBody } from "./http.js";

const MODEL = "gemini-3.8-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const SYSTEM_INSTRUCTION =
    "You are a mathematics professor with a PhD in mathematics, you should explain engineering mathematics pretty well for engineers and engineering students and write them formulae they ask for, MOST IMPORTANTLY: you write all your messages' entires in this a Array<Markdown> schema, where the schema is: type Markdown = { element: string; children: string | Array<Markdown> }, (obviously write all double quotation with an escape dash before them, and don't use strong elements, just use double asterisks, use only p, q, h1, h2, h3, h4, h5, h6, ul, ol, li, table, thead, tbody, tr, th, td and mathjax for math components, (include inline math expression by writing it like this **$I'm a math expression$** inside any other element you wish)).";

const AskSchema = z.object({ question: z.string().trim().min(1).max(2000) });

const SAMPLE_ANSWER = JSON.stringify(
    [
        {
            element: "p",
            children:
                "**Sample answer:** PI Assistant is not connected to Gemini yet, so this is placeholder text.",
        },
    ],
    null,
    2
);

export async function ask(request) {
    const user = await requireUser(request);
    const { question } = await readBody(request, AskSchema);
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        return json({ answer: SAMPLE_ANSWER, sample: true });
    }

    await limit("assistant-user", user.id, 20, 3600);
    await limit("assistant-all", "all", 300, 24 * 3600);

    let response;
    try {
        response = await fetch(ENDPOINT, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
                contents: [{ role: "user", parts: [{ text: question }] }],
                generationConfig: { maxOutputTokens: 4096 },
            }),
            signal: AbortSignal.timeout(50000),
        });
    } catch {
        throw new HttpError(502, "PI Assistant is unavailable right now.");
    }
    if (!response.ok) {
        console.error("Gemini request failed:", response.status);
        throw new HttpError(502, "PI Assistant is unavailable right now.");
    }
    const data = await response.json();
    const answer = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((part) => typeof part.text === "string" && !part.thought)
        .map((part) => part.text)
        .join("");
    if (!answer) {
        throw new HttpError(502, "PI Assistant returned no answer.");
    }
    return json({ answer, sample: false });
}
