export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export type Chunk =
  | { type: "text"; content: string }
  | { type: "tool_call"; toolCall: ToolCall }
  | { type: "done"; usage: TokenUsage };

export interface GenerateOptions {
  signal?: AbortSignal;
}

export interface LLMProvider {
  readonly name: string;
  generate(messages: Message[], options?: GenerateOptions): AsyncGenerator<Chunk>;
}
