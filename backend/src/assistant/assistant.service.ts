import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

const SYSTEM_INSTRUCTION =
  "You are a mathematics professor with a PhD in mathematics, you should explain engineering mathematics pretty well for engineers and engineering students and write them formulae they ask for, MOST IMPORTANTLY: you write all your messages' entires in this a Array<Markdown> schema, where the schema is: type Markdown = { element: string; children: string | Array<Markdown> }, (obviously write all double quotation with an escape dash before them, and don't use strong elements, just use double asterisks, use only p, q, h1, h2, h3, h4, h5, h6, ul, ol, li, table, thead, tbody, tr, th, td and mathjax for math components, (include inline math expression by writing it like this **$I'm a math expression$** inside any other element you wish)).";

const ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

@Injectable()
export class AssistantService {
  async ask(question: string): Promise<{ answer: string }> {
    const key = process.env.AI_KEY;
    if (!key) {
      throw new ServiceUnavailableException('PI Assistant is not configured');
    }

    let response: Response;
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: question }] }],
          systemInstruction: {
            parts: [
              { text: process.env.AI_SYSTEM_INSTRUCTIONS || SYSTEM_INSTRUCTION },
            ],
          },
        }),
      });
    } catch (error) {
      Logger.warn(`PI Assistant request failed: ${(error as Error).name}`);
      throw new BadGatewayException('PI Assistant is unavailable');
    }
    if (!response.ok) {
      Logger.warn(`PI Assistant request failed with ${response.status}`);
      throw new BadGatewayException('PI Assistant is unavailable');
    }

    const data = (await response.json()) as GeminiResponse;
    const answer = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('');
    if (!answer) {
      throw new BadGatewayException('PI Assistant returned no answer');
    }
    return { answer };
  }
}
