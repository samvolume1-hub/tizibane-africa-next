# TIZIBANE Africa 2.0 — Feature Preservation & Acceptance Matrix

**Status:** Mapping baseline prepared; source audit and acceptance verification still in progress.  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Production boundary:** This is documentation only. No production source, data, Auth, Storage, integrations, settings or deployment changed.

## Status key
- **Existing — schema/code evidence:** The current repository or live schema contains implementation evidence. This is not a claim that the live UI has passed a fresh test.
- **2.0 addition:** A new capability explicitly requested for the rebuild.
- **Audit/test pending:** Exact route/action wiring, edge cases or visual behaviour still need to be traced and tested before implementation.

## A. Identity, access and account continuity

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Register | Supabase email/password registration in `src/app/auth-actions.ts`; signup route; profile creation trigger. | New member receives one Auth UUID and one profile; confirmation email works; no duplicate profile. |
| Email confirmation | Confirm/callback/finish routes; registration redirect uses `/auth/confirm?next=/home`. | Gmail confirmation returns member to the app once, no welcome/sign-in loop; expired/used links show clear recovery. |
| Sign in / sign out | Email/password actions and login route. | Existing member signs in with existing credentials; sign-out clears session safely on shared device. |
| Resend confirmation | Existing auth action. | Resend is rate-safe, gives accurate feedback and does not create another account. |
| Password recovery | Recovery screen/component and auth callback routes exist; exact full flow requires source trace. | Request, email link, password update, expiry and session handling all pass. |
| Session continuity | Supabase Auth users and sessions already exist. | Existing Auth user IDs, credentials, confirmation state and sessions are not replaced by rebuild. |
| Platform admin | `is_current_platform_admin` RPC and private admin mapping exist. | Admin access derives from server-verified Supabase role; no client-side hardcoded email/password. |

## B. Member identity and social graph

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Member profiles | `profiles`, profile actions/routes, photo ownership guards and visibility RLS. | Profile fields, visibility, cover/profile photos and ownership remain intact. |
| People / connections | `friendships`, `follows`, `blocked_users`, `people-actions.ts`, people routes. | Requests, accept/decline, follow/unfollow, block/unblock and visibility rules remain correct across two accounts. |
| People You May Know | **2.0 addition**; mutual friendship/follow and shared explicit interests are available as safe candidate signals. | Explainable suggestions; exclude self, blocked users, hidden/ineligible profiles and already-connected users; dismiss/refresh controls. |
| Address-book discovery | **Optional 2.0 addition only**; not assumed to exist today. | Off by default; explicit just-in-time consent; minimise contact data; no silent upload; clear revoke/delete path; no permission means no contact access. |
| Member preferences | `member_preferences` with own-row RLS. | Store only necessary explicit interests and discovery controls; member can edit/reset preferences. |

## C. Community publishing and interaction

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Home/community feed | `posts`, `comments`, `post_reactions`, `community_activity`; Home route and post actions. | Feed ordering, visibility, pagination, empty/loading/error states and interactions pass. |
| Post photos | Private `community-photos` bucket; upload ownership guards; 2 MiB limit and JPEG/PNG/WebP. | Keep within 2 MiB, compress before upload, preserve object paths, delete replaced image only after confirmed replacement. |
| Comments/reactions | Comment/reaction tables, RLS and notification/activity triggers. | Create/edit/delete permissions, reaction toggles, counts and notifications pass. |
| Stories | `stories`, `story_views`, fixed 24-hour lifetime and photo ownership guards. | Story creation, view tracking, expiry and privacy pass; no video-story uploads. |
| Groups | `groups`, `group_members`, group actions/feed actions and group role guards. | Create/join/request/approve/leave, roles, group feed, cover photos and group privacy pass. |
| Events | `events`, `event_attendance`, event actions. | Create/edit/delete, RSVP, attendance visibility, group association and reminders pass. |
| Announcements | `community_announcements`, comments/reactions and admin broadcast queue. | Published visibility, admin-only management, member comments/reactions and broadcast delivery pass. |
| Moderation / blocking | `blocked_users`, `safety_reports`, comment moderation and ownership guards. | Block/report flows prevent unwanted contact/content; moderator actions are authorised and auditable. |

