import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("guest sessions are anonymous, destination-bound and expire after two hours", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /auth\.jwt\(\)\s*->>\s*'is_anonymous'/);
  assert.match(sql, /destination in \('spotlight', 'explore', 'business', 'groups', 'funzone'\)/);
  assert.match(sql, /interval '2 hours'/);
  assert.match(sql, /on conflict \(user_id\) do update[\s\S]*?where private\.guest_access_sessions\.expires_at <= pg_catalog\.now\(\)/);
});

test("anonymous users cannot query or mutate public tables or Storage directly", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /as restrictive for all to authenticated using/);
  assert.match(sql, /auth\.jwt\(\)\s*->>\s*''is_anonymous''/);
  assert.match(sql, /create policy guest_access_member_only on storage\.objects[\s\S]*?as restrictive for all to authenticated/);
});

test("guest read RPCs expose only approved public content and omit member actions", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /r\.status = 'published'/);
  assert.match(sql, /s\.status = 'approved'/);
  assert.match(sql, /p\.status = 'published'[\s\S]*?p\.payment_status = 'paid'/);
  assert.match(sql, /g\.visibility = 'public'/);
  assert.match(sql, /e\.is_public = true[\s\S]*?e\.ends_at >= pg_catalog\.now\(\)/);
  assert.match(sql, /p\.visibility = 'public'/);
  assert.match(sql, /u\.deleted_at is null/);
  assert.match(sql, /u\.banned_until is null/);
  assert.match(sql, /revoke all on table private\.guest_access_sessions from public, anon, authenticated/);
});

test("the guest middleware permits only the selected GET destination and blocks APIs and POST actions", async () => {
  const middleware = await read("../src/lib/supabase/middleware.ts");
  for (const route of ["/home/connect", "/home/people", "/home/premium", "/home/groups", "/home/events"]) {
    assert.ok(middleware.includes(route), `missing guest route ${route}`);
  }
  assert.match(middleware, /pathname\.startsWith\("\/api\/"\)/);
  assert.match(middleware, /request\.method !== "GET" && request\.method !== "HEAD"/);
  assert.match(middleware, /guest_session_allows/);
  assert.match(middleware, /hasSupabaseAuthCookie/);
  assert.match(middleware, /sb-\.\+-auth-token/);
  assert.match(middleware, /pathname\.startsWith\("\/spotlight\/"\)/);
});

test("each existing destination renders a guest-only view before member queries", async () => {
  const destinations = [
    ["../src/app/home/connect/page.tsx", "spotlight"],
    ["../src/app/home/people/page.tsx", "explore"],
    ["../src/app/home/premium/page.tsx", "business"],
    ["../src/app/home/groups/page.tsx", "groups"],
    ["../src/app/home/events/page.tsx", "funzone"],
  ];
  for (const [path, destination] of destinations) {
    const page = await read(path);
    assert.match(page, /user\.is_anonymous/);
    assert.ok(page.includes(`destination="${destination}"`), `wrong guest destination in ${path}`);
    assert.match(page, /force-dynamic/);
  }
});

test("guest pages are read-only and lead to the existing registration and login routes", async () => {
  const component = await read("../src/components/guest-destination.tsx");
  const register = await read("../src/app/guest/register/page.tsx");
  assert.match(component, /href="\/signup"/);
  assert.match(component, /href="\/login"/);
  assert.match(component, /READ-ONLY GUEST PREVIEW/);
  assert.match(component, /Guest access is limited to this destination/);
  assert.match(register, /href="\/signup"/);
  assert.match(register, /href="\/login"/);
  assert.match(register, /This area is reserved for TIZIBANE members/);
  assert.match(register, /Please complete the security check/);
});

test("the service-role account-management Edge Function rejects anonymous identities", async () => {
  const edgeFunction = await read("../supabase/functions/account-management/index.ts");
  assert.match(edgeFunction, /authData\.user\.is_anonymous/);
  assert.match(edgeFunction, /Guest sessions cannot use account management/);
});

