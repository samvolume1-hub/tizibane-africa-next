import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";

type AdminClient = SupabaseClient<any, any, any, any, any>;

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
const publishableKeys = publishableKeysRaw ? JSON.parse(publishableKeysRaw) as Record<string, string> : {};
const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
const secretKeys = secretKeysRaw ? JSON.parse(secretKeysRaw) as Record<string, string> : {};
const ANON_KEY = publishableKeys.default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const PROTECTED_BUCKET = "spotlight-official";
const USER_BUCKETS = ["community-photos", "premium-marketplace"];

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...(origin ? { "Access-Control-Allow-Origin": origin } : {}), "Content-Type": "application/json" },
  });

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function collectReferencedPaths(admin: AdminClient, userId: string) {
  const refs = new Map<string, Set<string>>();
  const add = (bucket: string, value: unknown) => {
    const values = Array.isArray(value) ? value : [value];
    for (const path of values) {
      if (typeof path !== "string" || !path.trim() || path.startsWith("http")) continue;
      if (!refs.has(bucket)) refs.set(bucket, new Set());
      refs.get(bucket)!.add(path);
    }
  };

  const queries = [
    { table: "profiles", column: "id", bucket: "community-photos", fields: "avatar_path,cover_path" },
    { table: "posts", column: "author_id", bucket: "community-photos", fields: "photo_path" },
    { table: "stories", column: "author_id", bucket: "community-photos", fields: "photo_path" },
    { table: "groups", column: "owner_id", bucket: "community-photos", fields: "cover_path" },
    { table: "premium_products", column: "created_by", bucket: "premium-marketplace", fields: "image_paths" },
    { table: "ad_campaigns", column: "created_by", bucket: "premium-marketplace", fields: "photo_path" },
  ];

  for (const item of queries) {
    const { data, error } = await admin.from(item.table).select(item.fields).eq(item.column, userId);
    if (error) throw new Error("Could not inventory account-owned files (" + item.table + "): " + error.message);
    for (const row of data ?? []) {
      const record = row as unknown as Record<string, unknown>;
      for (const field of item.fields.split(",")) add(item.bucket, record[field]);
    }
  }
  return refs;
}

async function removeOwnedFiles(admin: AdminClient, userId: string) {
  const storage = admin.schema("storage").from("objects");
  const { data: owned, error: ownedError } = await storage
    .select("bucket_id,name")
    .eq("owner_id", userId)
    .neq("bucket_id", PROTECTED_BUCKET);
  if (ownedError) throw new Error("Could not inventory owned Storage files: " + ownedError.message);

  const referenced = await collectReferencedPaths(admin, userId);
  const pathsByBucket = new Map<string, Set<string>>();
  for (const object of owned ?? []) {
    if (object.bucket_id === PROTECTED_BUCKET || !USER_BUCKETS.includes(object.bucket_id)) continue;
    if (!pathsByBucket.has(object.bucket_id)) pathsByBucket.set(object.bucket_id, new Set());
    pathsByBucket.get(object.bucket_id)!.add(object.name);
  }

  // Also catch legacy/orphaned member uploads whose object owner metadata is absent
  // but whose storage key is still under the member UUID prefix.
  for (const bucket of USER_BUCKETS) {
    const { data, error } = await storage.select("bucket_id,name")
      .eq("bucket_id", bucket)
      .like("name", userId + "/%");
    if (error) throw new Error("Could not inventory legacy member files in " + bucket + ": " + error.message);
    for (const object of data ?? []) {
      if (!pathsByBucket.has(bucket)) pathsByBucket.set(bucket, new Set());
      pathsByBucket.get(bucket)!.add(object.name);
    }
  }

  for (const [bucket, paths] of referenced) {
    if (!USER_BUCKETS.includes(bucket) || !paths.size) continue;
    const { data, error } = await storage.select("bucket_id,name").eq("bucket_id", bucket).in("name", [...paths]);
    if (error) throw new Error("Could not verify referenced files in " + bucket + ": " + error.message);
    for (const object of data ?? []) {
      if (object.bucket_id === PROTECTED_BUCKET) continue;
      if (!pathsByBucket.has(bucket)) pathsByBucket.set(bucket, new Set());
      pathsByBucket.get(bucket)!.add(object.name);
    }
  }

  let removed = 0;
  for (const [bucket, paths] of pathsByBucket) {
    const all = [...paths];
    for (let offset = 0; offset < all.length; offset += 100) {
      const batch = all.slice(offset, offset + 100);
      const { data, error } = await admin.storage.from(bucket).remove(batch);
      if (error) throw new Error("Storage cleanup failed in " + bucket + ": " + error.message);
      removed += data?.length ?? 0;
    }
  }

  const objects = [...pathsByBucket.entries()].flatMap(([bucket, paths]) =>
    [...paths].map((name) => ({ bucket_id: bucket, name }))
  );
  return { removed, buckets: [...pathsByBucket.keys()], objects };
}

