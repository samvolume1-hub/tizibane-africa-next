# TIZIBANE Africa 2.0 — Server Action to Data Trace

**Audit date:** 28 November 2026  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Source:** Read-only static inspection of the supplied `tizibane-africa-next-main.zip`, cross-checked against the existing route dependency map and live-backend audit.  
**Change scope:** Documentation only. No application code, database, Auth records, Storage objects, secrets, or deployments were changed.

## 1. Purpose and limits

This trace connects each Next.js server-action module and API route to the Supabase tables, RPCs and Storage buckets it directly calls. It is intended to prevent a visual rebuild from accidentally omitting a data dependency or bypassing an existing authorization boundary.

A direct source reference is not proof that the live RLS policy is correct or that a complete user journey passes. The action-level authorization review and two-account privacy tests remain separate release gates.

## 2. Server-action dependency inventory

| Source module | Direct tables | RPCs | Storage |
|---|---|---|---|
| `src/app/auth-actions.ts` | `posts` | `is_current_platform_admin` | `community-photos` |
| `home/announcements/announcement-actions.ts` | `community_announcements`, `announcement_comments`, `announcement_reactions` | `is_current_platform_admin`, `broadcast_platform_announcement` | — |
| `home/event-actions.ts` | `events`, `event_attendance` | `is_group_manager` | — |
| `home/group-actions.ts` | `groups`, `group_members` | — | `community-photos` |
| `home/group-feed-actions.ts` | `groups`, `group_members`, `posts`, `comments`, `post_reactions` | — | `community-photos` |
| `home/member-preference-actions.ts` | `member_preferences` | — | — |
| `home/member-profile-actions.ts` | `profiles`, `posts`, `comments`, `post_reactions`, `follows` | — | — |
| `home/message-actions.ts` | `conversations`, `conversation_members`, `messages`, `friendships` | — | — |
| `home/notification-actions.ts` | `notifications` | — | — |
| `home/people-actions.ts` | `friendships`, `follows` | — | — |
| `home/post-actions.ts` | `posts`, `comments`, `post_reactions` | — | `community-photos` |
| `home/premium/actions.ts` | `premium_products` | `is_current_platform_admin` | `premium-marketplace` |
| `home/premium/spotlight-actions.ts` | `spotlight_company_reviews`, `spotlight_submissions` | `is_current_platform_admin` | — |
| `home/profile-actions.ts` | `profiles` | — | `community-photos` |
| `home/push-actions.ts` | `web_push_subscriptions` | `register_web_push_subscription` | — |
| `home/safety-actions.ts` | `safety_reports`, `blocked_users`, `friendships`, `follows`, `posts` | — | — |
| `home/stories/actions.ts` | `stories` | — | `community-photos` |

The `community-photos` and `premium-marketplace` entries in the source scan are Storage bucket calls, not relational tables.

## 3. API route dependencies

| Route | Direct tables | Other critical dependency |
|---|---|---|
| `POST /api/calls` | `conversations`, `conversation_members`, `group_members`, `groups`, `profiles`, `call_sessions`, `call_participants` | Server-side JaaS token signing and call lifecycle |
| `PATCH /api/calls/[id]` | `call_sessions`, `call_participants` | Participant-only state transition |
| `POST /api/calls/[id]/token` | `call_sessions`, `call_participants`, `conversations`, `group_members`, `groups`, `profiles` | Server-side JaaS token signing |
| `POST /api/calls/group-conversation` | `groups`, `group_members`, `conversations`, `conversation_members` | Idempotent group conversation creation |
| `GET /api/spotlight-feed` | — | External RSS providers and bounded fetch/parse |
| `GET/POST /api/spotlight-publication` | `spotlight_company_reviews`, `spotlight_submissions` | Member submissions and editorial review |

Auth confirmation/callback routes also depend on Supabase Auth code/OTP exchange; they do not map to ordinary application tables.

## 4. Authorization and validation review priorities

The inspected server-action modules consistently use `supabase.auth.getUser()` before member-scoped writes, or a shared helper that does so. This is a useful baseline, but it is not sufficient by itself: every operation still relies on RLS, ownership filters, role checks and database constraints.

The following must be checked against the live catalog and then exercised with two independent member accounts:

