import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("public Spotlight community feed explicitly exposes approved submissions only", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const publicFeedQuery = route.match(/from\("spotlight_submissions"\)[\s\S]*?\.limit\(8\)/)?.[0] ?? "";
  assert.match(publicFeedQuery, /\.eq\("status", "approved"\)/);
});

test("official Spotlight uploads enforce origin, size, file count, MIME signature and admin authorization", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  assert.match(route, /MAX_REQUEST_BYTES/);
  assert.match(route, /request\.body\?\.getReader\(\)/);
  assert.match(route, /totalBytes > MAX_REQUEST_BYTES/);
  assert.match(route, /!origin \|\| new URL\(origin\)\.origin !== new URL\(request\.url\)\.origin/);
  assert.match(route, /is_current_platform_admin/);
  assert.match(route, /imageEntries\.length !== 4 \|\| files\.length !== 4/);
  assert.match(route, /hasValidImageSignature/);
  assert.match(route, /Number\.isFinite\(Date\.parse\(\`\$\{expiryInput\}T00:00:00\.000Z\`\)\)/);
  assert.match(route, /file\.size > MAX_IMAGE_BYTES/);
});

test("official Spotlight upload keeps records draft until all four files are uploaded", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  assert.match(route, /status: "draft", created_by: user\.id/);
  assert.match(route, /update\(\{ image_paths: uploadedPaths, status/);
  assert.ok(route.indexOf("for (const file of files)") < route.indexOf("image_paths: uploadedPaths, status"));
});

test("expired official Spotlight features are hidden by both anonymous and non-admin RLS reads", async () => {
  const migration = await readFile("supabase/migrations/20261202133000_spotlight_expiry_rls.sql", "utf8");
  assert.match(migration, /to anon[\s\S]*status = 'published'[\s\S]*expires_at is null or expires_at > now\(\)/);
  assert.match(migration, /to authenticated[\s\S]*status = 'published'[\s\S]*expires_at is null or expires_at > now\(\)[\s\S]*private\.is_platform_admin/);
});
