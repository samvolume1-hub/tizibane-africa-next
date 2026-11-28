# TIZIBANE Africa 2.0 — Live Supabase Backend Audit

**Audit date:** 28 November 2026  
**Project:** TIZIBANE Africa (`pqgqdhzcpaugxcfokjrk`)  
**Region / database:** `eu-west-1` / PostgreSQL `17.11.0.003`  
**Status:** Read-only metadata and catalog audit. No SQL writes, migrations, settings, Auth records, Storage objects, secrets or deployments were changed.

## 1. Project and identity baseline

- Project status returned `ACTIVE_HEALTHY`.
- Existing Supabase Auth identities are present. The catalog reported 15 Auth user records; no user rows, email addresses, credentials or profile content were read.
- Preserve the existing Auth project and every user UUID. A rebuild must not require existing members to register again.
- No Supabase development branches currently exist. No branch or additional project was created and no branch/project cost was incurred.

## 2. Live schema and repository migration drift

The live project lists 95 relations across managed and application schemas (including Auth, Storage, Realtime, cron, net, vault, public and private objects). The source archive contains 37 SQL migration files, while the live migration history contains 64 entries.

A version-ID comparison gives:
- 22 exact migration version IDs present in both the source archive and live history.
- 15 source-file version IDs not present in live migration history.
- 42 live migration version IDs not represented by the same version ID in the source archive.

This is a version comparison, not proof that 57 distinct schema changes are missing: several changes have matching logical names but different version identifiers. Examples include private messaging Realtime, call Realtime/access, unique group call channels, notification Realtime/lifecycle, the Brevo Spotlight queue, Spotlight digest, web push and platform announcement broadcasts.

Three source migrations need particular reconciliation because no obvious same-purpose live migration name was identified in the history list:
- `20261105150000_profile_cover_photos.sql`
- `20261113053000_spotlight_publication_workflow.sql`
- `20261116140000_smart_comment_protection.sql`

The live schema may already contain equivalent changes applied under other migration identifiers or by a manual process. Catalog checks confirm `profiles.cover_path` exists and both Spotlight publication tables exist, so those two migration effects are present despite the version mismatch. By contrast, the live database does not contain `public.tizibane_normalize_comment(text)` or `public.tizibane_guard_comment_content()`, and neither `comments` nor `announcement_comments` has the database-level smart-comment guard trigger. The app source does have server-action moderation, but the database-level defence-in-depth migration is not present in the live schema. Verify actual columns, constraints, triggers, functions and policies before concluding any other feature is absent.

**Hard rule:** Never run the repository migration folder wholesale against the live project. Never reset the production database, replay the historical migration list, or create a new migration based only on version-number comparison. First reconcile each migration's SQL effect against the current catalog and source behaviour. Build a complete, reproducible baseline for isolated testing before schema work.

## 3. Live Edge Functions versus repository source

The live project currently lists five active Edge Functions:

| Live function | Present in source archive? | Audit note |
|---|---|---|
| `activity-email-notification-worker` | Yes | Preserve queue claim/complete semantics and Brevo delivery behaviour. |
| `spotlight-notification-sync` | Yes | This is a notification synchroniser, not the automated article-ingestion pipeline. |
| `web-push-notification-worker` | Yes | Preserve opt-in subscriptions, queue delivery and invalid-endpoint handling. |
| `brevo-admin-test-once` | No | Live-only function; establish whether it is a temporary admin diagnostic before any retirement decision. |
| `tizibane-thank-you-broadcast-once` | No | Live-only function; establish whether this is a one-time broadcast/utility and whether it must remain available. |

The two live-only functions must be reviewed for purpose, invocation permissions, schedule/callers and secret *names* before deciding whether to bring their source into version control, retain them as controlled utilities, or retire them. Do not deploy replacements or delete either function during the audit. Do not copy secret values into code or documentation.

## 4. Storage configuration — verified live metadata

Two buckets are configured:

