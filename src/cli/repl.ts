import { createInterface } from "readline";
import type { Config } from "../config";
import type { LLMProvider, Message } from "../llm";
import { TokenTracker } from "../llm";

export async function startRepl(config: Config, provider: LLMProvider): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "faa> ",
  });

  const messages: Message[] = [
    { role: "system", content: config.systemPrompt },
  ];
  const tracker = new TokenTracker();

  console.log(`faa — coding agent (${provider.name} / ${config.providers[config.provider]?.model ?? "default"})`);
  console.log("Type /help for commands, /exit to quit.\n");

  rl.prompt();

  for await (const line of rl) {
    const trimmed = line.trim();

    if (!trimmed) {
      rl.prompt();
      continue;
    }

    if (trimmed.startsWith("/")) {
      handleCommand(trimmed, rl, config, provider, tracker);
      if (trimmed === "/exit") break;
      continue;
    }

    messages.push({ role: "user", content: trimmed });

    let assistantContent = "";
    try {
      for await (const chunk of provider.generate(messages)) {
        if (chunk.type === "text") {
          process.stdout.write(chunk.content);
          assistantContent += chunk.content;
        } else if (chunk.type === "done") {
          tracker.add(chunk.usage);
          const rep = tracker.report();
          console.log(`\n\n[Tokens: ${chunk.usage.totalTokens} | Session: ${rep.total.totalTokens} across ${rep.callCount} calls]`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`\n[LLM error: ${msg}]`);
      continue;
    }

    if (assistantContent) {
      messages.push({ role: "assistant", content: assistantContent });
    }

    rl.prompt();
  }
}

function handleCommand(
  input: string,
  rl: ReturnType<typeof createInterface>,
  config: Config,
  provider: LLMProvider,
  tracker: TokenTracker
): void {
  const [cmd, ...args] = input.slice(1).split(/\s+/);

  switch (cmd) {
    case "exit":
      console.log("Goodbye.");
      rl.close();
      break;

    case "help":
      console.log(`
  /help       Show this help
  /exit       Exit faa
  /clear      Clear the screen
  /model      Show current model
  /config     Show current config
  /tokens     Show token usage
      `.trim());
      break;

    case "clear":
      console.clear();
      break;

    case "model":
      console.log(`Provider: ${config.provider}`);
      console.log(`Model:    ${config.providers[config.provider]?.model ?? "default"}`);
      break;

    case "config":
      console.log(JSON.stringify(config, null, 2));
      break;

    case "tokens": {
      const rep = tracker.report();
      console.log(`Calls:  ${rep.callCount}`);
      console.log(`Prompt:   ${rep.total.promptTokens}`);
      console.log(`Completion: ${rep.total.completionTokens}`);
      console.log(`Total:    ${rep.total.totalTokens}`);
      break;
    }

    default:
      console.log(`Unknown command: /${cmd}. Type /help for available commands.`);
  }
}
