import { GoogleGenerativeAI } from "@google/generative-ai";
import type {
  Message,
  TokenUsage,
  Chunk,
  LLMProvider,
  GenerateOptions,
} from "./types";

const RETRY_CODES = new Set([429, 500, 502, 503]);
const MAX_RETRIES = 3;
const BASE_DELAY = 1000;

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  private client: GoogleGenerativeAI;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.client = new GoogleGenerativeAI(apiKey);
    this.model = model;
  }

  async *generate(
    messages: Message[],
    options?: GenerateOptions
  ): AsyncGenerator<Chunk> {
    let lastError: Error | null = null;

    const systemMessage = messages.find((m) => m.role === "system");
    const history = messages.filter((m) => m.role !== "system");

    const contents = history.map((m) => {
      switch (m.role) {
        case "user":
          return { role: "user" as const, parts: [{ text: m.content ?? "" }] };
        case "assistant": {
          const parts: any[] = [];
          if (m.content) parts.push({ text: m.content });
          if (m.tool_calls) {
            for (const tc of m.tool_calls) {
              parts.push({
                functionCall: {
                  name: tc.function.name,
                  args: JSON.parse(tc.function.arguments),
                },
              });
            }
          }
          return { role: "model" as const, parts };
        }
        case "tool":
          return {
            role: "function" as const,
            parts: [
              {
                functionResponse: {
                  name: m.name ?? "",
                  response: { output: m.content ?? "" },
                },
              },
            ],
          };
        default:
          return { role: "user" as const, parts: [{ text: "" }] };
      }
    });

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const model = this.client.getGenerativeModel({
          model: this.model,
          systemInstruction: systemMessage?.content ?? undefined,
        });

        const result = await model.generateContentStream({
          contents: contents as any,
        });

        let usage: TokenUsage | null = null;

        for await (const chunk of result.stream) {
          const candidate = chunk.candidates?.[0];
          if (candidate?.content?.parts) {
            for (const part of candidate.content.parts) {
              if (part.text) {
                yield { type: "text", content: part.text };
              }
              if (part.functionCall) {
                yield {
                  type: "tool_call",
                  toolCall: {
                    id: part.functionCall.name,
                    type: "function",
                    function: {
                      name: part.functionCall.name,
                      arguments: JSON.stringify(part.functionCall.args),
                    },
                  },
                };
              }
            }
          }
        }

        const response = await result.response;
        const metadata = response.usageMetadata;
        if (metadata) {
          usage = {
            promptTokens: metadata.promptTokenCount ?? 0,
            completionTokens: metadata.candidatesTokenCount ?? 0,
            totalTokens: metadata.totalTokenCount ?? 0,
          };
        }

        yield {
          type: "done",
          usage:
            usage ?? { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        };
        return;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (isRetryable(lastError) && attempt < MAX_RETRIES) {
          const delay = BASE_DELAY * Math.pow(2, attempt);
          console.error(
            `\n[Gemini retry ${attempt + 1}/${MAX_RETRIES} after ${delay}ms]`
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw lastError;
      }
    }
  }
}

function isRetryable(err: Error): boolean {
  if ("status" in err && typeof (err as any).status === "number") {
    return RETRY_CODES.has((err as any).status);
  }
  return false;
}
