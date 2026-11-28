# TIZIBANE Africa 2.0 — Route and Action Dependency Map

**Source:** `tizibane-africa-next-main.zip` from the Library, extracted read-only.  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Status:** First-pass static source trace. Import/table references below are direct source evidence; indirect dependencies, complete authorization paths and UI interaction tests remain open audit work.

## 1. Public and authentication routes

| Route | Source owner | Direct dependencies / behaviour | Preservation checks |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Brand, scroll reveal, landing contacts, welcome actions, Spotlight publishing, installation section. | Preserve approved welcome-page layout/background; verify every CTA and install link. |
| `/login` | `src/app/login/page.tsx` | `signIn`, `resendConfirmation`, password and email fields. | Existing account login, wrong password, unconfirmed email, resend, rate/error states. |
| `/signup` | `src/app/signup/page.tsx` | `signUp`, password field and form validation. | One Auth UUID/profile, duplicate email, password rules, confirmation email. |
| `/signup/success` | `src/app/signup/success/page.tsx` | Confirmation guidance and link back to sign-in/resend. | Correct state messaging; no false claim that confirmation is complete. |
| `/auth/confirm` | `src/app/auth/confirm/route.ts` | Verifies token hash or exchanges PKCE code; obtains user; checks platform admin; sets safe redirect destination. | Signup and resend templates, code/token variants, expired/used links, cookie/session propagation, safe `next`, admin destination. |
| `/auth/callback` | `src/app/auth/callback/route.ts` | Legacy code-exchange callback, user lookup, admin check and safe redirect. | Preserve compatibility until every existing email/deep link is accounted for. |
| `/auth/finish` | `src/app/auth/finish/page.tsx` | Browser-side fallback for auth links; calls `is_current_platform_admin`. | Session restoration, fragment-token compatibility, no confirmation/sign-in loop. |

Middleware currently refreshes Supabase sessions only for `/home/:path*`. Preserve that public-route boundary unless a tested security reason requires a change.

## 2. Authenticated page routes

| Route | Main purpose | Direct data / components / actions |
|---|---|---|
| `/home` | Community feed and post composer | `posts`, `comments`, `post_reactions`, `profiles`, `community_activity`, `community_announcements`, `events`, `groups`, `member_preferences`; post actions, content menu, report control, image compression, reaction picker. |
| `/home/activity` | Community activity overview | `community_activity`, `events`, `groups`. |
| `/home/announcements` | Published announcements and member interactions | `community_announcements`, `announcement_comments`, `announcement_reactions`, `profiles`; announcement actions and content menu. |
| `/home/announcements/manage` | Admin announcement management | `community_announcements`; admin RPC check and create/edit/status/pin/delete/broadcast actions. |
| `/home/blocked` | Blocked-member management | `blocked_users`, `profiles`, private `community-photos`; unblock and safety actions. |
| `/home/connect` | Spotlight hub | `SpotlightHub`; article feed and publication APIs are separate dependencies. |
| `/home/events` | Events and RSVP management | `events`, `event_attendance`, `groups`, `group_members`, `profiles`; event actions, management menu and timezone offset field. |
| `/home/groups` | Group discovery and membership | `groups`, `group_members`, `profiles`, private `community-photos`; create/join/leave/moderate group actions. |
| `/home/groups/[id]` | Group detail, member feed and calls | `groups`, `group_members`, `posts`, `comments`, `post_reactions`, `profiles`, private `community-photos`; group feed actions, safety actions, call controls. |
| `/home/member/[id]` | Member profile and posts | `profiles`, `follows`, `posts`, `comments`, `post_reactions`, private `community-photos`; member post/follow actions. |
| `/home/messages` | Canonical split-pane inbox | `conversations`, `conversation_members`, `messages`, `profiles`, `conversation_unread_counts`, private `community-photos`; conversation live refresh and message actions. |
| `/home/messages/[id]` | Legacy conversation URL compatibility | Validates UUID and redirects to `/home/messages?conversation=<id>`; do not remove without preserving old deep links. |
| `/home/notifications` | Notification centre and preferences | `notifications`, `profiles`, `member_preferences`, private `community-photos`; mark-read actions, sound settings, push settings. |
| `/home/people` | People search and social graph | `profiles`, `friendships`, `follows`, `blocked_users`, `member_preferences`, private `community-photos`; people, message, safety and preference actions. |
| `/home/premium` | Premium marketplace/product catalogue | `premium_products`, private `premium-marketplace` bucket; admin entitlement check and product carousel. |
| `/home/premium/admin` | Premium and Spotlight administration | `premium_products`, `spotlight_submissions`, `spotlight_company_reviews`; server-side admin check, product actions and Spotlight moderation. |
| `/home/profile` | Own profile editing | `profiles`, private `community-photos`; profile update, remove/replace image actions. |
| `/home/settings` | Member settings/theme | Theme settings component. Trace any indirect persistence before changing. |
| `/home/stories` | Story creation and viewing | `stories`, `profiles`, private `community-photos`; story actions and image compression. |

## 3. API route handlers