| Bucket | Visibility | Object limit | Accepted MIME types |
|---|---|---:|---|
| `community-photos` | Private | 2 MiB | JPEG, PNG, WebP |
| `premium-marketplace` | Private | 2 MiB | JPEG, PNG, WebP |

The Storage objects table has eight RLS policies. Preserve the existing bucket names, private visibility, object paths and access semantics. The 2 MiB ceiling is a hard maximum, not an upload target; client-side compression should aim smaller where quality allows. For image replacement, keep the old object until the new upload and database reference are confirmed, then clean up the old object.

Do not move the 40 static Spotlight archive images into these member-upload buckets by default. Use optimised static app assets unless a separately justified need is approved.

## 5. Scheduled jobs

Four active `pg_cron` jobs were observed:

| Job | Schedule | Responsibility to preserve |
|---|---|---|
| `tizibane-expire-stale-call-invites` | Every minute | Call invite expiry/lifecycle cleanup |
| `tizibane-spotlight-notification-sync` | Every 30 minutes | Spotlight notification synchronisation |
| `tizibane-activity-email-notification-worker` | Every 5 minutes | Activity email queue delivery |
| `tizibane-web-push-notification-worker` | Every 5 minutes | Web push queue delivery |

The Spotlight job is not evidence of automated external news/article ingestion. New Spotlight ingestion needs a separate, explicitly designed and monitored pipeline.

## 6. Realtime and views

The live `supabase_realtime` publication includes:
- `public.call_participants`
- `public.call_sessions`
- `public.conversation_members`
- `public.messages`
- `public.notifications`

Three public views were observed and all currently specify `security_invoker=true`:
- `conversation_unread_counts`
- `group_member_counts`
- `profile_social_counts`

Preserve these publication memberships and invoker-security semantics. Any new view must be reviewed for RLS behaviour and whether it leaks counts or records from private rows.

## 7. Security advisor findings — review, do not auto-remediate

The current security advisor returned the following items:

1. **11 tables have RLS enabled but no policies.** Ten are in the private worker/admin schema (email queues, web-push queue, Spotlight feed/sync/digest state, platform admin/broadcast tables); `public.premium_entitlements` is also in this set. This may be intentional for service-role-only access. Verify table grants, schema exposure, function execution paths and service-role boundaries. Do not add broad client policies simply to silence the advisor.
2. **`pg_net` is installed in `public`.** Several scheduled jobs may depend on `net.http_post`; do not move the extension or rewrite jobs without a dependency review and tested migration.
3. **`public.broadcast_platform_announcement(uuid)` is SECURITY DEFINER and executable by `authenticated`.** The repository migration includes a server-side `auth.uid()` check and `private.is_platform_admin(...)` authorization guard, plus an empty search path. Confirm the deployed function body and grants match that source before changing anything. The advisor warning alone does not prove an exploitable path, but the function deserves explicit review because it can broadcast to all members.
4. **Leaked-password protection is disabled in Supabase Auth.** Record as a security hardening decision requiring owner approval and a user-impact review; do not silently change live Auth settings during a rebuild.

