import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("guest sessions use an anonymous identity, a community-wide scope and a two-hour expiry", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  const policy = await read("../src/lib/guest-access.ts");
  assert.match(sql, /auth\.jwt\(\)\s*->>\s*'is_anonymous'/);
  assert.match(sql, /destination in \('community', 'spotlight', 'explore', 'business', 'groups', 'funzone'\)/);
  assert.match(sql, /s\.destination = 'community'[\s\S]*?p_destination in \('spotlight', 'explore', 'business', 'groups', 'funzone'\)/);
  assert.match(sql, /interval '2 hours'/);
  assert.match(sql, /on conflict \(user_id\) do update[\s\S]*?where private\.guest_access_sessions\.expires_at <= pg_catalog\.now\(\)/);
  assert.match(policy, /community:\s*\{[\s\S]*?route: "\/home"/);
});

test("anonymous identities receive restrictive RLS across every app and Storage table", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /as restrictive for all to authenticated using/);
  assert.match(sql, /n\.nspname in \('public', 'storage'\)/);
  assert.match(sql, /create policy guest_access_member_only on %I\.%I/);
  assert.match(sql, /revoke all on table private\.guest_access_sessions from public, anon, authenticated/);
});

test("guest read RPCs expose only approved public content", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  assert.match(sql, /r\.status = 'published'/);
  assert.match(sql, /s\.status = 'approved'/);
  assert.match(sql, /p\.status = 'published'[\s\S]*?p\.payment_status = 'paid'/);
  assert.match(sql, /g\.visibility = 'public'/);
  assert.match(sql, /e\.is_public = true[\s\S]*?e\.ends_at >= pg_catalog\.now\(\)/);
  assert.match(sql, /e\.group_id is null[\s\S]*?g\.visibility = 'public'/);
  assert.match(sql, /p\.visibility = 'public'/);
  assert.match(sql, /u\.deleted_at is null/);
  assert.match(sql, /u\.banned_until is null/);
});

test("guest middleware permits only approved GET routes and blocks APIs and POST actions", async () => {
  const middleware = await read("../src/lib/supabase/middleware.ts");
  const routePolicy = await read("../src/lib/guest-access.ts");
  assert.match(routePolicy, /"\/home": "community"/);
  assert.match(middleware, /GUEST_ROUTE_DESTINATIONS\[pathname\]/);
  assert.match(middleware, /pathname === "\/api"/);
  assert.match(middleware, /pathname === "\/home"/);
  assert.match(middleware, /pathname === "\/spotlight"/);
  assert.match(middleware, /pathname\.startsWith\("\/api\/"\)/);
  assert.match(middleware, /request\.method !== "GET" && request\.method !== "HEAD"/);
  assert.match(middleware, /guest_session_allows/);
  assert.match(middleware, /hasSupabaseAuthCookie/);
  assert.match(middleware, /isProtectedPath/);
  assert.match(middleware, /claimsError \|\| !claimData\?\.claims/);
  assert.match(middleware, /sb-\.\+-auth-token/);
});

