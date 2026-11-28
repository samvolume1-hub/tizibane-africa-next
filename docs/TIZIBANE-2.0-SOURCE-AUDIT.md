# TIZIBANE Africa 2.0 — Source Archive Audit

**Audit date:** 28 November 2026  
**Repository:** `samvolume1-hub/tizibane-africa-next`  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Source archive:** Library file `tizibane-africa-next-main.zip` (21,605,420 bytes)  
**Asset archive:** Library file `TIZIBANE AFRICA 2.0 ASSETS.zip` (14,579,777 bytes)  
**Boundary:** Read-only source inspection. No production source, member data, database, Storage, Auth, Render configuration or deployment changed.

## 1. Verified source inputs

The Library contains both required archives and all four standalone design references. Both ZIP files were materialised and inspected locally without modifying their Library originals.

| Input | Size | SHA-256 |
|---|---:|---|
| `tizibane-africa-next-main.zip` | 21,605,420 bytes | `c9ab80b15d800c6ce14c7a9ac14eb99f31f3649b30e7ea4211160269048ada1f` |
| `TIZIBANE AFRICA 2.0 ASSETS.zip` | 14,579,777 bytes | `0299ee0c31e882aad0be44d36508909c11ce71c5285fc65a5cc9c9ff37985930` |

The source archive contains 297 ZIP entries (including directories) and 26,638,431 bytes uncompressed. It includes the Next.js application, Supabase migrations and Edge Functions, tests, Android/TWA files, CI workflows, documentation and public image assets. The asset archive contains 40 image files and 14,992,319 bytes uncompressed.

The four standalone design references are:
- `LIGHT MODE.png` — mobile light-mode visual target.
- `DARK MODE.jpg` — mobile dark-mode visual target.
- `TABLET MODE.png` — tablet visual target.
- `DESKTOP.png` — desktop visual target.

All four have been opened and visually inspected. The four are design references, not production content. The mock profile names, counts and activity metrics shown in the references must not be copied as real member data.

## 2. Source-code inventory

The extracted source archive contains:

| Area | Count | Evidence |
|---|---:|---|
| App pages | 24 | `src/app/**/page.tsx` |
| Route handlers | 8 | `src/app/**/route.ts` |
| Server-action modules | 17 | `src/app/**/*actions.ts` |
| React components | 30 | `src/components/**/*.tsx` |
| Supabase SQL migrations | 37 | `supabase/migrations/*.sql` |
| Supabase Edge Functions | 3 | `supabase/functions/*/index.ts` |
| Automated test files | 5 | `tests/*.mjs` |
| GitHub Actions workflows | 4 | `.github/workflows/*.yml` |

### App pages / routes

- Public and account: `/`, `/login`, `/signup`, `/signup/success`, `/auth/finish`.
- Authenticated: `/home`, `/home/activity`, `/home/announcements`, `/home/announcements/manage`, `/home/blocked`, `/home/connect`, `/home/events`, `/home/groups`, `/home/groups/[id]`, `/home/member/[id]`, `/home/messages`, `/home/messages/[id]`, `/home/notifications`, `/home/people`, `/home/premium`, `/home/premium/admin`, `/home/profile`, `/home/settings`, `/home/stories`.
- Route handlers: `/api/calls`, `/api/calls/[id]`, `/api/calls/[id]/token`, `/api/calls/group-conversation`, `/api/spotlight-feed`, `/api/spotlight-publication`, `/auth/callback`, `/auth/confirm`.

### Server-action modules

`auth-actions.ts`; `announcements/announcement-actions.ts`; `event-actions.ts`; `group-actions.ts`; `group-feed-actions.ts`; `member-preference-actions.ts`; `member-profile-actions.ts`; `message-actions.ts`; `notification-actions.ts`; `people-actions.ts`; `post-actions.ts`; `premium/actions.ts`; `premium/spotlight-actions.ts`; `profile-actions.ts`; `push-actions.ts`; `safety-actions.ts`; `stories/actions.ts`.

### Components

The 30 component files cover calling controls, navigation and page controls, authentication fields/forms, Spotlight hub/feed/publishing, push and notification settings/listeners, inbox/conversation realtime refresh, theme settings, image compression, installation/PWA UI, content menus, action confirmation, reactions, landing actions, brand and copyright elements. The exact component-to-route and prop/action wiring still needs to be traced in the feature matrix.

## 3. Important source-level findings

### Authentication callback path must be traced end to end

The source contains both `/auth/confirm` and `/auth/callback` route handlers, plus the `/auth/finish` page. Registration and resend-confirmation actions set the email redirect to `/auth/confirm?next=/home`. Do not simplify or rename these paths until token exchange, PKCE/session cookies, admin routing, expired links and the user's requested direct-to-app confirmation experience have been tested.