1. **Admin operations:** announcements, premium products and Spotlight moderation must retain the server-side `is_current_platform_admin` check. The broadcast RPC must retain its deployed `auth.uid()` and platform-admin guard.
2. **Group authority:** group role changes, membership moderation, group events and group-feed moderation must preserve owner/manager/member distinctions. Check that a caller cannot promote themselves or another member through crafted form data.
3. **Messaging and calls:** direct messaging must retain conversation membership checks; call creation and token issuance must independently verify call and conversation/group membership.
4. **Ownership:** post, comment, story, profile-image and product-image mutations must remain owner/admin constrained at both action and RLS layers.
5. **Safety:** blocking must remove or neutralise existing friendship/follow relationships as intended, and blocked-member visibility must be tested in both directions.
6. **Push:** subscription registration must remain bound to the authenticated user and preserve endpoint uniqueness/cleanup semantics.
7. **Input validation:** verify UUIDs, enum values, lengths, MIME types, byte limits, and redirect destinations at the server boundary, not only in browser controls.

## 5. Image lifecycle and profile-photo finding

The inspected post, story, group-feed, profile and premium-product replacement flows generally follow the safe sequence:

1. validate the incoming file;
2. upload a new object under an owner-specific path;
3. update the database reference and confirm a row was returned;
4. remove the newly uploaded object if the database update fails;
5. only after the reference is saved, attempt to remove the previous object.

This aligns with the preservation rule that an old image must not be deleted before the replacement is confirmed. Storage cleanup failures are surfaced separately in several flows so that a saved record is not falsely reported as unsaved.

**Clarification required before changing profile-image behaviour:** `replaceProfileImage` currently writes the same uploaded object path to both `profiles.avatar_path` and `profiles.cover_path`; `removeProfileImage` clears both fields. The member-profile and people pages read/sign these fields independently. This may be an intentional single-photo design, or it may be an unfinished distinction between avatar and cover image. Do not silently split or alter it in the rebuild. Confirm the intended product behaviour before implementing any change.

The current profile upload limit is 2 MiB and accepts JPEG, PNG and WebP. Keep the 2 MiB storage ceiling; client-side compression should target a smaller size where image quality permits.


## 5A. Comment moderation coverage finding

A focused scan of all comment mutation actions found that:

- Main-feed comments (`comments`) call `moderateComment` on create and edit in `home/post-actions.ts`.
- Group-feed comments (`comments`) call `moderateComment` on create and edit in `home/group-feed-actions.ts`.
- Announcement comments (`announcement_comments`) validate ID and length, and constrain edits to the author, but `commentOnAnnouncement` and `updateAnnouncementComment` do **not** call `moderateComment`.
- The live-backend audit separately confirms that the database-level `tizibane_guard_comment_content` trigger/function is absent on both comment tables.

This means announcement comments currently have a weaker moderation path than ordinary and group comments, and there is no database trigger to close the gap for direct API writes. Treat this as a confirmed source-level coverage gap and a staging security test priority. Do not hot-patch production as part of the audit. Before any release, decide whether the same moderation policy should apply to announcement comments, implement the approved rule in the action and database layers, and test create/edit/direct-write bypass cases in an isolated environment.

## 6. Cross-check against live backend

The existing live-backend audit establishes that the active project contains the core application tables, private image buckets, call/message Realtime publication, notification queues, worker functions and cron schedules. It also records the migration-history drift and the absent database-level smart-comment guard.

Important consequences:

- Do not replay all repository migrations against production.
- Do not create a new database and assume it is an equivalent replacement.
- Do not broaden RLS policies to make a rebuild appear functional.
- Treat worker queues and private-schema tables as service-role boundaries unless catalog evidence proves otherwise.
- Keep the missing database-level comment guard as a staging-only remediation candidate until tested through direct API writes and every relevant mutation path.


## 6A. Live RLS and trigger cross-check (read-only catalog, 28 November 2026)

The following policies and trigger definitions were queried directly from the live project catalog. This is metadata inspection only; no member rows were selected and no database writes were run.

### Confirmed live policy boundaries

