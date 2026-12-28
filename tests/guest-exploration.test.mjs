import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("the cover offers a working Explore as Guest entry point", () => {
  const welcome = read("src/components/welcome-actions.tsx");
  const landing = read("src/app/page.tsx");
  assert.match(welcome, /Explore as Guest/);
  assert.match(welcome, /href="\/explore"/);
  assert.match(landing, /href="\/explore\/spotlight"/);
  assert.match(landing, /href: "\/explore\/people"/);
  assert.match(landing, /href: "\/explore\/groups"/);
  assert.match(landing, /href: "\/explore\/funzone"/);
  assert.match(landing, /href: "\/signup"/);
});

test("guest routes are separate from protected member routes", () => {
  assert.ok(existsSync(resolve(root, "src/app/explore/page.tsx")));
  assert.ok(existsSync(resolve(root, "src/app/explore/[section]/page.tsx")));
  for (const path of [
    "src/app/home/page.tsx",
    "src/app/home/messages/page.tsx",
    "src/app/home/settings/page.tsx",
    "src/app/home/groups/page.tsx",
    "src/app/home/events/page.tsx",
  ]) assert.match(read(path), /if\s*\(!user\)\s*redirect\("\/login"\)/, path + " must remain protected");
});

test("guest routes require a short-lived signed scope cookie", () => {
  const middleware = read("middleware.ts");
  const issuer = read("src/app/api/guest-session/route.ts");
  assert.match(middleware, /GUEST_SESSION_SECRET/);
  assert.match(middleware, /crypto\.subtle\.verify/);
  assert.match(middleware, /\/api\/guest-session/);
  assert.match(issuer, /SESSION_SECONDS = 30 \* 60/);
  assert.match(issuer, /httpOnly:\s*true/);
  assert.match(issuer, /ALLOWED_SECTIONS/);
});

test("guest client never restores or persists a member session", () => {
  const source = read("src/lib/supabase/guest.ts");
  assert.match(source, /persistSession:\s*false/);
  assert.match(source, /autoRefreshToken:\s*false/);
  assert.match(source, /detectSessionInUrl:\s*false/);
  assert.doesNotMatch(source, /service_role|secret key/i);
});

test("guest pages read only the explicitly public content sets", () => {
  const source = read("src/components/guest-explore.tsx");
  for (const table of ["profiles", "groups", "events", "premium_products", "spotlight_company_reviews", "spotlight_submissions"]) {
    assert.match(source, new RegExp('from\\("' + table + '"\\)'));
  }
  for (const forbidden of ["posts", "comments", "messages", "friendships", "group_members", "event_attendance", "notifications"]) {
    assert.doesNotMatch(source, new RegExp('from\\("' + forbidden + '"\\)'));
  }
  assert.doesNotMatch(source, /\.(insert|update|upsert|delete)\s*\(/);
  assert.match(source, /Create an account to/);
  assert.match(source, /GUEST PREVIEW/);
});

test("guest RLS migration grants read-only, column-scoped public access", () => {
  const sql = read("supabase/migrations/20261228150000_guest_exploration_read_only.sql");
  for (const table of ["profiles", "groups", "events", "premium_products"]) {
    assert.match(sql, new RegExp("create policy " + table + "_guest_public_read"));
    assert.match(sql, new RegExp("on public\\." + table + " for select to anon"));
    assert.match(sql, new RegExp("grant select \\([\\s\\S]*?on table public\\." + table + " to anon"));
  }
  assert.doesNotMatch(sql, /grant\s+(?:insert|update|delete|all)[\s\S]*?to\s+anon/i);
  assert.match(sql, /visibility::text = 'public'/);
  assert.match(sql, /is_public = true/);
  assert.match(sql, /status = 'published'/);
  assert.doesNotMatch(sql, /payment_status\s*=\s*'paid'/);
  assert.match(sql, /status = 'published'/);
  assert.doesNotMatch(sql, /public\.(posts|comments|messages|friendships|group_members|event_attendance)/);
});


test("guest exploration cards expose all five sections with TIZIBANE theme styling", () => {
  const component = read("src/components/guest-explore.tsx");
  const styles = read("src/components/guest-explore.module.css");
  for (const section of ["spotlight", "people", "business", "groups", "funzone"]) {
    assert.match(component, new RegExp('slug: "' + section + '"'));
    assert.match(component, new RegExp('href={"/explore/" \\+ item.slug}'));
  }
  assert.match(component, /sectionIcon/);
  assert.match(component, /Explore section/);
  assert.match(styles, /--guest-accent:#59327f/);
  assert.match(styles, /data-theme="dark"/);
  assert.match(styles, /focus-visible/);
  assert.match(styles, /prefers-reduced-motion/);
});
