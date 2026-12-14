import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getFutureSpotlightExpiryIso, isValidContentLengthHeader } from "../src/lib/spotlight-validation.ts";

test("public Spotlight community feed explicitly exposes approved submissions only", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const publicFeedQuery = route.match(/from\("spotlight_submissions"\)[\s\S]*?\.limit\(8\)/)?.[0] ?? "";
  assert.match(publicFeedQuery, /\.eq\("status", "approved"\)/);
});

test("official Spotlight uploads enforce origin, 1–4 file count, MIME signature and admin authorization", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  assert.match(route, /MAX_REQUEST_BYTES/);
  assert.match(route, /request\.body\?\.getReader\(\)/);
  assert.match(route, /totalBytes > MAX_REQUEST_BYTES/);
  assert.match(route, /isTrustedRequestOrigin\(request, process\.env\.NEXT_PUBLIC_SITE_URL\)/);
  const createRoute = route.slice(route.indexOf("export async function POST"));
  assert.match(createRoute, /isTrustedRequestOrigin\(request, process\.env\.NEXT_PUBLIC_SITE_URL\)/);
  assert.doesNotMatch(createRoute, /new URL\(request\.url\)\.origin/);
  assert.match(route, /is_current_platform_admin/);
  assert.match(route, /imageEntries\.length !== files\.length \|\| files\.length < 1 \|\| files\.length > 4/);
  assert.match(route, /hasValidImageSignature/);
  assert.match(route, /Number\.isFinite\(Date\.parse\(\`\$\{expiryInput\}T00:00:00\.000Z\`\)\)/);
  assert.match(route, /file\.size > MAX_IMAGE_BYTES/);
});

test("official Spotlight upload keeps records draft until every selected image is uploaded", async () => {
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
  assert.match(updateRoute, /oldPaths\.length < 1 \|\| oldPaths\.length > 4/);
  assert.match(updateRoute, /safePath\.test\(path\)/);
  assert.match(updateRoute, /replace_all_images/);
  assert.match(updateRoute, /image_\$\{index\}/);
  assert.ok(updateRoute.indexOf("storage.from(\"spotlight-official\").upload") < updateRoute.indexOf(".update({"));
  assert.ok(updateRoute.indexOf(".update({") < updateRoute.indexOf("removeSpotlightPathsWithRetry(supabase, replacedOldPaths)"));
  assert.match(updateRoute, /The existing post and images remain unchanged/);
});

test("Spotlight admin editor supports editing, image previews, per-image and 1–4 full-gallery replacement, save and refresh", async () => {
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  assert.match(admin, /SpotlightEditForm/);
  assert.match(editor, /Edit Spotlight/);
  assert.match(editor, /review\.imageUrls\.map\(\(url, index\)/);
  assert.match(editor, /image_\$\{index\}/);
  assert.match(editor, /replace_all_images/);
  assert.match(editor, /Save Spotlight changes/);
  assert.match(editor, /Refresh saved content/);
  assert.match(editor, /router\.refresh\(\)/);
  assert.match(editor, /1 MB each/);
});


test("Spotlight edit route uses shared request-size and expiry validators", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /isValidContentLengthHeader\(contentLength, maxUpdateBytes\)/);
  assert.match(updateRoute, /getFutureSpotlightExpiryIso\(expiryInput\)/);
  assert.match(updateRoute, /totalBytes > maxUpdateBytes/);
});

test("Spotlight content-length validation handles valid, malformed, negative and oversized headers", () => {
  assert.equal(isValidContentLengthHeader("1048576", 1048576), true);
  assert.equal(isValidContentLengthHeader("0", 1048576), true);
  assert.equal(isValidContentLengthHeader("1048577", 1048576), false);
  assert.equal(isValidContentLengthHeader("1.5", 1048576), false);
  assert.equal(isValidContentLengthHeader("-1", 1048576), false);
  assert.equal(isValidContentLengthHeader("not-a-number", 1048576), false);
  assert.equal(isValidContentLengthHeader("999999999999999999999", 1048576), false);
});

test("Spotlight expiry validation accepts real future dates and rejects invalid or expired calendar dates", () => {
  const now = Date.parse("2026-12-03T00:00:00.000Z");
  assert.equal(getFutureSpotlightExpiryIso("2026-12-04", now), "2026-12-04T23:59:59.999Z");
  assert.equal(getFutureSpotlightExpiryIso("2024-02-29", now), null);
  assert.equal(getFutureSpotlightExpiryIso("2026-02-30", now), null);
  assert.equal(getFutureSpotlightExpiryIso("2026-13-01", now), null);
  assert.equal(getFutureSpotlightExpiryIso("2026/12/04", now), null);
  assert.equal(getFutureSpotlightExpiryIso("2026-12-02", now), null);
});

test("Spotlight edits use optimistic concurrency and canonical record and storage path validation", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /expected_updated_at/);
  assert.match(updateRoute, /\.eq\("updated_at", expectedUpdatedAt\)/);
  assert.match(updateRoute, /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}/);
  assert.match(updateRoute, /new Set\(oldPaths\)\.size !== oldPaths\.length/);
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


test("Spotlight edits reject zero-byte individual replacements and retry cleanup after failed database saves", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /value\.size === 0/);
  assert.match(updateRoute, /Replacement image \$\{index \+ 1\} is empty/);
  assert.match(updateRoute, /removeSpotlightPathsWithRetry\(supabase, uploadedPaths\)/);
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  assert.match(editor, /file\.size === 0/);
});


test("Spotlight refresh preserves unsaved edits on concurrent changes and offers an explicit confirmed reload", async () => {
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  assert.match(editor, /if \(hasUnsavedChanges\)[\s\S]*Your unsaved edits are preserved/);
  assert.match(editor, /function reloadLatestSavedVersion/);
  assert.match(editor, /Discard your unsaved Spotlight changes/);
  assert.match(editor, /setBaseline\(nextBaseline\)/);
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  assert.match(route, /updatedAt: now/);
});


test("Spotlight edit uploads verify the returned storage path and previews revoke object URLs safely", async () => {
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(updateRoute, /uploaded\?\.path !== newPath/);
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  assert.match(editor, /URL\.createObjectURL\(file\)/);
  assert.match(editor, /URL\.revokeObjectURL\(url\)/);
  assert.doesNotMatch(editor, /useMemo/);
});


test("official Spotlight deletion is admin-only, scoped to its own artwork, and distinct from archive", async () => {
  const actions = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  const deletion = actions.slice(actions.indexOf("export async function deleteSpotlightCompanyReview"), actions.indexOf("export async function moderateSpotlightSubmission"));
  assert.match(deletion, /requireSpotlightAdmin\(\)/);
  assert.match(deletion, /from\("spotlight_company_reviews"\)[\s\S]*?\.select\("id,title,status,image_paths,updated_at"\)/);
  assert.match(deletion, /removeSpotlightStoragePaths\([\s\S]*?"spotlight-official", paths\)/);
  assert.match(deletion, /path\.startsWith\(\x60\$\{id\}\/\x60\)/);
  assert.match(deletion, /\.delete\(\)\.eq\("id", id\)\.eq\("updated_at", review\.updated_at\)/);
  assert.match(deletion, /if \(cleanupError\)[\s\S]*?Artwork%20cleanup%20was%20incomplete[\s\S]*?status: "archived"/);
  assert.match(deletion, /Database deletion failed after artwork cleanup[\s\S]*?status: "archived"/);
  assert.match(deletion, /refreshSpotlight\(id\)/);
  assert.match(actions, /if \(officialId\) revalidatePath\(\x60\/spotlight\/official\/\$\{officialId\}\x60\)/);
  assert.match(admin, /Delete Spotlight/);
  assert.match(admin, /PERMANENTLY DELETE/);
  assert.match(admin, /Archive is a separate action/);
  assert.match(admin, /Official Spotlight post and its connected artwork were permanently deleted/);
  assert.doesNotMatch(admin, /Expired Spotlight permanently deleted/);
  assert.match(admin, /setSpotlightCompanyReviewStatus/);
});

test("Spotlight provider controls hand YouTube actions to YouTube and never claim an unconfirmed success", async () => {
  const media = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  assert.match(media, /youtubeLikeUrl: watchUrl/);
  assert.match(media, /youtubeSubscribeUrl: \x60\$\{channelUrl\}\?sub_confirmation=1\x60/);
  assert.match(media, /channelMatch = url\.pathname\.match/);
  assert.match(media, /Like on YouTube/);
  assert.match(media, /Subscribe on YouTube/);
  assert.match(media, /Like unavailable/);
  assert.match(media, /Subscribe unavailable/);
  assert.doesNotMatch(media, /TIZIBANE does not like or subscribe on your behalf/);
  assert.doesNotMatch(media, /Liked successfully|Subscribed successfully|setLiked|setSubscribed/);
  assert.match(media, /Open on \{source\.provider\}/);
});


test("administrator Spotlight submission deletion is separately authorized, audited, path-scoped and concurrency-safe", async () => {
  const action = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const migration = await readFile("supabase/migrations/20261203100000_admin_content_deletion_audit.sql", "utf8");
  const hardening = await readFile("supabase/migrations/20261203103000_harden_spotlight_deletion.sql", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  const deletion = action.slice(action.indexOf("export async function deleteSpotlightSubmission"));
  assert.match(deletion, /requireSpotlightAdmin\(\)/);
  assert.match(deletion, /from\("spotlight_submissions"\)/);
  assert.match(deletion, /removeSpotlightStoragePaths\([\s\S]*?"spotlight-submissions", paths\)/);
  assert.match(deletion, /admin_delete_spotlight_submission/);
  assert.match(deletion, /p_expected_updated_at: submission\.updated_at/);
  assert.match(deletion, /content_type: "spotlight_submission"/);
  assert.match(deletion, /outcome: "started"/);
  assert.match(deletion, /outcome: "completed"/);
  assert.match(hardening, /delete from public\.notifications/);
  assert.match(hardening, /n\.recipient_id = v_user_id/);
  assert.match(hardening, /n\.subject_id = p_submission_id/);
  assert.match(hardening, /for update/);
  assert.match(hardening, /private\.is_platform_admin/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /content_type in \('spotlight_submission','spotlight_official'\)/);
  assert.match(hardening, /revoke delete on public\.admin_content_deletion_audit/);
  assert.match(admin, /deleteSpotlightSubmission/);
  assert.match(admin, /does NOT delete a TIZIBANE Originals post/);
  assert.match(admin, /submissionImagePaths = \[\.\.\.new Set\(submissions/);
});

test("administrator Spotlight official and community deletion remain separate storage and database targets", async () => {
  const action = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const official = action.slice(action.indexOf("export async function deleteSpotlightCompanyReview"), action.indexOf("export async function moderateSpotlightSubmission"));
  const community = action.slice(action.indexOf("export async function deleteSpotlightSubmission"), action.indexOf("export async function retrySpotlightDeletionCleanup"));
  assert.match(official, /from\("spotlight_company_reviews"\)/);
  assert.match(official, /removeSpotlightStoragePaths\([\s\S]*?"spotlight-official", paths\)/);
  assert.doesNotMatch(official, /spotlight-submissions/);
  assert.match(community, /from\("spotlight_submissions"\)/);
  assert.match(community, /removeSpotlightStoragePaths\([\s\S]*?"spotlight-submissions", paths\)/);
  assert.doesNotMatch(community, /spotlight-official/);
});


test("Spotlight deletion retry is limited to audited paths and stops when content artwork changes", async () => {
  const action = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  const retry = action.slice(action.indexOf("export async function retrySpotlightDeletionCleanup"));
  assert.match(retry, /requireSpotlightAdmin\(\)/);
  assert.match(retry, /\["storage_failed","database_failed"\]/);
  assert.match(retry, /audit\.storage_bucket !== expectedBucket/);
  assert.match(retry, /new Set\(paths\)\.size !== paths\.length/);
  assert.match(retry, /JSON\.stringify\(review\.image_paths/);
  assert.match(retry, /JSON\.stringify\(submission\.image_paths/);
  assert.match(retry, /admin_delete_spotlight_submission/);
  assert.match(retry, /updated_at/);
  assert.match(admin, /Retry cleanup/);
  assert.match(admin, /retrySpotlightDeletionCleanup/);
  assert.match(admin, /the retry will stop without deleting the new content/i);
});


test("Spotlight Storage removal adapter scopes bucket and exact paths and reports success", async () => {
  const { removeSpotlightStoragePaths } = await import("../src/lib/spotlight-storage-cleanup.ts");
  const calls = [];
  const result = await removeSpotlightStoragePaths(async (bucket, paths) => {
    calls.push({ bucket, paths });
    return { error: null };
  }, "spotlight-submissions", ["member-id/submission-id/artwork.webp"]);
  assert.equal(result, null);
  assert.deepEqual(calls, [{ bucket: "spotlight-submissions", paths: ["member-id/submission-id/artwork.webp"] }]);
});

test("Spotlight Storage removal adapter preserves failure details and succeeds on retry of the same scope", async () => {
  const { removeSpotlightStoragePaths } = await import("../src/lib/spotlight-storage-cleanup.ts");
  const attempts = [];
  let attempt = 0;
  const remove = async (bucket, paths) => {
    attempts.push({ bucket, paths });
    attempt += 1;
    return attempt === 1 ? { error: { message: "simulated Storage outage" } } : { error: null };
  };
  const first = await removeSpotlightStoragePaths(remove, "spotlight-submissions", ["member-id/submission-id/artwork.webp"]);
  const retry = await removeSpotlightStoragePaths(remove, "spotlight-submissions", ["member-id/submission-id/artwork.webp"]);
  assert.deepEqual(first, { message: "simulated Storage outage" });
  assert.equal(retry, null);
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
});

test("Spotlight Storage removal adapter handles thrown failures and does not call Storage for empty paths", async () => {
  const { removeSpotlightStoragePaths } = await import("../src/lib/spotlight-storage-cleanup.ts");
  const thrown = await removeSpotlightStoragePaths(async () => { throw new Error("network unavailable"); }, "spotlight-official", ["official-id/image.webp"]);
  const empty = await removeSpotlightStoragePaths(async () => { throw new Error("must not be called"); }, "spotlight-official", []);
  assert.deepEqual(thrown, { message: "network unavailable" });
  assert.equal(empty, null);
});


test("Spotlight admin submission queues use deterministic 50-record pagination without a fixed history ceiling", async () => {
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  assert.match(admin, /SPOTLIGHT_SUBMISSION_PAGE_SIZE = 50/);
  assert.match(admin, /pendingPage\?: string; historyPage\?: string/);
  assert.match(admin, /\.range\(pendingOffset, pendingOffset \+ SPOTLIGHT_SUBMISSION_PAGE_SIZE - 1\)/);
  assert.match(admin, /\.range\(historyOffset, historyOffset \+ SPOTLIGHT_SUBMISSION_PAGE_SIZE - 1\)/);
  assert.match(admin, /\.order\("id", \{ ascending: true \}\)/);
  assert.match(admin, /\.order\("id", \{ ascending: false \}\)/);
  assert.match(admin, /pendingPageCount/);
  assert.match(admin, /historyPageCount/);
  assert.match(admin, /Pending queue pagination/);
  assert.match(admin, /Reviewed history pagination/);
  assert.doesNotMatch(admin, /spotlight_submissions"[\s\S]*?\.limit\(500\)/);
});


test("Spotlight deletion retry refuses to remove content whose title or status changed after the audit snapshot", async () => {
  const actions = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const retry = actions.slice(actions.indexOf("export async function retrySpotlightDeletionCleanup"));
  assert.match(retry, /submission\.title !== audit\.content_title/);
  assert.match(retry, /submission\.status !== audit\.content_status/);
  assert.match(retry, /review\.title !== audit\.content_title/);
  assert.match(retry, /review\.status !== audit\.content_status/);
  assert.match(actions, /content_status: review\.status/);
});


test("official Spotlight creation accepts one to four images and exposes removable previews", async () => {
  const form = await readFile("src/components/spotlight-image-form.tsx", "utf8");
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  assert.match(form, /files\.length < 1 \|\| files\.length > 4/);
  assert.match(form, /Add 1–4 images/);
  assert.match(form, /DataTransfer/);
  assert.match(form, /spotlightUploadRemove/);
  assert.match(route, /files\.length < 1 \|\| files\.length > 4/);
  assert.match(route, /Add between 1 and 4 Spotlight images/);
  assert.match(admin, /1–4 · JPG, PNG or WebP/);
  assert.doesNotMatch(form, /exactly 4/i);
  assert.doesNotMatch(route, /Exactly four Spotlight images are required/);
});

test("official Spotlight edit supports 1–4 full-gallery replacements without changing per-image replacement", async () => {
  const editor = await readFile("src/components/spotlight-edit-form.tsx", "utf8");
  const route = await readFile("src/app/api/spotlight-official/route.ts", "utf8");
  const updateRoute = route.slice(route.indexOf("export async function PUT"), route.indexOf("export async function POST"));
  assert.match(editor, /files\.length >= 1 && files\.length <= 4/);
  assert.match(editor, /allFiles\.length > 0/);
  assert.match(editor, /image_\$\{index\}/);
  assert.match(updateRoute, /files\.length < 1 \|\| files\.length > 4/);
  assert.match(updateRoute, /oldPaths\.length < 1 \|\| oldPaths\.length > 4/);
});


test("TIZIBANE Originals uses a permanent adaptive media panel on the right without changing the left image carousel", async () => {
  const publishing = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  assert.match(publishing, /export function SpotlightOriginalsMedia\(\{ review \}/);
  assert.match(publishing, /<SpotlightOriginalsMedia review=\{featured\}\/?>/);
  assert.match(publishing, /<SpotlightOriginalsMedia review=\{review\}\/?>/);
  assert.match(publishing, /supporting\.map\(review =>/);
  assert.match(publishing, /const source = review\.source_url \? embeddedMediaSource\(review\.source_url\) : null/);
  assert.match(publishing, /const image = review\.image_urls\?\.\[0\]/);
  assert.match(publishing, /source\?\.src \?/);
  assert.match(publishing, /originalsArtworkFrame/);
  assert.match(publishing, /originalsMediaFallback/);
  assert.match(publishing, /youtube-nocookie\.com/);
  assert.match(publishing, /www\.tiktok\.com\/player\/v1/);
  assert.match(publishing, /www\.facebook\.com\/plugins\/video\.php/);
  assert.match(publishing, /TikTok/);
  assert.match(publishing, /Facebook/);
  assert.match(publishing, /Snapchat public content requires its official embed code/);
  assert.match(publishing, /loading="lazy"/);
  assert.match(publishing, /referrerPolicy="strict-origin-when-cross-origin"/);
  assert.doesNotMatch(publishing, /Playback is provided by|TIZIBANE does not host or upload the media|originalsMediaNote/);
  const styles = await readFile("src/components/spotlight-hub.module.css", "utf8");
  assert.ok(styles.includes("aspect-ratio:16/10;min-height:clamp(210px,24vw,300px)"));
  assert.ok(styles.includes("officialFeatureCopy>p{display:-webkit-box;overflow:hidden;margin:0;color:#3d3147;font-size:12px;font-weight:550;line-height:1.55;"));
  assert.ok(styles.includes("officialReviewCopy>p{display:-webkit-box;overflow:hidden;margin:0;color:#3d3147;font-size:12px;line-height:1.55;"));
  assert.ok(styles.includes("Desktop Originals refinement: let the external player lead"));
  assert.ok(styles.includes(".spotlight .officialFeatureCopy{gap:8px;padding:15px clamp(14px,1.8vw,22px)}"));
  assert.ok(styles.includes(".spotlight .originalsMediaFrame,"));
  assert.ok(styles.includes("min-height:clamp(280px,28vw,360px)"));
  assert.ok(styles.includes(".spotlight .officialFeatureCopy>p{-webkit-line-clamp:3;font-size:11px;line-height:1.45}"));
  assert.ok(styles.includes(".spotlight .spotlightShareTrigger{min-height:32px;padding:6px 11px;font-size:10px}"));
  assert.match(styles, /@media\(min-width:761px\)[\s\S]*?\.spotlight \.officialFeatureCopy\{gap:8px/);
  assert.match(styles, /@media\(min-width:761px\)[\s\S]*?\.spotlight \.originalsMediaFrame[\s\S]*?min-height:clamp\(280px,28vw,360px\)/);

  const carousel = publishing.slice(publishing.indexOf("function OfficialReviewArtwork"), publishing.indexOf("export function SpotlightCompanyReviews"));
  assert.match(carousel, /review\.image_urls/);
  assert.match(carousel, /officialCarouselTrack/);
  assert.match(carousel, /officialCarouselControls/);
  assert.doesNotMatch(carousel, /SpotlightOriginalsMedia/);
  const officialFeature = publishing.slice(publishing.indexOf("<article className=\{styles\.officialFeature\}>"), publishing.indexOf("{supporting.length"));
  assert.ok(officialFeature.indexOf("<OfficialReviewArtwork") < officialFeature.indexOf("<SpotlightOriginalsMedia"), "the existing left carousel remains first and unchanged");
});

test("TIZIBANE Originals media panel introduces no audio or video upload controls or storage", async () => {
  const publishing = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const mediaPanel = publishing.slice(publishing.indexOf("export function SpotlightOriginalsMedia"), publishing.indexOf("function OfficialReviewArtwork"));
  assert.doesNotMatch(mediaPanel, /type="file"|storage\.from|FormData|upload\(/);
  assert.match(mediaPanel, /review\.source_url/);
  assert.match(mediaPanel, /review\.image_urls/);
});
