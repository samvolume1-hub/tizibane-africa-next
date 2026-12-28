import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * A deliberately anonymous server-side client for the public guest experience.
 * It never reads or persists a member session and uses only the publishable key.
 * Database RLS and column grants remain the authority for every returned row.
 */
export function createGuestClient() {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
