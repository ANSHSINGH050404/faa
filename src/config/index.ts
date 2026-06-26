import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { homedir } from "os";
import { join } from "path";

export interface ProviderConfig {
  apiKey?: string;
  model?: string;
}

export interface Config {
  provider: string;
  providers: Record<string, ProviderConfig>;
  maxTokens: number;
  maxToolOutputChars: number;
  summarizationThreshold: number;
  systemPrompt: string;
}

const DEFAULT_CONFIG: Config = {
  provider: "openai",
  providers: {
    openai: { model: "gpt-4o" },
    anthropic: { model: "claude-sonnet-4-20250514" },
  },
  maxTokens: 100000,
  maxToolOutputChars: 50000,
  summarizationThreshold: 0.7,
  systemPrompt:
    "You are faa, a coding agent. Be concise and precise. Prefer edit over write. Verify after changes.",
};

export async function loadConfig(): Promise<Config> {
  const localPath = join(process.cwd(), "faa.json");
  if (existsSync(localPath)) {
    const data = await readFile(localPath, "utf-8");
    return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
  }

  const homePath = join(homedir(), ".config", "faa", "config.json");
  if (existsSync(homePath)) {
    const data = await readFile(homePath, "utf-8");
    return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
  }

  return DEFAULT_CONFIG;
}
