import { createInterface } from "readline";
import type { Config } from "../config";

export async function startRepl(config: Config): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "faa> ",
  });

  console.log(`faa — coding agent (model: ${config.provider}/${config.providers[config.provider]?.model ?? "default"})`);
  console.log("Type /help for commands, /exit to quit.\n");

  rl.prompt();

  for await (const line of rl) {
    const trimmed = line.trim();

    if (!trimmed) {
      rl.prompt();
      continue;
    }

    if (trimmed.startsWith("/")) {
      handleCommand(trimmed, rl, config);
      if (trimmed === "/exit") break;
      continue;
    }

    console.log(`\n${trimmed}\n`);
    rl.prompt();
  }
}

function handleCommand(input: string, rl: ReturnType<typeof createInterface>, config: Config): void {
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

    default:
      console.log(`Unknown command: /${cmd}. Type /help for available commands.`);
  }
}
