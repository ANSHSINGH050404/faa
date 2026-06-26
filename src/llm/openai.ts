import OpenAI from "openai";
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

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  async *generate(
    messages: Message[],
    options?: GenerateOptions
  ): AsyncGenerator<Chunk> {
    let lastError: Error | null = null;

    const apiMessages: any[] = messages.map((m) => {
      switch (m.role) {
        case "system":
          return { role: "system", content: m.content ?? "" };
        case "user":
          return { role: "user", content: m.content ?? "" };
        case "assistant":
          return {
            role: "assistant",
            content: m.content,
            tool_calls: m.tool_calls,
          };
        case "tool":
          return {
            role: "tool",
            content: m.content ?? "",
            tool_call_id: m.tool_call_id ?? "",
          };
      }
    });

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const stream = await this.client.chat.completions.create(
          {
            model: this.model,
            messages: apiMessages,
            stream: true,
            stream_options: { include_usage: true },
          },
          { signal: options?.signal }
        );

        let usage: TokenUsage | null = null;

        for await (const chunk of stream) {
          const delta = chunk.choices?.[0]?.delta;
          if (delta?.content) {
            yield { type: "text", content: delta.content };
          }
          if (delta?.tool_calls) {
            for (const tc of delta.tool_calls) {
              yield {
                type: "tool_call",
                toolCall: {
                  id: tc.id ?? "",
                  type: "function",
                  function: {
                    name: tc.function?.name ?? "",
                    arguments: tc.function?.arguments ?? "",
                  },
                },
              };
            }
          }
          if (chunk.usage) {
            usage = {
              promptTokens: chunk.usage.prompt_tokens,
              completionTokens: chunk.usage.completion_tokens,
              totalTokens: chunk.usage.total_tokens,
            };
          }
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
            `\n[LLM retry ${attempt + 1}/${MAX_RETRIES} after ${delay}ms]`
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
