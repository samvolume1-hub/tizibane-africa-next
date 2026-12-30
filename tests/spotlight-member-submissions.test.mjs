import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("member Spotlight uploads are authenticated, private, bounded and image-only", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const migration = await readFile("supabase/migrations/20261203054421_spotlight_member_artwork_submissions.sql", "utf8");
  assert.match(route, /supabase\.auth\.getUser\(\)/);
  assert.match(route, /view === "company"/);
  assert.match(route, /view === "community"/);
  assert.match(route, /view === "submissions" && !user/);
  assert.match(route, /error\?\.code === "42703"/);
  assert.match(route, /already-approved legacy submissions visible/);
  assert.match(route, /view === "submissions"/);
  assert.match(route, /MAX_REQUEST_BYTES/);
  assert.match(route, /total > MAX_REQUEST_BYTES/);
  assert.match(route, /files\.length > 4/);
  assert.match(route, /file\.size > MAX_IMAGE_BYTES/);
  assert.match(route, /validImage/);
  assert.match(route, /Music Video \(link only\)/);
  assert.match(route, /Keep public links under 1,000 characters/);
  assert.match(route, /spotlight-submissions/);
  assert.match(migration, /values \('spotlight-submissions',[\s\S]*false, 1048576/);
  assert.match(migration, /spotlight_submissions_artwork_read_authorized/);
  assert.match(migration, /grant select \(id, category, title, public_url, note, image_paths, created_at, status\)[\s\S]*to anon/);
  assert.match(migration, /spotlight_submissions_artwork_public_read_approved[\s\S]*for select to anon[\s\S]*s\.status = 'approved'/);
  assert.equal((migration.match(/create policy spotlight_submissions_artwork_upload_owner/g) ?? []).length, 1);
  assert.equal((migration.match(/create or replace function private\.can_upload_spotlight_submission_artwork/g) ?? []).length, 1);
  assert.match(migration, /if v_user_id is null[\s\S]*then\s+return false/);
  assert.match(migration, /private\.is_platform_admin/);
  assert.match(migration, /validate_spotlight_submission_image_paths/);
  assert.match(migration, /new\.user_id::text \|\| '\/' \|\| new\.id::text/);
  assert.match(migration, /guard_spotlight_submission_member_update/);
  assert.match(migration, /can_upload_spotlight_submission_artwork/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /spotlight_submissions_artwork_delete_authorized[\s\S]*not exists/);
});

test("pending member artwork is not public and approved artwork receives signed URLs", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const migration = await readFile("supabase/migrations/20261203054421_spotlight_member_artwork_submissions.sql", "utf8");
  assert.match(route, /createSignedUrls\(paths, 60 \* 60\)/);
  assert.match(route, /\.eq\("status", "approved"\)/);
  assert.match(migration, /public = false/);
  assert.match(migration, /s\.user_id = \(select auth\.uid\(\)\) or s\.status = 'approved'/);
});

test("members can revise submissions after an admin requests changes", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const form = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const migration = await readFile("supabase/migrations/20261203054421_spotlight_member_artwork_submissions.sql", "utf8");
  assert.match(route, /status", "request_changes"/);
  assert.match(route, /submission_id/);
  assert.match(route, /status: "pending"/);
  assert.match(form, /Revise submission/);
  assert.match(form, /Resubmit for review/);
  assert.match(form, /existingImageUrls/);
  assert.match(form, /SpotlightEmbeddedMedia/);
  assert.match(form, /youtube-nocookie\.com\/embed/);
  assert.match(form, /Vimeo/);
  assert.match(form, /Dailymotion/);
  assert.match(form, /SoundCloud/);
  assert.match(form, /Spotify/);
  assert.match(form, /Plays inside TIZIBANE/);
  assert.match(form, /In-app playback is not available for this link/);
  assert.match(form, /current\.filter\(item => item\.id !== data\.submission!\.id\)/);
  assert.match(migration, /spotlight_submissions_member_resubmit/);
});

test("admin decisions generate private in-app approval, change-request and decline notifications", async () => {
  const migration = await readFile("supabase/migrations/20261203054421_spotlight_member_artwork_submissions.sql", "utf8");
  const action = await readFile("src/app/home/premium/spotlight-actions.ts", "utf8");
  const notifications = await readFile("src/app/home/notifications/page.tsx", "utf8");
  assert.match(action, /"approved", "rejected", "request_changes"/);
  assert.match(action, /eq\("status", "pending"\)/);
  assert.match(action, /adminNote\.length < 5/);
  assert.match(migration, /spotlight_submission_approved/);
  assert.match(migration, /spotlight_submission_changes_requested/);
  assert.match(migration, /spotlight_submission_rejected/);
  assert.match(migration, /notifications_kind_check[\s\S]*spotlight_submission_changes_requested/);
  assert.match(migration, /after update of status/);
  assert.match(notifications, /spotlight_submission_approved/);
  assert.match(notifications, /spotlight_submission_changes_requested/);
  assert.match(notifications, /spotlight_submission_rejected/);
});