test("each public destination renders its safe guest projection before member queries", async () => {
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

test("guest overview and destination pages let visitors move between public sections", async () => {
  const component = await read("../src/components/guest-destination.tsx");
  const home = await read("../src/app/home/page.tsx");
  const css = await read("../src/components/guest-destination.module.css");
  assert.match(home, /user\.is_anonymous\) return <GuestCommunityHub \/>/);
  assert.match(component, /export function GuestCommunityHub/);
  assert.match(component, /GuestSectionNavigation/);
  assert.match(component, /href="\/home"/);
  assert.match(component, /href={config\.route}/);
  assert.match(component, /READ-ONLY GUEST PREVIEW/);
  assert.match(css, /\.sectionNav/);
  assert.match(css, /\.destinationGrid/);
});

test("guest pages remain read-only and lead to existing registration and login routes", async () => {
  const component = await read("../src/components/guest-destination.tsx");
  const register = await read("../src/app/guest/register/page.tsx");
  assert.match(component, /href="\/signup"/);
  assert.match(component, /href="\/login"/);
  assert.match(component, /Member features remain protected/);
  assert.match(register, /href="\/signup"/);
  assert.match(register, /href="\/login"/);
  assert.match(register, /Continue exploring as guest/);
  assert.match(register, /This area is reserved for TIZIBANE members/);
  assert.match(register, /Please complete the security check/);
});

test("the TIZIBANE cover provides an Explore as Guest entry", async () => {
  const welcome = await read("../src/components/welcome-actions.tsx");
  const start = await read("../src/app/guest/start/page.tsx");
  assert.match(welcome, /Explore as Guest/);
  assert.match(welcome, /\/guest\/start\?destination=community/);
  assert.match(start, /A GET request never creates an identity|GET request never creates an identity/);
  assert.match(start, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
  assert.match(start, /read-only|read.only/i);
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
  assert.match(authActions, /if \(guestSessionCheckFailed\)/);
});

test("guest entry creates a community session only after an explicit POST and CAPTCHA in production", async () => {
  const policy = await read("../src/lib/guest-access.ts");
  const startPage = await read("../src/app/guest/start/page.tsx");
  const action = await read("../src/app/guest/start/actions.ts");
  const middleware = await read("../src/lib/supabase/middleware.ts");
  const form = await read("../src/components/guest-start-form.tsx");
  assert.match(policy, /GUEST_ENTRY_DESTINATIONS/);
  assert.match(policy, /GUEST_ROUTE_DESTINATIONS/);
  assert.match(startPage, /GuestStartForm/);
  assert.match(startPage, /NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
  assert.match(action, /signInAnonymously\(\)/);
  assert.match(action, /captchaToken/);
  assert.match(action, /NODE_ENV === "production"/);
  assert.match(action, /p_destination: "community"/);
  assert.match(action, /boundDestination !== "community"/);
  assert.match(action, /!user\.is_anonymous/);
  assert.match(middleware, /GUEST_ROUTE_DESTINATIONS\[pathname\]/);
  assert.match(form, /challenges\.cloudflare\.com\/turnstile/);
  assert.match(form, /name="captchaToken"/);
  assert.doesNotMatch(action, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
});

test("guest projections omit private identifiers, contact details and moderation fields", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  const start = sql.indexOf("create or replace function private.guest_read_spotlight");
  const end = sql.indexOf("revoke all on function private.guest_read_spotlight", start);
  assert.ok(start >= 0 && end > start, "guest read projection block must exist");
  const projections = sql.slice(start, end);
  assert.doesNotMatch(projections, /user_id|created_by|admin_note|reviewed_by|contact_email|whatsapp_number|organizer_id/);
  assert.match(projections, /limit 40|limit 48/);
});

test("guest Spotlight links are restricted to safe HTTP(S) destinations", async () => {
  const component = await read("../src/components/guest-destination.tsx");
  assert.match(component, /function safeExternalUrl/);
  assert.match(component, /parsed\.protocol === "https:" \|\| parsed\.protocol === "http:"/);
  assert.match(component, /const avatarColor = \/\^#\[0-9a-f\]\{3,8\}\$\/i/);
});

test("anonymous roles receive only safe public Spotlight columns and approved artwork reads", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  const officialPage = await read("../src/app/spotlight/official/[id]/page.tsx");
  const communityPage = await read("../src/app/spotlight/[id]/page.tsx");
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE SELECT \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE INSERT \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /REVOKE UPDATE \(%s\) ON TABLE %I\.%I FROM anon/);
  assert.match(sql, /GRANT SELECT \(id, title, category, body, image_paths, status, expires_at\)/);
  assert.match(sql, /GRANT SELECT \(id, category, title, public_url, note, image_paths, created_at, status\)/);
  assert.match(sql, /GRANT SELECT ON storage\.objects TO anon/);
  assert.match(officialPage, /select\("id,title,category,body,image_paths"\)/);
  assert.match(officialPage, /eq\("status", "published"\)/);
  assert.match(officialPage, /expires_at/);
  assert.match(communityPage, /select\("id,category,title,public_url,note,image_paths,created_at"\)/);
  assert.match(communityPage, /eq\("status", "approved"\)/);
});

test("member-only aggregate views return no rows to anonymous identities", async () => {
  const sql = await read("../supabase/migrations/20261217140000_route_bound_guest_access.sql");
  for (const view of ["conversation_unread_counts", "group_member_counts", "profile_social_counts"]) {
    assert.match(sql, new RegExp(`CREATE OR REPLACE VIEW public\\.${view} WITH \\(security_invoker = true\\) AS`, "i"));
    assert.match(sql, new RegExp(`CREATE OR REPLACE VIEW public\\.${view}`));
    assert.match(sql, new RegExp(`REVOKE SELECT ON public\\.${view} FROM anon`));
  }
  assert.ok(sql.split("auth.jwt() ->> 'is_anonymous'").length - 1 >= 3);
});
