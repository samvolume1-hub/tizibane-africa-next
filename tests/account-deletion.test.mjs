import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("account deletion database routine explicitly cleans non-cascading member records and protects administrators", async () => {
  const migration = await readFile("supabase/migrations/20261202151809_secure_account_deletion.sql", "utf8");
  for (const table of ["member_discovery_preferences", "spotlight_submissions", "web_push_subscriptions", "community_activity", "announcement_comments", "announcement_reactions", "community_announcements", "premium_products", "ad_campaigns"]) {
    assert.match(migration, new RegExp("delete from public\\." + table + "\\b"));
  }
  assert.match(migration, /private\.is_platform_admin\(p_user_id\)/);
  assert.match(migration, /delete from public\.profiles where id = p_user_id/);
  assert.match(migration, /grant execute on function public\.delete_account_profile_data\(uuid\) to service_role/);
  assert.match(migration, /revoke all on function public\.delete_account_profile_data\(uuid\) from public, anon, authenticated/);
  assert.match(migration, /private\.has_active_auth_user/);
  assert.match(migration, /delete from auth\.sessions where user_id = p_user_id/);
  assert.match(migration, /auth\.jwt\(\) ->> 'session_id'/);
  assert.match(migration, /private\.has_active_profile/);
  assert.match(migration, /create policy profile_create[\s\S]*private\.has_active_auth_user/);
});