test("ordinary Community posts remain separate from moderated official Spotlight submissions", async () => {
  const home = await readFile("src/app/home/page.tsx", "utf8");
  const form = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  assert.match(home, /CompressedImageForm action=\{createPost\}/);
  assert.match(home, /Upload photo/);
  assert.match(form, /Private until approved/);
  assert.match(form, /Community Spotlight could not be loaded/);
  assert.match(form, /Try again/);
  assert.match(form, /Community Spotlight/);
});

test("Spotlight review decisions use the existing email and web-push delivery queues", async () => {
  const migration = await readFile("supabase/migrations/20261203054421_spotlight_member_artwork_submissions.sql", "utf8");
  const emailWorker = await readFile("supabase/functions/activity-email-notification-worker/index.ts", "utf8");
  const pushWorker = await readFile("supabase/functions/web-push-notification-worker/index.ts", "utf8");
  assert.match(migration, /queue_web_push_notification/);
  assert.match(migration, /insert into private\.web_push_queue/);
  assert.match(emailWorker, /spotlight_submission_approved/);
  assert.match(emailWorker, /spotlight_submission_changes_requested/);
  assert.match(emailWorker, /spotlight_submission_rejected/);
  assert.match(pushWorker, /spotlight_submission_approved/);
  assert.match(pushWorker, /spotlight_submission_changes_requested/);
  assert.match(pushWorker, /spotlight_submission_rejected/);
  assert.match(pushWorker, /entry\.kind\.startsWith\("spotlight_submission_"\)/);
  const admin = await readFile("src/app/home/premium/admin/page.tsx", "utf8");
  assert.match(admin, /pendingSubmissionCount/);
  assert.match(admin, /submissionImageError/);
  assert.match(admin, /item\.status === "pending"/);
  assert.match(admin, /disabled=\{missingArtwork\}/);
});


