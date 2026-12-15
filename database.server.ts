import { createClient } from "@supabase/supabase-js";
import { toPublicPayload } from "./contract";
const client = (name: string) => {
  const url = process.env.SUPABASE_URL,
    key = process.env[name];
  if (!url || !key) throw Error("The database connection is not configured");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};
// Keep the hosted reader and private scheduler in separate processes.
let service: ReturnType<typeof client> | undefined;
export const serviceClient = () => (service ??= client("SUPABASE_SERVICE_ROLE_KEY"));
export async function readIsland() {
  const db = client("SUPABASE_PUBLISHABLE_KEY");
  const { data, error } = await db
    .from("bellwake_public")
    .select("started_at,interval_seconds,generated_at,source,round,beats,recent")
    .eq("id", 1)
    .single();
  if (error || !data) throw Error("No island snapshot");
  return toPublicPayload(data, Date.now());
}