async function verifyNoRemainingData(
  admin: AdminClient,
  userId: string,
  removedObjects: Array<{ bucket_id: string; name: string }>,
) {
  const checks: Array<[string, string]> = [
    ["profiles", "id"],
    ["member_discovery_preferences", "user_id"],
    ["spotlight_submissions", "user_id"],
    ["web_push_subscriptions", "user_id"],
    ["community_activity", "actor_id"],
    ["announcement_comments", "author_id"],
    ["announcement_reactions", "user_id"],
    ["community_announcements", "created_by"],
    ["premium_products", "created_by"],
    ["ad_campaigns", "created_by"],
    ["blocked_users", "blocker_id"], ["blocked_users", "blocked_id"],
    ["businesses", "owner_id"], ["call_participants", "user_id"], ["call_participants", "invited_by"],
    ["call_sessions", "started_by"], ["comments", "author_id"], ["conversation_members", "user_id"],
    ["conversations", "created_by"], ["event_attendance", "user_id"], ["events", "organizer_id"],
    ["follows", "follower_id"], ["follows", "followed_id"], ["friendships", "requester_id"],
    ["friendships", "recipient_id"], ["group_members", "user_id"], ["groups", "owner_id"],
    ["member_preferences", "member_id"], ["member_preferences", "owner_id"], ["messages", "sender_id"],
    ["notifications", "recipient_id"], ["notifications", "actor_id"], ["post_reactions", "user_id"],
    ["posts", "author_id"], ["premium_entitlements", "user_id"], ["safety_reports", "reporter_id"],
    ["safety_reports", "target_user_id"], ["stories", "author_id"], ["story_views", "viewer_id"],
  ];

  const results = await Promise.all(checks.map(async ([table, column]) => {
    const { count, error } = await admin.from(table).select("*", { count: "exact", head: true }).eq(column, userId);
    if (error) throw new Error("Verification failed for " + table + "." + column + ": " + error.message);
    return { table, column, count: count ?? 0 };
  }));

  const storage = admin.schema("storage").from("objects");
  const remainingObjects = new Map<string, { bucket_id: string; name: string }>();
  const { data: stillOwned, error: ownedError } = await storage.select("bucket_id,name")
    .eq("owner_id", userId).neq("bucket_id", PROTECTED_BUCKET);
  if (ownedError) throw new Error("Storage ownership verification failed: " + ownedError.message);
  for (const object of stillOwned ?? []) remainingObjects.set(object.bucket_id + "/" + object.name, object);

  for (const bucket of USER_BUCKETS) {
    const { data, error } = await storage.select("bucket_id,name").eq("bucket_id", bucket).like("name", userId + "/%");
    if (error) throw new Error("Storage path verification failed in " + bucket + ": " + error.message);
    for (const object of data ?? []) remainingObjects.set(object.bucket_id + "/" + object.name, object);
  }

  for (let offset = 0; offset < removedObjects.length; offset += 100) {
    const batch = removedObjects.slice(offset, offset + 100);
    const names = [...new Set(batch.map((object) => object.name))];
    for (const bucket of [...new Set(batch.map((object) => object.bucket_id))]) {
      const { data, error } = await storage.select("bucket_id,name").eq("bucket_id", bucket).in("name", names);
      if (error) throw new Error("Storage reference verification failed in " + bucket + ": " + error.message);
      for (const object of data ?? []) remainingObjects.set(object.bucket_id + "/" + object.name, object);
    }
  }

  const remaining = results.filter((entry) => entry.count > 0);
  if (remaining.length || remainingObjects.size > 0) {
    throw new Error("Account cleanup verification found remaining records or files.");
  }
  return { tables_checked: results.length, storage_objects_remaining: remainingObjects.size, remaining_records: remaining };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const allowedOrigins = ["https://tizibane-africa-next.onrender.com", "http://localhost:3000"];
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.includes(origin)) return json({ error: "Origin not allowed." }, 403);
    return new Response("ok", { headers: { ...corsHeaders, ...(origin ? { "Access-Control-Allow-Origin": origin } : {}) } });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.includes(origin)) return json({ error: "Origin not allowed." }, 403);
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return json({ error: "Account deletion service is not configured." }, 503, origin);

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token || token === authorization) return json({ error: "Sign in again before managing an account." }, 401, origin);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Your session could not be verified. Please sign in again." }, 401, origin);
    const actor = authData.user;
    const { data: isAdmin, error: adminCheckError } = await userClient.rpc("is_current_platform_admin");
    if (adminCheckError) throw new Error("Could not verify administrator permissions.");

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "list") {
      if (!isAdmin) return json({ error: "Administrator access only." }, 403, origin);
      const accounts: Array<Record<string, unknown>> = [];
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
        if (error) throw new Error("Could not load account list: " + error.message);
        accounts.push(...data.users.map((entry) => ({
          id: entry.id, email: entry.email ?? "", created_at: entry.created_at,
          last_sign_in_at: entry.last_sign_in_at ?? null,
        })));
        if (data.users.length < 100) break;
      }
      const ids = accounts.map((entry) => String(entry.id));
      const { data: profiles, error: profileError } = ids.length
        ? await admin.from("profiles").select("id,display_name,handle").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw new Error("Could not load account profiles: " + profileError.message);
      const protectedChecks = await Promise.all(ids.map(async (id) => {
        const { data, error } = await admin.rpc("is_platform_admin_account", { p_user_id: id });
        if (error) throw new Error("Could not verify protected administrator accounts.");
        return [id, Boolean(data)] as const;
      }));
      const protectedSet = new Set(protectedChecks.filter((entry) => entry[1]).map((entry) => entry[0]));
      const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
      return json({ accounts: accounts.map((entry) => ({
        ...entry,
        display_name: profileMap.get(String(entry.id))?.display_name ?? "",
        handle: profileMap.get(String(entry.id))?.handle ?? "",
        protected: protectedSet.has(String(entry.id)),
      })) }, 200, origin);
    }

    if (action !== "delete") return json({ error: "Choose a valid account action." }, 400, origin);
    const targetId = body?.targetUserId;
    const confirmation = String(body?.confirmation ?? "");
    const confirmedEmail = String(body?.confirmedEmail ?? "").trim().toLowerCase();
    if (!isUuid(targetId)) return json({ error: "Choose a valid account." }, 400, origin);
    if (targetId !== actor.id && !isAdmin) return json({ error: "You are not authorized to delete another member's account." }, 403, origin);
    if (confirmation !== "DELETE") return json({ error: "Type DELETE to confirm this permanent action." }, 400, origin);

    const { data: targetResult, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !targetResult.user) return json({ error: "That account could not be found." }, 404, origin);
    const target = targetResult.user;
    if ((target.email ?? "").toLowerCase() !== confirmedEmail) return json({ error: "The email confirmation does not match this account." }, 400, origin);

    const { data: protectedAccount, error: protectedError } = await admin.rpc("is_platform_admin_account", { p_user_id: targetId });
    if (protectedError) throw new Error("Could not verify whether the target account is protected.");
    if (protectedAccount) return json({ error: "Platform administrator accounts are protected and cannot be deleted here." }, 403, origin);

    const files = await removeOwnedFiles(admin, targetId);
    const { data: cleanupReport, error: cleanupError } = await admin.rpc("delete_account_profile_data", { p_user_id: targetId });
    if (cleanupError) throw new Error("Storage files were cleaned, but database cleanup did not complete: " + cleanupError.message);

    // Verify every data table and user-owned Storage object before removing Auth.
    // This keeps the Auth account available for a safe retry if verification fails.
    const verification = await verifyNoRemainingData(admin, targetId, files.objects);
    const { error: deleteError } = await admin.auth.admin.deleteUser(targetId);
    if (deleteError) {
      return json({ error: "The profile and member data were cleaned, but Auth deletion failed. Retry this same deletion to finish safely.", partial: true, files: { removed: files.removed, buckets: files.buckets }, database: cleanupReport }, 500, origin);
    }

    const { data: authStillExists, error: authVerifyError } = await admin.auth.admin.getUserById(targetId);
    if (!authVerifyError && authStillExists?.user) throw new Error("Auth verification found the account still exists.");
    if (authVerifyError && (authVerifyError as { status?: number }).status !== 404) {
      throw new Error("Could not verify Auth deletion: " + authVerifyError.message);
    }
    return json({
      success: true,
      message: "Account permanently deleted and cleanup verified.",
      report: { auth_user_deleted: true, files_removed: files.removed, storage_buckets: files.buckets, database: cleanupReport, verification },
    }, 200, origin);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Account deletion failed. No success was reported." }, 500, origin);
  }
});