The advisor links are:
- [RLS enabled without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
- [Extension in public schema](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public)
- [Authenticated SECURITY DEFINER execution](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
- [Leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

## 8. Performance advisor findings — review with workload evidence

- Three unindexed foreign keys were reported: `private.platform_announcement_broadcasts.sent_by`, `private.web_push_queue.actor_id` and `private.web_push_queue.recipient_id`.
- Twenty-seven indexes were reported as unused.
- Three overlapping permissive-policy groups were reported on conversation/call access tables.

Unused-index reports can reflect low or recent traffic; do not drop indexes blindly. Overlapping policies may intentionally separate ordinary conversation access from group-call access. Preserve call and messaging access semantics and benchmark before consolidating policies. The three missing foreign-key indexes should be evaluated against queue volume and write cost.

[Unindexed foreign-key guidance](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) · [Unused-index guidance](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) · [Multiple permissive policies](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies)

## 9. Additional feature-matrix gap

The live `public.businesses` table is present with four RLS policies. A static search of the source archive found no direct `from("businesses")` query or server action using this table; current source mentions businesses in copy and Spotlight topics only. Trace its columns, policies, foreign keys and any indirect consumers. Decide whether it is an active product feature, a legacy table or a dependency of Premium advertising before freezing the 2.0 data model.

## 10. Current Supabase platform changes relevant to future work

The current Supabase changelog includes two changes that affect the rebuild workflow:

- Supabase CLI v3 now targets the local stack by default and asks for confirmation before hosted changes. CI scripts and local instructions must be pinned/adapted deliberately; never assume an unqualified CLI command targets the intended project.
- New public-schema tables are no longer automatically exposed to the Data API by default (enforced for all projects from 30 October 2026). For any new API-facing table, explicitly review schema exposure, grants and RLS together.

References: [Supabase changelog](https://supabase.com/changelog?types=breaking-change) · [CLI v3 change](https://supabase.com/changelog?next=Y3Vyc29yOnYyOpK0MjAyNC0wMy0wNlQyMTo1NDo0MlrOAGClUw%3D%3D&restPage=2) · [Data API exposure change](https://supabase.com/changelog?types=breaking-change)

## 11. Required next steps

- [ ] Reconcile all 64 live migration-history entries with the 37 source SQL files and actual schema state.
- [ ] Produce a full schema snapshot for a non-production restore/staging target without exporting member content unnecessarily.
- [x] Confirm profile cover photos and Spotlight publication tables exist in the live schema despite migration-version mismatch.
- [ ] Review and test the missing database-level smart-comment protection migration in isolated staging before any production cutover.
- [ ] Trace `public.businesses` and add it to the feature matrix if active.
- [ ] Review the two live-only Edge Functions and establish whether they are temporary or required.
- [ ] Verify Auth URL/redirect/password settings without changing them.
- [ ] Verify the deployed announcement SECURITY DEFINER function body and effective grants.
- [ ] Confirm private-schema table grants and worker-only access boundaries.
- [ ] Capture Storage policies, bucket settings, cron schedules and Realtime publication as a versioned baseline.
- [ ] Design backup/restore and staging with zero unapproved spend. No Supabase branch/project should be created until cost and owner approval are clear.

**Conclusion:** The live Supabase project is not a blank target. It contains existing member identities, data relationships, queues, jobs, functions and security boundaries. TIZIBANE 2.0 must be built as a compatibility-preserving application replacement, not as a fresh database reset.

## 12. Follow-up catalog verification

- **Business directory:** public.businesses has id, owner_id, name, description, category, and created_at. RLS is enabled with four policies: authenticated read; owner-only insert, update and delete. Static source scanning found no direct app query/action for this table. Preserve the table and rows; ownership/product purpose remains a design decision.
- **Public-table RLS coverage:** The current public-table catalog shows RLS enabled on every application table. public.premium_entitlements is the one application table with RLS enabled and zero policies; treat this as a service-role-only boundary to verify, not a reason to add client policies.
- **Storage object policy shape:** Eight policies were confirmed. Community photos are uploaded under the authenticated owner's path, read by the owner or the private content-visibility helper, and group-photo deletion is limited to group managers. Premium-marketplace uploads/updates/deletes are admin-only; member reads require a published, paid and unexpired product image path.
- **Comment moderation gap:** Read-only catalog checks confirmed public.tizibane_normalize_comment(text) and public.tizibane_guard_comment_content() are absent, and no comment-guard trigger is attached to comments or announcement_comments. Existing application server-action moderation is not equivalent to the missing database-level defence-in-depth. This is a release/security gap to design and test in isolated staging; no production DDL was run.
- **Announcement broadcast function:** The live public.broadcast_platform_announcement(uuid) is SECURITY DEFINER and executable by authenticated, but the deployed definition includes auth.uid() and private.is_platform_admin checks and an empty search path. The advisor warning still warrants a deliberate privilege review; no grants or function body were changed.
- **Live-only one-time functions:** brevo-admin-test-once and tizibane-thank-you-broadcast-once currently return HTTP 410. Preserve until their owner/retention status is decided; do not redeploy or delete them during rebuild work.


## 13. Full public application-table RLS inventory (read-only catalog, 28 November 2026)

A fresh catalog query enumerated persistent application tables in the `public` schema and counted their policies:

- Every public application table returned by the inventory has Row Level Security enabled.
- `public.premium_entitlements` is the only listed public application table with zero policies. Preserve this as a service-role/server-only boundary until its actual access paths and grants are verified; do not add an authenticated policy simply to remove the advisor warning.
- All other listed public application tables have one or more policies. The policy inventory covers posts/comments/reactions, profiles, friendships/follows/blocks, groups/members, events/attendance, conversations/messages, calls/participants, notifications, announcements/comments/reactions, Spotlight, premium products, safety reports, business directory, advertising campaigns, community activity, member preferences, stories/views and web-push subscriptions.
- The catalog reports `FORCE ROW LEVEL SECURITY` disabled on these tables. This is not by itself a client-access bypass: table owners and privileged server roles have different RLS behaviour from ordinary API roles. Verify the actual Data API grants and service-role boundaries; do not turn FORCE RLS on globally without testing functions, workers, migrations and owner-managed operations.

This confirms broad RLS coverage but does not prove each policy is correct. The per-table policy expressions and two-account tests remain required. No grants or RLS settings were changed.


## 14. Premium advertising and legacy business dependency trace (28 November 2026)

A source-to-live comparison distinguishes the active Premium marketplace from an older campaign model:

- The current `/home/premium` and `/home/premium/admin` application reads and writes `public.premium_products`; its server actions require an authenticated user and `is_current_platform_admin()`. Listing photos use the private `premium-marketplace` bucket. The live product table has an insert/update push-queue trigger. Current source does not query `public.businesses` or `public.ad_campaigns` directly.
- The live `public.businesses` table has four authenticated policies (read; owner-only create, update and delete). `public.ad_campaigns` has three authenticated policies (read; owner submission; owner edit while pending/unpaid). Its foreign key `business_id` references `businesses(id)` with ON DELETE CASCADE; `created_by` references profiles.
- Both legacy tables remain referenced by the deployed `public.can_view_photo_object(text)` SECURITY DEFINER helper. That helper treats a campaign photo as visible only when the campaign is approved, paid and within its start/end window. Removing or renaming either table would break a live function dependency and potentially photo visibility.
- The live constraints enforce campaign budget >= ZMW 20, valid time window, owner-prefixed photo path and bounded title; the campaign delivery index covers status/payment/start/end. The businesses table has owner index and bounded name/description.
- Read-only row counts at audit time: `businesses` 0, `ad_campaigns` 0, `premium_products` 0, `premium_entitlements` 0. Zero rows do not prove a table is obsolete; keep schema and helper dependencies until a deliberate deprecation plan is approved.
- The current source Premium product flow is distinct from the legacy campaign schema. Do not silently migrate its user-facing UI to `ad_campaigns`, and do not drop legacy tables just because static source search finds no direct query.

**Important grant correction for `premium_entitlements`:** Although it has RLS enabled and no policies, the live role-grant catalog shows `authenticated` has SELECT, INSERT, UPDATE and DELETE table privileges (as well as service_role and postgres). RLS currently blocks authenticated row access because there are no policies, but the table is not protected by grants alone and must not be described as service-role-only. Treat this as a latent exposure risk if a policy is ever added; explicitly review intended server-side access and revoke unnecessary authenticated grants only in a separately approved, tested security change. No grants or policies were changed in this audit.

The live campaign helper and grant findings are catalog evidence, not proof that the old advertising workflow should be revived. Preserve both models separately until product ownership and intended 2.0 advertising behaviour are settled.


## 15. Backup, restore and isolated-test readiness (28 November 2026)

### Backup facts and constraints

- The organization/project is on the Free tier. Supabase documentation states that automatic daily database backups are provided for Pro, Team and Enterprise projects; Free projects should regularly export logical backups with `supabase db dump` and store them off-site. Do not assume a scheduled Supabase backup exists for this project.
- Supabase database backups do not include Storage object bytes. They include database metadata/pointers only. A recovery plan must separately preserve required Storage objects and verify object paths, MIME types, sizes and bucket policies.
- Point-in-Time Recovery is a paid add-on and is not part of the zero-unnecessary-spend plan. Do not enable it without an explicit cost review and owner approval.
- A restore into the existing production project causes downtime and can roll the database back, losing subsequent writes. Never use production restore as a rehearsal. Use a separate isolated target and sanitized test data.

References: [Supabase database backups](https://supabase.com/docs/guides/platform/backups) · [Supabase CLI db dump](https://supabase.com/docs/reference/cli/supabase-db-dump) · [PITR pricing](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery)

### Current execution-environment limitation

The audit runtime currently has Node.js 22.16.0 and npm 10.9.0, but no Docker executable and no Supabase CLI. Therefore a local Supabase stack/restore has not been run. This is an environment limitation, not a test pass. Do not claim the project has a verified backup or restore until an actual export and restore rehearsal are completed.

### Zero-cost staged procedure (proposed; not yet executed)

1. Confirm the Supabase project plan and available dashboard backup/export controls; do not change plan or add-ons.
2. On an owner-controlled machine with Docker and a pinned, verified Supabase CLI, run the CLI help/version checks first, then create a logical schema/data dump using the documented CLI workflow. Keep the dump encrypted at rest and outside the public repository. Do not place database passwords, access tokens, service-role keys or secret values in the repo or logs.
3. Export only the database scope required for a recovery rehearsal. Preserve schema, roles/grants, RLS policies, functions, triggers, extensions, publications and cron definitions. Handle Auth identity restoration and secret/configuration dependencies as separate explicit recovery steps.
4. Inventory and separately back up Storage objects if recovery requires them; a database dump alone cannot restore object bytes. Keep member-upload content private and minimize copies of personal data.
5. Restore into a local Supabase stack or another already-approved isolated target. Do not create a hosted Supabase branch/project until the exact cost is known and the owner has approved it.
6. Apply no source migration blindly. Reconcile the restored schema against the live catalog and the repository migration effects; validate policies using distinct test identities and service-role/server paths.
7. Test critical flows: sign-up/confirmation, profile/photo access, post/comment visibility and moderation, group membership/roles, direct/group messaging, calls and invite lifecycle, notifications/email/web push, announcements, Spotlight, Premium product publication and image access, and admin authorization.
8. Record restore duration, data loss window, missing external configuration/secrets, Storage recovery result and test evidence. Only then define a release/rollback runbook.

No backup export, restore, branch creation, project creation, database write or production configuration change was performed during this audit.


## 16. Source migration archive is not a complete database bootstrap

A static DDL inventory of all 37 SQL files in the supplied source archive found only 12 `CREATE TABLE` statements across the tracked migrations (including private worker queues/state, Spotlight tables and web-push subscriptions). The archive contains no `CREATE TABLE` or base-schema definition for `businesses`, `ad_campaigns`, `premium_products` or `premium_entitlements`. Several migrations instead alter or attach policies/triggers/functions to pre-existing application tables, including `premium_products` and `ad_campaigns`.

Consequently, the 37-file migration directory is an incremental change set, not a self-contained bootstrap capable of recreating the live application database from an empty Postgres instance. The live 64-entry migration history also does not map one-to-one to the source filenames. A faithful 2.0 environment therefore requires a separately captured, reviewed schema baseline (tables, types, constraints, indexes, grants, RLS/policies, functions, triggers, extensions, publication memberships and cron definitions), followed by explicitly ordered, individually reconciled migrations. The baseline must not contain production member rows or secret values.

This is a release-blocking reproducibility gap, not a reason to run ad hoc DDL against production. Do not create a blank hosted project or branch to discover the missing schema. First generate and review a logical schema-only export through a controlled CLI environment, compare it with the source migrations, and produce a deterministic bootstrap package. A restore rehearsal must prove the package can recreate the required schema before application rebuild code is connected to it.