test("approved Spotlight work has a public share page and broad social sharing options", async () => {
  const form = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const page = await readFile("src/app/spotlight/[id]/page.tsx", "utf8");
  const styles = await readFile("src/components/spotlight-hub.module.css", "utf8");
  assert.match(form, /navigator\.share/);
  assert.match(form, /navigator\.clipboard\.writeText/);
  assert.match(form, /https:\/\/wa\.me/);
  assert.match(form, /facebook\.com\/sharer/);
  assert.match(form, /twitter\.com\/intent\/tweet/);
  assert.match(form, /t\.me\/share\/url/);
  assert.match(form, /linkedin\.com\/sharing\/share-offsite/);
  assert.match(form, /mailto:/);
  assert.match(form, /ShareSpotlightButton id=\{item\.id\}/);
  assert.match(page, /\.eq\("status", "approved"\)/);
  assert.match(page, /spotlight_submissions/);
  assert.match(page, /generateMetadata/);
  assert.match(page, /openGraph/);
  assert.match(page, /ShareSpotlightButton/);
  assert.match(page, /SpotlightEmbeddedMedia/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(styles, /\.spotlightSharePanel/);
  assert.match(styles, /\.publicSpotlightPage/);
  const officialPage = await readFile("src/app/spotlight/official/[id]/page.tsx", "utf8");
  assert.match(form, /sharePath=\{`\/spotlight\/official/);
  assert.match(officialPage, /spotlight_company_reviews/);
  assert.match(officialPage, /\.eq\("status", "published"\)/);
  assert.match(officialPage, /generateMetadata/);
  assert.match(officialPage, /ShareSpotlightButton/);
});


test("members can attach artwork to pending submissions without changing submission or reviewer fields", async () => {
  const migration = await readFile("supabase/migrations/20261203054743_spotlight_member_pending_artwork_attachment.sql", "utf8");
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  assert.match(migration, /spotlight_submissions_member_attach_artwork/);
  assert.match(migration, /using \(user_id = \(select auth\.uid\(\)\) and status = 'pending'\)/);
  assert.match(migration, /old\.status = 'pending' and new\.status = 'pending'/);
  assert.match(migration, /new\.category is distinct from old\.category/);
  assert.match(migration, /new\.reviewed_by is distinct from old\.reviewed_by/);
  assert.match(route, /\.update\(\{ image_paths: paths, updated_at:/);
});


test("Spotlight update access uses one consolidated RLS policy", async () => {
  const migration = await readFile("supabase/migrations/20261203054922_spotlight_submission_update_policy_consolidation.sql", "utf8");
  assert.match(migration, /drop policy if exists spotlight_submissions_admin_update/);
  assert.match(migration, /drop policy if exists spotlight_submissions_member_attach_artwork/);
  assert.match(migration, /drop policy if exists spotlight_submissions_member_resubmit/);
  assert.match(migration, /create policy spotlight_submissions_authorized_update/);
  assert.match(migration, /private\.is_platform_admin\(\(select auth\.uid\(\)\)\)/);
  assert.match(migration, /status in \('pending','request_changes'\)/);
  assert.match(migration, /status = 'pending'/);
});


test("Spotlight upload previews show valid images, warn on oversized files, and allow individual removal", async () => {
  const form = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const styles = await readFile("src/components/spotlight-hub.module.css", "utf8");
  assert.match(form, /URL\.createObjectURL\(file\)/);
  assert.match(form, /URL\.revokeObjectURL\(url\)/);
  assert.match(form, /selected\.length > 4/);
  assert.match(form, /file\.size > 1024 \* 1024/);
  assert.match(form, /Over 1 MB and not added/);
  assert.match(form, /setFiles\(valid\)/);
  assert.match(form, /function removeSelectedFile\(index: number\)/);
  assert.match(form, /setFiles\(current => current\.filter\(\(_, fileIndex\) => fileIndex !== index\)\)/);
  assert.match(form, /className=\{styles\.spotlightUploadRemove\}/);
  assert.match(form, /aria-label=\{\`Remove /);
  assert.match(form, /files\.forEach\(file => form\.append\("images", file\)\)/);
  assert.match(form, /Private until approved/);
  assert.match(styles, /\.spotlightUploadRemove/);
});

test("Spotlight Creative category dropdown uses a white surface and pure-black option text only", async () => {
  const form = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const styles = await readFile("src/components/spotlight-hub.module.css", "utf8");
  assert.match(form, /className=\{styles\.creativeCategorySelect\}/);
  assert.match(styles, /\.creativeCategorySelect,\s*\.spotlight \.reviewForm \.creativeCategorySelect option/);
  assert.match(styles, /color: #000000 !important/);
  assert.match(styles, /background-color: #ffffff !important/);
  assert.match(styles, /html\[data-theme="dark"\][\s\S]*?\.creativeCategorySelect option/);
});


test("member Spotlight submissions validate the configured public origin behind a reverse proxy", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  assert.match(route, /isTrustedRequestOrigin\(request, process\.env\.NEXT_PUBLIC_SITE_URL\)/);
  assert.doesNotMatch(route, /new URL\(origin\)\.origin !== new URL\(request\.url\)\.origin/);
  const { isTrustedRequestOrigin } = await import("../src/lib/request-origin.ts");
  const proxiedRequest = new Request("http://internal-render-host:10000/api/spotlight-publication", {
    method: "POST", headers: { origin: "https://tizibane-africa-next.onrender.com" },
  });
  assert.equal(isTrustedRequestOrigin(proxiedRequest, "https://tizibane-africa-next.onrender.com", true), true);
  assert.equal(isTrustedRequestOrigin(proxiedRequest, "https://evil.example", true), false);
  assert.equal(isTrustedRequestOrigin(proxiedRequest, undefined, true), false);
  assert.equal(isTrustedRequestOrigin(new Request(proxiedRequest.url, { method: "POST" }), "https://tizibane-africa-next.onrender.com", true), false);
});

test("Spotlight image delivery preserves every requested image and never silently drops a failed URL", async () => {
  const route = await readFile("src/app/api/spotlight-publication/route.ts", "utf8");
  const component = await readFile("src/components/spotlight-publishing.tsx", "utf8");
  const styles = await readFile("src/components/spotlight-hub.module.css", "utf8");
  assert.ok(route.includes("One or more Spotlight images could not be signed"));
  assert.ok(route.includes("(row.image_paths ?? []).map(path =>"));
  assert.ok(!route.includes(".filter((url): url is string => Boolean(url))"));
  assert.ok(component.includes("function CommunityPickArtwork"));
  assert.ok(component.includes("images.map((url, index)"));
  assert.ok(component.includes("onError={() => setFailedImages"));
  assert.ok(component.includes("temporarily unavailable"));
  assert.ok(styles.includes(".communityPickImageFallback"));
});