- **Announcement comments:** authenticated inserts require `author_id = auth.uid()` and a published, unexpired parent announcement. Reads are limited to published/unexpired announcements or platform admins. Updates require the author in both USING and WITH CHECK. Deletes are author-only or platform-admin. These policies constrain ownership and parent visibility, but they do not inspect comment text for prohibited content.
- **Ordinary comments:** inserts require the authenticated author and a parent post visible through `private.can_view_post`. Reads use the same post-visibility helper. Updates are author-only; deletes are author or group manager.
- **Messages:** insert requires the sender to be the current user, membership in the conversation, and no blocked participant in a direct conversation. Read requires conversation membership; update/delete are sender-only and membership-constrained.
- **Conversation membership:** reads are scoped to conversation/group membership. Direct-conversation inserts require creator authority, friendship, no block, and no existing other member; group inserts require active group membership or the separate group-owner call-conversation path. Leaving is limited to the current member; read-state updates retain the current user identity.
- **Calls:** call creation requires the caller to be the starter, a ringing status, conversation membership, and no block in direct conversations. Participant invites must be sent by the starter and match the session/conversation. Participant response is limited to that participant and an allowed status set. Session end is limited to the starter and valid terminal/active statuses.
- **Groups:** member joins require the caller's own user ID and the role `member`, with status constrained by public/open or private/approval group settings. Manager updates cannot target the group owner; owner and manager capabilities are separately constrained. A database trigger also guards role changes.
- **Profiles:** create/update policies bind the row ID to `auth.uid()`; reads pass through `private.can_view_profile` (with an explicit self-read condition).

These are positive catalog observations, not a substitute for adversarial two-account testing or inspection of every helper function body.

### Confirmed live triggers relevant to preserving behaviour

The live catalog includes triggers for:
- group-owner membership creation and group-member role-change enforcement;
- immutable post/comment/story ownership and parent placement;
- profile/post/group updated timestamps;
- 24-hour story expiry;
- profile, post and story photo-path owner guards;
- message inbox broadcasts, edited timestamps and delete broadcasts;
- notifications for friendship, messages, comments, reactions, follows, event attendance and group membership;
- activity recording for posts, comments, reactions, groups, events and attendance;
- notification-to-email and notification-to-web-push queueing;
- call participant/session lifecycle synchronisation;
- event group reassignment protection and announcement-comment ownership/parent reassignment protection.

The catalog does **not** show either `tizibane_comment_content_guard` on `public.comments` or `tizibane_announcement_comment_content_guard` on `public.announcement_comments`.

### Smart-comment migration clarification

The source migration `20261116140000_smart_comment_protection.sql` defines one shared normalizer/guard function and installs two triggers: one on `comments`, and one on `announcement_comments`. The live catalog has neither trigger/function installed. The migration is therefore designed to cover both comment tables, but its absence leaves both without that database-level text guard. Separately, the announcement comment server actions do not invoke the shared application moderation helper. Keep this as a staging-only test/remediation gate; do not apply the migration to production as part of this audit.

### Function privilege observations

The live catalog confirms:
- `public.broadcast_platform_announcement(uuid)` is SECURITY DEFINER, has an empty search path, and is executable by `authenticated` (as well as postgres/service_role). Its deployed body was separately checked in the earlier backend audit and includes `auth.uid()` plus `private.is_platform_admin` authorization. Preserve the authorization guard and explicitly review whether authenticated EXECUTE is the intended interface before any privilege change.
- `private.is_platform_admin(uuid)` and `private.is_group_manager(uuid)` are SECURITY DEFINER with an empty search path and have authenticated EXECUTE grants. They are used as authorization helpers in RLS. Verify schema exposure and function body semantics before any change; do not revoke or broaden grants blindly.
- Web-push batch claim/complete functions are SECURITY DEFINER with empty search paths and are granted to service_role/postgres, not authenticated. The member registration function is separately exposed through the public invoker wrapper; the private SECURITY DEFINER implementation is executable by authenticated and must remain bound to `auth.uid()` internally.

No function body, grant, policy, trigger or schema setting was changed.

## 7. Release-gate checklist

- [ ] Map each table in this trace to its live RLS policies, constraints and triggers.
- [ ] Confirm every SECURITY DEFINER RPC's deployed body, grants and caller trust boundary.
- [ ] Exercise each admin, group-owner, group-member and ordinary-member path with separate accounts.
- [ ] Verify message privacy and call token denial for non-members.
- [ ] Test block/unblock effects across feed, people, messages, notifications and profile visibility.
- [ ] Test image upload, failed DB save, successful replacement, and failed old-object cleanup without data loss.
- [ ] Resolve whether avatar and cover are intentionally one shared image or two distinct assets before changing profile-photo UI.
- [ ] Add end-to-end tests for all high-risk mutations; the existing 34 passing unit tests are not a substitute.
- [ ] Complete a reproducible isolated test environment and backup/restore plan before any production cutover.

**Conclusion:** This trace is a dependency-preservation aid, not a declaration that the application is ready to deploy. The rebuild must retain every listed action, route, RPC, bucket, and trust boundary unless a separately tested and approved product change replaces it.
