import type { Config } from "../config";
import type { LLMProvider } from "./types";
import { OpenAIProvider } from "./openai";
import { GeminiProvider } from "./gemini";
import { TokenTracker } from "./tracker";

export type { LLMProvider, Message, Chunk, TokenUsage, ToolCall, GenerateOptions } from "./types";
export { TokenTracker } from "./tracker";

export function createProvider(config: Config): LLMProvider {
  const providerConfig = config.providers[config.provider];
  if (!providerConfig) {
    throw new Error(`Unknown provider: ${config.provider}`);
  }

  const model = providerConfig.model;

  switch (config.provider) {
    case "openai": {
      const apiKey = providerConfig.apiKey ?? process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error(
          "OpenAI API key not found. Set it in faa.json, ~/.config/faa/config.json, or OPENAI_API_KEY env var."
        );
      }
      return new OpenAIProvider(apiKey, model ?? "gpt-4o");
    }
    case "gemini": {
      const apiKey = providerConfig.apiKey ?? process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error(
          "Gemini API key not found. Set it in faa.json, ~/.config/faa/config.json, or GEMINI_API_KEY env var."
        );
      }
      return new GeminiProvider(apiKey, model ?? "gemini-2.0-flash");
    }
    default:
      throw new Error(`Unsupported provider: ${config.provider}`);
  }
}
