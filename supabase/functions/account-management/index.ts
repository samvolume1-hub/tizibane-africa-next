import { createSupabaseContext } from "npm:@supabase/server@1.10.0";

type AdminClient = any;
const USER_BUCKETS = ["community-photos", "premium-marketplace"];
const ACCOUNT_DATA_CHECKS: Array<[string, string]> = [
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


async function listAccountStorageObjects(
  admin: AdminClient,
  userId: string,
  referencedObjects: Array<{ bucket_id: string; name: string }> = [],
) {
  const { data, error } = await admin.rpc("list_account_storage_objects", {
    p_user_id: userId,
    p_referenced_paths: referencedObjects,
  });
  if (error) throw new Error("Could not inventory account-owned Storage files: " + error.message);
  return (data ?? []) as Array<{ bucket_id: string; name: string }>;
}

async function removeOwnedFiles(admin: AdminClient, userId: string) {
  const referenced = await collectReferencedPaths(admin, userId);
  const referencedObjects = [...referenced.entries()].flatMap(([bucket, paths]) =>
    [...paths].map((name) => ({ bucket_id: bucket, name }))
  );

  // Inventory through a tightly scoped service-role-only RPC. The Storage
  // schema does not need to be exposed through the public Data API.
  const owned = await listAccountStorageObjects(admin, userId, referencedObjects);
  const pathsByBucket = new Map<string, Set<string>>();
  for (const object of owned) {
    if (!USER_BUCKETS.includes(object.bucket_id)) continue;
    if (!pathsByBucket.has(object.bucket_id)) pathsByBucket.set(object.bucket_id, new Set());
    pathsByBucket.get(object.bucket_id)!.add(object.name);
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


async function countAccountDataRecords(admin: AdminClient, userId: string) {
  const entries = await Promise.all(ACCOUNT_DATA_CHECKS.map(async ([table, column]) => {
    const { count, error } = await admin.from(table).select("*", { count: "exact", head: true }).eq(column, userId);
    if (error) throw new Error("Could not inventory account data in " + table + "." + column + ": " + error.message);
    return [table + "." + column, count ?? 0] as const;
  }));
  return Object.fromEntries(entries) as Record<string, number>;
}

async function verifyNoRemainingData(
  admin: AdminClient,
  userId: string,
  removedObjects: Array<{ bucket_id: string; name: string }>,
) {
  const results = await Promise.all(ACCOUNT_DATA_CHECKS.map(async ([table, column]) => {
    const { count, error } = await admin.from(table).select("*", { count: "exact", head: true }).eq(column, userId);
    if (error) throw new Error("Verification failed for " + table + "." + column + ": " + error.message);
    return { table, column, count: count ?? 0 };
  }));

  // Check ownership, UUID-prefixed legacy paths and every file path found in
  // the user's profile/posts/stories/group and marketplace records.
  const remainingObjects = await listAccountStorageObjects(admin, userId, removedObjects);
  const remaining = results.filter((entry) => entry.count > 0);
  if (remaining.length || remainingObjects.length > 0) {
    throw new Error("Account cleanup verification found remaining records or files.");
  }
  return { tables_checked: results.length, storage_objects_remaining: remainingObjects.length, remaining_records: remaining };
}

Deno.serve(async (req: Request) => {
  let activeDeletionJobId: string | null = null;
  let activeAdminClient: AdminClient | null = null;
  const origin = req.headers.get("Origin") ?? "";
  const allowedOrigins = ["https://tizibane-africa-next.onrender.com", "http://localhost:3000"];
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.includes(origin)) return json({ error: "Origin not allowed." }, 403);
    return new Response("ok", { headers: { ...corsHeaders, ...(origin ? { "Access-Control-Allow-Origin": origin } : {}) } });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.includes(origin)) return json({ error: "Origin not allowed." }, 403);

  try {
    const { data: context, error: contextError } = await createSupabaseContext(req, { auth: "user" });
    if (contextError || !context) {
      return json({ error: contextError?.message ?? "Sign in again before managing an account." }, contextError?.status ?? 401, origin);
    }

    const userClient = context.supabase;
    const admin = context.supabaseAdmin as AdminClient;
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "Your session could not be verified. Please sign in again." }, 401, origin);
    const actor = authData.user;
    activeAdminClient = admin;
    const { data: isAdmin, error: adminCheckError } = await userClient.rpc("is_current_platform_admin");
    if (adminCheckError) throw new Error("Could not verify administrator permissions.");

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "audit") {
      if (!isAdmin) return json({ error: "Administrator access only." }, 403, origin);
      const { data: audit, error: auditError } = await admin.rpc("get_account_deletion_audit", { p_limit: 100 });
      if (auditError) throw new Error("Could not load the protected deletion audit history.");
      return json({ audit: Array.isArray(audit) ? audit : [] }, 200, origin);
    }

    if (action === "list") {
      if (!isAdmin) return json({ error: "Administrator access only." }, 403, origin);
      const { error: reconcileError } = await admin.rpc("reconcile_deleted_account_jobs");
      if (reconcileError) throw new Error("Could not reconcile completed deletion jobs before loading accounts.");
      const accounts: Array<Record<string, unknown>> = [];
      for (let page = 1; page <= 100; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error("Could not load account list: " + error.message);
        accounts.push(...data.users.map((entry: { id: string; email?: string; created_at: string; last_sign_in_at?: string | null }) => ({
          id: entry.id, email: entry.email ?? "", created_at: entry.created_at,
          last_sign_in_at: entry.last_sign_in_at ?? null,
        })));
        if (data.users.length < 1000) break;
        if (page === 100) throw new Error("Account list exceeds the safe pagination limit. Narrow the account search before continuing.");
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
      const profileRows = (profiles ?? []) as Array<{ id: string; display_name?: string | null; handle?: string | null }>;
      const profileMap = new Map<string, { display_name?: string | null; handle?: string | null }>(
        profileRows.map((profile) => [profile.id, profile])
      );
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
    if (targetId === actor.id) {
      const { data: sessionData, error: sessionError } = await userClient.auth.getSession();
      if (sessionError || !sessionData.session) return json({ error: "Your session could not be verified. Sign in again before deleting your account." }, 401, origin);
      try {
        const payload = JSON.parse(atob(sessionData.session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        const authTime = Number(payload.auth_time);
        if (!Number.isFinite(authTime) || Date.now() / 1000 - authTime > 600) return json({ error: "For your protection, sign out and sign in again before permanently deleting your account." }, 403, origin);
      } catch { return json({ error: "Your sign-in could not be verified. Sign in again before deleting your account." }, 401, origin); }
    }
    if (confirmation !== "DELETE") return json({ error: "Type DELETE to confirm this permanent action." }, 400, origin);

    const { data: targetResult, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !targetResult.user) return json({ error: "That account could not be found." }, 404, origin);
    const target = targetResult.user;
    if ((target.email ?? "").toLowerCase() !== confirmedEmail) return json({ error: "The email confirmation does not match this account." }, 400, origin);

    const { data: protectedAccount, error: protectedError } = await admin.rpc("is_platform_admin_account", { p_user_id: targetId });
    if (protectedError) throw new Error("Could not verify whether the target account is protected.");
    if (protectedAccount) return json({ error: "Platform administrator accounts are protected and cannot be deleted here." }, 403, origin);

    const requestType = targetId === actor.id ? "self_service" : "administrator";
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 1000) : "";
    const { data: jobId, error: jobError } = await admin.rpc("begin_account_deletion_job", {
      p_target_user_id: targetId, p_requested_by: actor.id, p_request_type: requestType, p_reason: reason,
    });
    if (jobError || typeof jobId !== "string") throw new Error("Could not safely start the deletion job.");
    activeDeletionJobId = jobId;

    const { error: revokeError } = await admin.rpc("revoke_account_sessions", { p_user_id: targetId });
    if (revokeError) throw new Error("Could not revoke the member's active sessions; deletion was stopped.");
    const { error: revokedStageError } = await admin.rpc("update_account_deletion_job", {
      p_job_id: jobId, p_stage: "revoked", p_status: "running",
    });
    if (revokedStageError) throw new Error("Sessions were revoked but deletion progress could not be recorded.");

    const relatedRecordsBeforeDeletion = await countAccountDataRecords(admin, targetId);
    const files = await removeOwnedFiles(admin, targetId);
    const { error: storageStageError } = await admin.rpc("update_account_deletion_job", {
      p_job_id: jobId, p_stage: "storage_cleaned", p_status: "running",
      p_storage_removed: files.removed, p_storage_objects: files.objects,
    });
    if (storageStageError) throw new Error("Storage was cleaned but job progress could not be recorded.");

    const { data: cleanupReport, error: cleanupError } = await admin.rpc("delete_account_profile_data", { p_user_id: targetId });
    if (cleanupError) throw new Error("Storage files were cleaned, but database cleanup did not complete: " + cleanupError.message);
    const { error: databaseStageError } = await admin.rpc("update_account_deletion_job", {
      p_job_id: jobId, p_stage: "database_cleaned", p_status: "running", p_database_report: cleanupReport,
    });
    if (databaseStageError) throw new Error("Database cleanup completed but job progress could not be recorded.");

    // Verify every data table and user-owned Storage object before removing Auth.
    // This keeps the Auth account available for a safe retry if verification fails.
    const verification = await verifyNoRemainingData(admin, targetId, files.objects);
    const { error: verificationStageError } = await admin.rpc("update_account_deletion_job", {
      p_job_id: jobId, p_stage: "verified", p_status: "running", p_verification_report: verification,
    });
    if (verificationStageError) throw new Error("Cleanup verified but verification could not be durably recorded.");

    const { error: deleteError } = await admin.auth.admin.deleteUser(targetId);
    if (deleteError) throw new Error("Profile and member data were cleaned, but Auth deletion failed. Retry this same deletion safely: " + deleteError.message);

    const { data: authStillExists, error: authVerifyError } = await admin.auth.admin.getUserById(targetId);
    if (!authVerifyError && authStillExists?.user) throw new Error("Auth verification found the account still exists.");
    if (authVerifyError && (authVerifyError as { status?: number }).status !== 404) {
      throw new Error("Could not verify Auth deletion: " + authVerifyError.message);
    }
    const { error: completedError } = await admin.rpc("update_account_deletion_job", {
      p_job_id: jobId, p_stage: "completed", p_status: "completed",
    });
    if (completedError) throw new Error("Auth deletion was confirmed, but final job completion could not be recorded.");
    activeDeletionJobId = null;
    return json({
      success: true,
      message: "Account permanently deleted and cleanup verified.",
      report: { auth_user_deleted: true, files_removed: files.removed, storage_buckets: files.buckets, database: cleanupReport, related_records_removed: relatedRecordsBeforeDeletion, verification },
    }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Account deletion failed. No success was reported.";
    if (activeDeletionJobId && activeAdminClient) {
      try {
        await activeAdminClient.rpc("update_account_deletion_job", {
          p_job_id: activeDeletionJobId, p_stage: null, p_status: "retryable_error", p_error: message,
        });
      } catch { /* Keep the original error; retry remains safe because cleanup is idempotent. */ }
    }
    return json({ error: message, retryable: Boolean(activeDeletionJobId), jobId: activeDeletionJobId }, 500, origin);
  }
});
