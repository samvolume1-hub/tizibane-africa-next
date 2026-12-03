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
  const migration = await readFile("supabase/migrations/20261202131353_spotlight_expiry_rls.sql", "utf8");
  assert.match(migration, /to anon[\s\S]*status = 'published'[\s\S]*expires_at is null or expires_at > now\(\)/);
  assert.match(migration, /to authenticated[\s\S]*status = 'published'[\s\S]*expires_at is null or expires_at > now\(\)[\s\S]*private\.is_platform_admin/);
});

test("official Spotlight edits are admin-only and preserve existing image files until replacement is saved", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.ok(updateRoute.length > 0, "PUT update handler exists");
  assert.match(updateRoute, /is_current_platform_admin/);
  assert.match(updateRoute, /maxUpdateBytes/);
  assert.match(updateRoute, /totalBytes > maxUpdateBytes/);
  assert.match(updateRoute, /request\.body\?\.getReader\(\)/);
  assert.match(updateRoute, /oldPaths\.length !== 4/);
  assert.match(updateRoute, /path\.startsWith\(\`\$\{id\}\/\`\)/);
  assert.match(updateRoute, /replace_all_images/);
  assert.match(updateRoute, /image_\$\{index\}/);
  assert.ok(updateRoute.indexOf("storage.from(\"spotlight-official\").upload") < updateRoute.indexOf(".update({"));
  assert.ok(updateRoute.indexOf(".update({") < updateRoute.indexOf("storage.from(\"spotlight-official\").remove(replacedOldPaths)"));
  assert.match(updateRoute, /The existing post and images remain unchanged/);
});

test("Spotlight admin editor supports editing, four image previews, per-image and full-carousel replacement, save and refresh", async () => {
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  assert.match(admin, /SpotlightEditForm/);
  assert.match(editor, /Edit Spotlight/);
  assert.match(editor, /imageUrls\[index\]/);
  assert.match(editor, /image_\$\{index\}/);
  assert.match(editor, /replace_all_images/);
  assert.match(editor, /Save Spotlight changes/);
  assert.match(editor, /Refresh saved content/);
  assert.match(editor, /router\.refresh\(\)/);
  assert.match(editor, /1 MB each/);
});


test("Spotlight edit validation accepts normal numeric headers and ISO calendar dates", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /!\/\^\\d\+\$\/\.test\(contentLength\)/);
  assert.match(updateRoute, /\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(expiryInput\)/);
  assert.match(updateRoute, /Number\(contentLength\) > maxUpdateBytes/);
  assert.match(updateRoute, /totalBytes > maxUpdateBytes/);
});

test("Spotlight edits use optimistic concurrency and canonical record and storage path validation", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /expected_updated_at/);
  assert.match(updateRoute, /\.eq\("updated_at", expectedUpdatedAt\)/);
  assert.match(updateRoute, /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}/);
  assert.match(updateRoute, /new Set\(oldPaths\)\.size !== 4/);
  assert.match(updateRoute, /safePath\.test\(path\)/);
  assert.match(updateRoute, /status: 409/);
});

test("Spotlight image checks validate file endings or declared RIFF size and log failed cleanup", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  assert.match(route, /file\.slice\(-2\)/);
  assert.match(route, /file\.slice\(-8\)/);
  assert.match(route, /declaredSize === file\.size - 8/);
  assert.match(route, /Upload rollback cleanup failed/);
  assert.match(route, /Save rollback cleanup failed/);
  assert.match(route, /Replaced image cleanup failed/);
  assert.match(route, /removeSpotlightPathsWithRetry/);
  assert.match(route, /if \(result\.error\) result = await storage\.remove\(paths\)/);
});

test("Spotlight editor warns before discarding changes and identifies selected replacements", async () => {
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  assert.match(editor, /You have unsaved Spotlight changes/);
  assert.match(editor, /window\.confirm/);
  assert.match(editor, /beforeunload/);
  assert.match(editor, /Replacement selected/);
  assert.match(editor, /expected_updated_at/);
});