| Endpoint | Method(s) | Dependencies | Preservation / security contract |
|---|---|---|---|
| `/api/calls` | POST | `conversations`, `conversation_members`, `group_members`, `groups`, `profiles`, `call_sessions`, `call_participants`; JaaS token signing. | Authenticated conversation/group membership; invite and participant lifecycle; cleanup on partial failure. |
| `/api/calls/[id]` | PATCH | `call_sessions`, `call_participants`. | Only eligible participants can update their call state; ended sessions stay ended. |
| `/api/calls/[id]/token` | POST | `call_sessions`, `call_participants`, `conversations`, `group_members`, `groups`, `profiles`; JaaS signing. | Token is server-signed only after call and conversation/group membership checks. Never move signing keys to client code. |
| `/api/calls/group-conversation` | POST | `groups`, `group_members`, `conversations`, `conversation_members`. | Group owner/member eligibility, idempotent conversation reuse and correct membership. |
| `/api/spotlight-feed` | GET | External RSS providers; bounded fetch/parse pipeline. | Validate provider URLs, timeouts, payload sizes, freshness, dedupe and source attribution. This is not the member-submission endpoint. |
| `/api/spotlight-publication` | GET/POST | `spotlight_company_reviews`, `spotlight_submissions`. | Member submission and company-review publication/moderation; do not conflate with automated RSS ingestion. |
| `/auth/confirm` | GET | Supabase Auth code/OTP exchange. | Main email confirmation path. |
| `/auth/callback` | GET | Supabase Auth PKCE code exchange. | Legacy compatibility path. |

## 4. Server-action ownership

| Action module | Exported capabilities |
|---|---|
| `auth-actions.ts` | `signIn`, `signUp`, `resendConfirmation`, `signOut`, `createPost` (used by the Home composer). |
| `home/announcements/announcement-actions.ts` | Create/edit/status/pin/delete/broadcast announcements; create/edit/delete comments; react to announcements. |
| `home/event-actions.ts` | Create/update/delete events; update/cancel attendance. |
| `home/group-actions.ts` | Create/join/leave groups; moderate join requests; change roles/remove members; update group settings. |
| `home/group-feed-actions.ts` | Create/update/delete group posts/comments; reactions; replace/remove group-post photos. |
| `home/member-preference-actions.ts` | Toggle member preference. |
| `home/member-profile-actions.ts` | Like/unlike member posts; comment on member posts; follow/unfollow. |
| `home/message-actions.ts` | Start direct conversation; send direct message. |
| `home/notification-actions.ts` | Mark one notification read; mark all read. |
| `home/people-actions.ts` | Send/respond/cancel friend requests; end friendship; toggle follow. |
| `home/post-actions.ts` | React, comment, edit/delete post, replace/remove post photo, edit/delete comment. |
| `home/premium/actions.ts` | Create/publish/pause/delete/feature/update premium products; replace product photos. |
| `home/premium/spotlight-actions.ts` | Create/status-update company reviews; moderate Spotlight submissions. |
| `home/profile-actions.ts` | Update profile; remove/replace profile image. |
| `home/push-actions.ts` | Save/remove web-push subscription; dismiss onboarding. |
| `home/safety-actions.ts` | Report/block/unblock members; report posts. |
| `home/stories/actions.ts` | Create/update/delete stories; replace/remove story photo. |

Each action must be checked for: authentication, resource ownership, role/entitlement, RLS alignment, input validation, rate limiting where relevant, upload size/MIME checks, cleanup behaviour and revalidation/redirect behaviour. A visible button is not proof of a working or authorised action.

## 5. Critical shared dependencies

- **Navigation and app shell:** `CommunityNavigation`, `AppPageControls`, home layout and page-specific active keys. Preserve all destination routes and the current mobile/desktop navigation semantics while applying the new 2.0 design reference.
- **Image handling:** `CompressedImageForm` and private buckets. Maintain 2 MiB max, JPEG/PNG/WebP, responsive compression, ownership checks and replace-then-cleanup ordering.
- **Calls:** JaaS/LiveKit token signing, call session/participant records, Realtime publication and scheduled stale-invite expiry.
- **Notifications:** In-app rows, database triggers, activity email queue, web-push queue, Edge Functions and cron jobs. Preserve deduplication and user preferences.
- **Spotlight:** Hub, RSS article feed, member publication/review, notification sync and the proposed new automatic-source ingestion are distinct systems.
- **Admin:** `is_current_platform_admin` / private admin authorization is server/database verified. Never use a client-side email check or user-editable metadata for admin authority.

## 6. Open route-audit tasks

- [ ] Trace every page import to exact action calls and all client components.
- [ ] Trace every action to table/RPC/function, RLS policy and trigger.
- [x] Confirm `auth-actions.ts` `createPost` is actively used by the Home composer; keep it in the supported contract unless a tested consolidation is approved.
- [ ] Trace the `businesses` table to a page/action or classify it after dependency review.
- [ ] Add route-specific loading, empty, error, permission-denied and success acceptance cases.
- [ ] Run two-account privacy checks for profiles, posts, groups, messages, calls, stories, premium and blocked users.
- [ ] Verify all routes and deep links in both themes at phone, tablet and desktop sizes.

**Important:** This is a static source map, not a claim that the listed actions or routes have passed fresh end-to-end tests.