This source inventory corrects the abbreviated route list in earlier planning notes: auth route handlers are present even though they are not `page.tsx` files.

### Media limits and repository documentation

The source includes migration `20261106111009_limit_community_photo_bucket_to_two_mb.sql` and the upload implementation must be compared with the live Storage configuration before the final 2.0 upload contract is frozen. The README's stated 8 MiB limit must not override later migration/live configuration evidence. No upload limit or bucket setting is changed by this audit.

### Spotlight is multiple systems, not one

The code contains a read-only/article feed route, a separate publication/submission route, and a notification-sync Edge Function. These must remain separate in the architecture map. The notification scheduler is not proof that a trustworthy automated news-ingestion pipeline exists. The 2.0 ingestion feature therefore needs its own source registry, fetch/parse pipeline, canonical URL deduplication, source health, freshness/expiry, attribution, editorial review and failure monitoring.

### Build and runtime stack

The package declares Next.js 15.5.28, React 19.0.9, Supabase JS 2.118.0, Supabase SSR 0.12.7 and TypeScript 5.8.2. Available scripts include typecheck, production build and tests for auth, moderation, navigation, push onboarding and notification vibration. The Android folder contains TWA metadata and the repository contains PWA/service-worker and signed-release workflows. This inventory does not claim that any check has been run in this audit.

## 4. Deployment boundary — unresolved and release-blocking

The repository handover describes this codebase as a clean rebuild whose branch is not deployed and says production cutover is separate. The user's established hosting context identifies a Render service using this repository. These statements are not enough to determine whether the current Render service tracks `main`, a preview branch, or another revision.

Before any preview deployment or cutover, verify the Render service's linked repository, branch, latest deployed commit, build command, environment-variable NAMES (never values), and whether any service is production-facing. Do not change Render settings or deploy as part of this audit.

## 5. Preservation architecture implications

1. Keep the existing Supabase Auth project and UUIDs. No account migration or replacement sign-up.
2. Preserve database table relationships, RLS, triggers, RPCs, Realtime publication membership, scheduled jobs and Storage object paths. Map every migration before proposing schema changes.
3. Keep server-only secrets server-side. The source archive must be checked for accidental secret literals before any commit or public artifact is produced; never echo secret values in logs or reports.
4. Preserve existing JaaS token signing and conversation/group membership checks; no recording, transcription or persistent call media.
5. Preserve Brevo queue semantics, web-push opt-in, PWA service worker and Android signing/build identity.
6. Treat the current app's backgrounds and locked production pages as protected. New 2.0 UI is developed in isolation against the four reference images.
7. Do not publish the archive's people photographs until the owner confirms rights and intended placement. Keep originals unchanged and produce separate optimised derivatives only after approval.

## 6. Next audit tasks — ordered

- [ ] Trace each page to its layouts, components, server actions, API routes, database objects and RLS boundaries.
- [ ] Review all 37 migrations chronologically and reconcile them with live schema/history; do not replay migrations blindly.
- [ ] Inventory all live tables, columns, constraints, indexes, RLS policies, triggers, functions/RPCs, views, Realtime publications, cron jobs and Storage buckets/policies.
- [ ] Audit Auth URL configuration, confirmation, resend, password recovery, session restore and admin role resolution.
- [ ] Audit every external integration and secret NAME only: Render, Supabase, Brevo, JaaS, web push, GitHub Actions, PWA and Android.
- [ ] Verify the current deployment source and production/staging boundary.
- [ ] Complete the asset placement and publication-rights review.
- [ ] Define backup/restore rehearsal, migration compatibility and rollback strategy.
- [ ] Freeze the architecture and acceptance criteria before implementation.

**Current conclusion:** The required source and asset archives are now available from the Library; a fresh upload is not required. This is an audit baseline, not a claim that feature parity, live configuration, visual fidelity, or release readiness has passed.


## 7. Baseline automated test result

After the static inventory, the five Node test files were run together from the extracted archive using:

```bash
node --experimental-strip-types --test tests/*.test.mjs
```

**Result:** 34 tests passed, 0 failed. Coverage includes safe auth destinations and URL-fragment parsing, comment moderation categories/evasion cases, navigation route contracts, push onboarding and notification vibration.

The initial attempt without `--experimental-strip-types` failed because Node 22 does not load the imported TypeScript files by default; the repository's individual npm scripts correctly include this flag. `npm ci` did not complete within the available execution window, so dependencies were not installed. TypeScript typecheck and Next.js production build remain unverified. Do not treat the passing unit tests as proof of a passing build or full feature parity.
