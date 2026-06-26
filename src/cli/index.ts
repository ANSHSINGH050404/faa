import { loadConfig } from "../config";
import { startRepl } from "./repl";

async function main() {
  const config = await loadConfig();
  await startRepl(config);
}

main().catch((err) => {
  console.error("faa: fatal error", err);
  process.exit(1);
});
