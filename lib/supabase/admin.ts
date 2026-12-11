import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. BYPASSES RLS — only use in server routes after the
 * caller's identity has been verified, and always scope queries by user id.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