## D. Messaging, notifications and live calls

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Private/group messaging | `conversations`, `conversation_members`, `messages`; messaging actions and realtime publication. | Two-account and group messaging, membership isolation, unread state, edit/delete and reconnect pass. |
| Message realtime | Realtime publication includes messages and conversation members; inbox live refresh component. | Events arrive only for authorised conversation members; reconnect does not duplicate messages. |
| In-app notifications | `notifications`, notification actions, notification bell and sound settings. | Individual mark-read, mark-all-read, unread count, navigation and sound preferences pass. |
| Email notifications | Activity/Spotlight email queues and `activity-email-notification-worker`; Brevo API integration. | Queue retry/dedupe, correct recipient, unsubscribe/preferences and delivery failure handling pass. |
| Web push | `web_push_subscriptions`, push actions/settings and worker. | Permission is opt-in; subscribe/unsubscribe, invalid endpoint cleanup and delivery pass. |
| One-off admin broadcasts | Existing admin broadcast queue/function. | Admin-only, duplicate-safe, preview/confirmation and audit history pass. |
| 1:1 and group audio/video | Call sessions/participants, call APIs, JaaS token signing, call controls and realtime. | Authenticated membership, invite/accept/decline/end, permissions, reconnect, mobile/desktop and no call recording/storage. |
| Call lifecycle | Scheduled expiry and participant/session synchronisation triggers. | Expired invites close correctly; ended calls leave no stale active UI/session. |

## E. Spotlight and premium/community business

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Spotlight hub and topic feed | Spotlight hub/vertical feed components and feed API. | Six topics remain available, topic content is attributable and responsive. |
| Member submissions | Spotlight publication route, `spotlight_submissions` and review workflow. | Submit, review, approve/reject, publish and author visibility pass. |
| Company reviews | `spotlight_company_reviews` and admin/member read rules. | Review permissions, moderation and display pass. |
| Spotlight notifications | Notification sync Edge Function and scheduled sync job. | Existing notification digest/queue semantics retained; do not mistake this for article ingestion. |
| Spotlight automated stories | **2.0 addition**; no verified full ingestion pipeline today. | Approved RSS/authorised API sources, scheduled ingestion, dedupe, freshness/expiry, source attribution, original links, short accurate summaries and source-health monitoring. |
| Spotlight source manager | **2.0 addition**. | Admin can add/disable sources, assign topics, inspect last fetch/error, review uncertain items and remove sources. |
| Spotlight sensitive-topic review | **2.0 addition / policy gate**. | Politics and other sensitive/uncertain content must be queued for human review until a clear safe auto-publication policy is approved. |
| Spotlight image carousel | **2.0 addition**. | 3–4 optimised images max per topic; topic-level mix of horizontal scroll and gentle spring/pop-up; pause offscreen; reduced-motion support; no simultaneous frantic motion. |
| Premium advertising/products | `ad_campaigns`, `premium_products`, `premium_entitlements`, existing premium routes and private marketplace bucket. | Campaign submission/review, entitlement visibility, product management and image privacy pass. No paid payment gateway assumed without audit. |

### Business directory / business ownership

| Capability | Existing evidence / preserved contract | 2.0 acceptance gate |
|---|---|---|
| Businesses | Live Supabase includes `public.businesses` with RLS policies. The current source/route inventory does not yet establish its complete UI/action ownership. | Trace the schema, ownership policies, relationships to ad campaigns and Premium, and all routes/actions. Preserve it if active; classify as legacy only after owner and dependency review. |

## F. Discovery recommendations — 2.0 additions

