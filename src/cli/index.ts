import { loadConfig } from "../config";
import { createProvider } from "../llm";
import { startRepl } from "./repl";

async function main() {
  const config = await loadConfig();
  const provider = createProvider(config);
  await startRepl(config, provider);
}

main().catch((err) => {
  console.error("faa: fatal error", err);
  process.exit(1);
});