test("account management Edge Function authenticates callers and authorizes administrator-led deletion server-side", async () => {
  const fn = await readFile("supabase/functions/account-management/index.ts", "utf8");
  assert.match(fn, /createSupabaseContext\(req, \{ auth: "user" \}\)/);
  assert.match(fn, /auth\.getUser\(\)/);
  assert.match(fn, /rpc\("is_current_platform_admin"\)/);
  assert.match(fn, /targetId !== actor\.id && !isAdmin/);
  assert.match(fn, /rpc\("is_platform_admin_account"/);
  assert.match(fn, /Platform administrator accounts are protected/);
  assert.match(fn, /auth\.admin\.deleteUser\(targetId\)/);
  assert.match(fn, /countAccountDataRecords\(admin, targetId\)/);
  assert.match(fn, /related_records_removed: relatedRecordsBeforeDeletion/);
});
test("account deletion removes user-owned storage before database and Auth cleanup, never official Spotlight files", async () => {
  const fn = await readFile("supabase/functions/account-management/index.ts", "utf8");
  assert.match(fn, /removeOwnedFiles\(admin, targetId\)/);
  assert.ok(fn.indexOf("const files = await removeOwnedFiles") < fn.indexOf("rpc(\"delete_account_profile_data\""));
  assert.ok(fn.indexOf("rpc(\"delete_account_profile_data\"") < fn.indexOf("verifyNoRemainingData(admin, targetId, files.objects)"));
  assert.ok(fn.indexOf("verifyNoRemainingData(admin, targetId, files.objects)") < fn.indexOf("auth.admin.deleteUser(targetId)"));
  assert.match(fn, /rpc\("list_account_storage_objects"/);
  assert.doesNotMatch(fn, /schema\("storage"\)/);
});

test("Settings exposes self-deletion and a separate admin account manager without changing locked pages", async () => {
  const settings = await readFile("src/app/home/settings/page.tsx", "utf8");
  const panel = await readFile("src/components/account-deletion-panel.tsx", "utf8");
  const manager = await readFile("src/components/admin-account-manager.tsx", "utf8");
  const adminPage = await readFile("src/app/home/premium/admin/accounts/page.tsx", "utf8");
  assert.match(settings, /AccountDeletionPanel/);
  assert.match(settings, /\/home\/premium\/admin\/accounts/);
  assert.match(panel, /Permanently delete my account/);
  assert.match(panel, /typedWord !== "DELETE"/);
  assert.match(manager, /Confirm permanent deletion/);
  assert.match(manager, /Reason for administrator deletion/);
  assert.match(manager, /reason\.trim\(\)/);
  assert.match(manager, /reason,\s*\}/);
  assert.match(manager, /Protected administrator/);
  assert.match(adminPage, /is_current_platform_admin/);
  assert.match(adminPage, /AdminAccountManager/);
});

test("account Storage inventory is restricted to member buckets and service-role execution", async () => {
  const migration = await readFile("supabase/migrations/20261202152953_account_storage_inventory_rpc.sql", "utf8");
  assert.match(migration, /o\.bucket_id in \('community-photos', 'premium-marketplace'\)/);
  assert.doesNotMatch(migration, /spotlight-official/);
  assert.match(migration, /o\.owner_id::text = p_user_id::text/);
  assert.match(migration, /o\.owner_id is null or o\.owner_id::text = p_user_id::text/);
  assert.match(migration, /o\.name like p_user_id::text \|\| '\/%'/);
  assert.match(migration, /jsonb_to_recordset\(p_referenced_paths\)/);
  assert.match(migration, /revoke all on function public\.list_account_storage_objects\(uuid, jsonb\) from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.list_account_storage_objects\(uuid, jsonb\) to service_role/);
});


test("deletion recovery is durable, service-role-only and audited without storing member PII", async () => {
  const migration = await readFile("supabase/migrations/20261202170000_account_deletion_jobs_and_audit.sql", "utf8");
  assert.match(migration, /private\.account_deletion_jobs/);
  assert.match(migration, /private\.account_deletion_audit/);
  assert.match(migration, /account_deletion_jobs_one_active_per_target_idx/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on private\.account_deletion_jobs from public, anon, authenticated/);
  assert.match(migration, /revoke update, delete, truncate on private\.account_deletion_audit from service_role/);
  assert.match(migration, /begin_account_deletion_job/);
  assert.match(migration, /update_account_deletion_job/);
  assert.match(migration, /v_job\.stage,[\s\S]*jsonb_build_object/);
  assert.match(migration, /retryable_error/);
  assert.match(migration, /grant execute on function public\.begin_account_deletion_job[\s\S]*to service_role/);
  assert.match(migration, /grant execute on function public\.update_account_deletion_job[\s\S]*to service_role/);
  assert.match(migration, /alter column reporter_id drop not null/);
  assert.match(migration, /create or replace function private\.has_active_auth_user/);
  assert.match(migration, /account_deletion_jobs j[\s\S]*status in \('queued', 'running', 'retryable_error'\)/);
  assert.match(migration, /revoke_account_sessions/);
  assert.match(migration, /reconcile_deleted_account_jobs/);
  assert.match(migration, /reconciled_after_auth_deletion/);
  assert.match(migration, /not exists \(select 1 from auth\.users u where u\.id = j\.target_user_id\)/);
  assert.match(migration, /on delete set null/);
});

test("deletion removes orphaned cross-member references without erasing shared conversation counters", async () => {
  const migration = await readFile("supabase/migrations/20261202170100_account_deletion_reference_cleanup.sql", "utf8");
  assert.match(migration, /community_activity a[\s\S]*target_type = 'post'/);
  assert.match(migration, /notifications n[\s\S]*actor_id = old\.id[\s\S]*subject_id = old\.id[\s\S]*message_id/);
  assert.match(migration, /f\.requester_id = old\.id or f\.recipient_id = old\.id/);
  assert.match(migration, /c\.created_by = old\.id[\s\S]*g\.owner_id = old\.id/);
  assert.match(migration, /f\.requester_id = old\.id or f\.recipient_id = old\.id/);
  assert.match(migration, /c\.created_by = old\.id[\s\S]*g\.owner_id = old\.id/);
  assert.match(migration, /conversation_unread_counts u[\s\S]*c\.created_by = old\.id/);
  assert.match(migration, /g\.owner_id = old\.id/);
  assert.match(migration, /before delete on public\.profiles/);
  assert.doesNotMatch(migration, /delete from public\.conversation_unread_counts[\s\S]*where[\s\S]*unread_count/);
});

test("deletion orchestration records each stage and requires fresh self-service authentication", async () => {
  const fn = await readFile("supabase/functions/account-management/index.ts", "utf8");
  assert.match(fn, /reconcile_deleted_account_jobs/);
  assert.match(fn, /begin_account_deletion_job/);
  assert.match(fn, /revoke_account_sessions/);
  assert.match(fn, /p_stage: "revoked"/);
  assert.match(fn, /p_stage: "storage_cleaned"/);
  assert.match(fn, /p_stage: "database_cleaned"/);
  assert.match(fn, /p_stage: "verified"/);
  assert.match(fn, /p_stage: "completed"/);
  assert.match(fn, /p_status: "retryable_error"/);
  assert.match(fn, /auth_time/);
  assert.match(fn, /Date\.now\(\) \/ 1000 - authTime > 600/);
  assert.match(fn, /page <= 100/);
  assert.match(fn, /data\.users\.length < 1000/);
  assert.match(fn, /safe pagination limit/);
});


test("administrator audit history is exposed only through a protected service-role RPC", async () => {
  const migration = await readFile("supabase/migrations/20261202170200_account_deletion_audit_reader.sql", "utf8");
  const fn = await readFile("supabase/functions/account-management/index.ts", "utf8");
  const manager = await readFile("src/components/admin-account-manager.tsx", "utf8");
  assert.match(migration, /private\.account_deletion_audit/);
  assert.match(migration, /limit least\(greatest\(coalesce\(p_limit, 50\), 1\), 100\)/);
  assert.match(migration, /revoke all on function public\.get_account_deletion_audit\(integer\) from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.get_account_deletion_audit\(integer\) to service_role/);
  assert.match(fn, /if \(action === "audit"\)[\s\S]*if \(!isAdmin\)/);
  assert.match(fn, /rpc\("get_account_deletion_audit"/);
  assert.match(manager, /View deletion audit/);
  assert.match(manager, /Protected deletion audit/);
  assert.match(manager, /target_user_id/);
});
