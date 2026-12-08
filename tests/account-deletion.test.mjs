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


test("admin account controls stay compact, readable and aligned with the Light/Dark references", async () => {
  const styles = await readFile("src/components/account-deletion.module.css", "utf8");
  const reference = await readFile("src/app/reference-layout.css", "utf8");
  const theme = await readFile("src/app/liquid-glass-theme.css", "utf8");
  const page = await readFile("src/app/home/premium/admin/accounts/page.tsx", "utf8");
  assert.match(styles, /\.managerHeader p[\s\S]*color: #51465d/);
  assert.match(styles, /\.accountCopy strong[\s\S]*color: #302638/);
  assert.match(styles, /\.accountCopy span[\s\S]*color: #51465d/);
  assert.match(styles, /\.secondaryButton[\s\S]*min-height: 36px/);
  assert.match(styles, /\.dangerSmall[\s\S]*min-height: 34px/);
  assert.match(styles, /\.dangerButton[\s\S]*min-height: 42px/);
  assert.equal((styles.match(/@media\s*\(max-width:\s*600px\)/g) ?? []).length, 1, "account manager mobile overrides must be consolidated");
  assert.match(styles, /:global\(body \.app-layout\) \.manager :is\(\.dangerButton, \.dangerSmall, \.secondaryButton\)/);
  assert.match(reference, /Compact, quiet sidebar navigation follows the supplied vertical references/);
  assert.match(reference, /color: #5d5067 !important/);
  assert.match(reference, /color: #e2d7eb !important/);
  assert.match(reference, /min-height: 42px;[\s\S]*margin: 12px 0 14px/);
  assert.match(theme, /saturate\\(163%\\)/);
  assert.match(theme, /saturate\\(189%\\)/);
  assert.match(theme, /30% saturation lift/);
  assert.match(page, /admin-accounts-page/);
});