test("guest registration closes the temporary anonymous session before the existing signup flow", async () => {
  const authActions = await read("../src/app/auth-actions.ts");
  const guestClose = authActions.indexOf("guest_session_closed_for_registration");
  const signupCall = authActions.indexOf("supabase.auth.signUp({");
  assert.ok(guestClose >= 0 && signupCall > guestClose, "guest session must be closed before creating a permanent account");
  assert.match(authActions, /existingUser\?\.is_anonymous/);
  assert.match(authActions, /supabase\.auth\.signOut\(\)/);
  assert.match(authActions, /supabase\.auth\.signInWithPassword\(/);
});

test("guest entry uses one central destination policy and creates sessions only from explicit POST", async () => {
  const policy = await read("../src/lib/guest-access.ts");
  const startPage = await read("../src/app/guest/start/page.tsx");
  const action = await read("../src/app/guest/start/actions.ts");
  const middleware = await read("../src/lib/supabase/middleware.ts");
  const form = await read("../src/components/guest-start-form.tsx");
  const expected = {
    spotlight: "/home/connect",
    explore: "/home/people",
    business: "/home/premium",
    groups: "/home/groups",
    funzone: "/home/events",
  };
  for (const [destination, route] of Object.entries(expected)) {
    assert.match(policy, new RegExp(`${destination}:\\s*\\{[\\s\\S]*?route: "${route}"`));
  }
  assert.match(policy, /GUEST_ROUTE_DESTINATIONS/);
  assert.match(startPage, /GUEST_DESTINATIONS/);
  assert.doesNotMatch(startPage, /signInAnonymously/);
  assert.match(startPage, /GuestStartForm/);
  assert.match(startPage, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
  assert.match(startPage, /A GET request never creates an anonymous user/);
  assert.match(action, /signInAnonymously\(\)/);
  assert.match(action, /captchaToken/);
  assert.match(action, /create_guest_access_session/);
  assert.match(action, /boundDestination !== destination/);
  assert.match(action, /!user\.is_anonymous/);
  assert.match(middleware, /GUEST_ROUTE_DESTINATIONS\[pathname\]/);
  assert.match(form, /challenges\.cloudflare\.com\/turnstile/);
  assert.match(form, /name="captchaToken"/);
  assert.match(form, /disabled=\{Boolean\(siteKey\) && !captchaToken\}/);
  assert.doesNotMatch(action, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
});

test("guest projections do not expose seller contact details or private moderation fields", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.doesNotMatch(sql, /whatsapp_number|contact_email|admin_note|reviewed_by|organizer_id/);
});

test("guest Spotlight links are restricted to safe HTTP(S) destinations", async () => {
  const component = await read("../src/components/guest-destination.tsx");
  assert.match(component, /function safeExternalUrl/);
  assert.match(component, /parsed\.protocol === "https:" \|\| parsed\.protocol === "http:"/);
  assert.match(component, /const avatarColor = \/\^#\[0-9a-f\]\{3,8\}\$\/i/);
});


test("anonymous roles cannot mutate app or Storage tables, and guest RLS covers Storage metadata", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE INSERT \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE UPDATE \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /n\.nspname in \('public', 'storage'\)/);
  assert.match(sql, /REVOKE SELECT ON storage\.buckets, storage\.buckets_analytics FROM anon/);
  assert.match(sql, /guest_access_member_only on %I\.%I/);
});

test("anonymous table privileges are limited to approved public Spotlight columns", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  const officialPage = await read("../src/app/spotlight/official/[id]/page.tsx");
  const communityPage = await read("../src/app/spotlight/[id]/page.tsx");
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE SELECT \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE INSERT \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE UPDATE \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /GRANT SELECT ON storage\.objects TO anon/);
  assert.match(sql, /GRANT SELECT \(id, category, title, public_url, note, image_paths, created_at, status\)/);
  assert.match(sql, /REVOKE SELECT ON storage\.buckets, storage\.buckets_analytics FROM anon/);
  assert.match(officialPage, /select\("id,title,category,body,image_paths"\)/);
  assert.match(officialPage, /eq\("status", "published"\)/);
  assert.match(officialPage, /expires_at/);
  assert.match(communityPage, /select\("id,category,title,public_url,note,image_paths,created_at"\)/);
  assert.match(communityPage, /eq\("status", "approved"\)/);
});

test("member unread-count view cannot expose data to anonymous identities", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /CREATE OR REPLACE VIEW public\.conversation_unread_counts/);
  assert.match(sql, /auth\.jwt\(\) ->> 'is_anonymous'/);
  assert.match(sql, /REVOKE SELECT ON public\.conversation_unread_counts FROM anon/);
});

test("owner-executed member aggregate views return no rows to anonymous identities", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  for (const view of ["conversation_unread_counts", "group_member_counts", "profile_social_counts"]) {
    assert.match(sql, new RegExp(`CREATE OR REPLACE VIEW public\\.${view}`));
    assert.match(sql, new RegExp(`REVOKE SELECT ON public\\.${view} FROM anon`));
  }
  assert.equal((sql.match(/auth\\.jwt\\(\\) ->> 'is_anonymous'/g) || []).length >= 3, true);
});