### Content You May Be Interested In
- Recommend public/eligible posts, discussions, groups, events and topics using explicit interests, follows, group membership and permitted interactions.
- Never use private message contents as recommendation signals.
- Respect content visibility, blocks, group membership, user preferences and moderation state at query time.
- Provide dismiss/not-interested controls and preference reset.
- Acceptance: two accounts with different visibility and interests see only eligible content; dismissed items do not immediately reappear; no private content leaks through recommendation cards.

### People You May Know
- Candidate signals: mutual connections and shared member-selected interests.
- Optional contacts: separately permissioned, off by default, minimal processing and deletable.
- Acceptance: no self-suggestion, no blocked users, no already-connected suggestions, no private profile leakage, and explainable suggestion reasons.

## G. Visual, responsive and accessibility acceptance

The four owner-supplied reference images remain the visual authority: `LIGHT MODE.png`, `DARK MODE.jpg`, `TABLET MODE.png`, `DESKTOP.png`.
- Match the reference composition, navigation hierarchy, card placement, spacing, typography, surfaces, borders/shadows and image treatment.
- Verify light and dark themes at mobile, tablet and desktop widths; test portrait and landscape.
- Verify text contrast, keyboard focus, touch targets, screen-reader labels, loading/empty/error states and menu dismissal.
- Honour reduced-motion preference for all new carousels and transitions.
- Existing production locked pages/background remain untouched during this work.

## H. Platform, deployment and release safety

- Keep the existing Supabase project, Auth identities, DB relationships, Storage object paths, Realtime memberships, Edge Functions, cron jobs and integrations as preservation constraints.
- Preserve Render, GitHub Actions, PWA manifest/service worker and Android packaging; verify exact production/staging deployment boundary before any release.
- Secret values must never enter source, logs, reports or browser bundles. Audit variable/secret names only.
- No destructive production tests, production migrations, production configuration edits, merge or deployment without separate explicit approval.
- Required release gates: backup/restore rehearsal, migration compatibility review, automated tests, typecheck, lint, build, two-account privacy tests, mobile/tablet/desktop visual tests, PWA/APK checks, rollback rehearsal and owner approval.

## I. Remaining audit work before application code
1. Trace every nested route, server action, component and API handler to this matrix.
2. Inspect the complete current source and migration history, including auth recovery, admin, premium, push, email and calling edge cases.
3. Confirm Auth configuration, storage policies/object references, cron definitions and integration secret names without exposing values.
4. Complete asset visual review, rights confirmation and image metadata/size inventory.
5. Define source allowlist and admin-review rules for automated Spotlight publishing.
6. Establish safe staging and backup/restore strategy without incurring unapproved costs.
7. Only then freeze the 2.0 architecture and begin application implementation.

**Important:** This matrix records current evidence and required tests; it does not claim any unrun test has passed.

## J. Verified current-source gaps to carry into 2.0 implementation

- **People You May Know:** The current /home/people page fetches up to 80 profiles ordered by display name and supports search. The heading says “People you may know”, but the source does not calculate mutual-connection/shared-interest recommendations, explain suggestion reasons, or apply the full recommendation exclusion/dismissal contract. Treat the recommendation engine as a genuine 2.0 addition, not completed functionality.
- **Content You May Be Interested In:** No dedicated recommendation ranking or dismissal flow was found in the current source. Build this only from permitted public/eligible content and explicit interests; never use private messages.
- **Spotlight current feed:** /api/spotlight-feed already performs bounded request-time RSS aggregation: Google News RSS across the six topics and additional direct music RSS providers. It has request timeouts, byte limits, recency filtering, source labels, URL deduplication and cache headers. It does not persist a source registry or ingestion history, provide source-health/admin management, or offer a controlled editorial queue for uncertain/sensitive stories. The existing six-topic UI displays one static topic image per card; the 3–4 image topic carousel and motion controls remain 2.0 additions.
- **Business directory:** The live public.businesses table is not queried by any current app page/action found in the source scan. Preserve the live records and RLS; determine its product ownership and future route only after the Premium/ad-campaign relationship is explicitly mapped.
- These are source-level findings. No current production workflow was modified and no new functionality is represented as complete.
