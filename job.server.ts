// Schedule one worker per island. The database reserves the minute before any model request.
/** Cron entry point. There is no public HTTP handler to trigger paid work. */
import { createRoundStore } from "./store.server";
import { runRound } from "./round.server";
import { generateBrotherTurn, hasOpenAiKey, BELLWAKE_MODEL } from "./openai.server";
async function main() {
  if (!hasOpenAiKey() || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.SUPABASE_URL) {
    console.error("Missing OpenAI or database configuration. No interval claimed.");
    process.exitCode = 1;
    return;
  }
  const result = await runRound(createRoundStore(BELLWAKE_MODEL), generateBrotherTurn);
  console.log(
    result.status === "ok" ? { status: "ok", round: result.round, model: BELLWAKE_MODEL } : result,
  );
  if (result.status === "failed") process.exitCode = 1;
}
main().catch(() => {
  console.error("Island job unavailable. Check the database and scheduler.");
  process.exitCode = 1;
});
