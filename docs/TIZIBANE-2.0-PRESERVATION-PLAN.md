# TIZIBANE Africa 2.0 — Preservation-First Rebuild Plan

**Status:** Preservation audit and mapping in progress; no application implementation started  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Baseline:** `main` at `6b04b5e0153512d7610f1f3db961da4717cbf92a`  
**Production rule:** Do not merge, deploy, change production configuration, apply production migrations, or modify production data without separate explicit approval.

## 1. Non-negotiable preservation contract

The rebuild must retain existing member identity and account continuity. Preserve existing Supabase Auth user IDs, account credentials and confirmation state, profiles, friendships, follows, posts, stories, groups, events, messages, notifications, moderation records, premium/admin entitlements, storage object paths and existing data relationships. Do not ask existing members to create replacement accounts.

Retain and verify existing integrations and capabilities: Supabase Auth/Database/Storage/Realtime/RPC/Edge Functions; Brevo email; JaaS/LiveKit audio/video calling; web push; Render hosting; GitHub Actions; PWA and Android packaging. Never expose secret values or copy them into source control.

No music uploads, hosted video uploads, video stories, call recording, call transcription or persistent call media. Preserve low-bandwidth behaviour and existing media constraints after verifying the live bucket settings.

## 2. New approved 2.0 product requirements

### People and content discovery
- “People You May Know” suggestions using safe signals such as mutual connections and shared interests.
- Optional device-contact matching only after explicit permission, with transparent consent, data minimisation, secure processing and a clear opt-out/delete path.
- “Content You May Be Interested In” recommendations for relevant community posts, groups, events and topics, with dismiss and preference controls.
- No hidden address-book harvesting and no use of private messages as recommendation signals.

### Spotlight image motion
- Up to 3–4 images per topic.
- Topic-level choice between gentle continuous horizontal scrolling and a restrained spring/bounce pop-up animation.
- Mix animation styles across topics; avoid simultaneous distracting motion.
- Pause/slow when off-screen, honour reduced-motion settings, and lazy-load optimised images.

### Spotlight automatic story updates
- Approved, reliable sources using RSS or authorised APIs wherever possible.
- Scheduled collection, deduplication, freshness checks, topic classification, source attribution and original-article links.
- AI may assist with classification and concise summaries, but must not invent facts or act as the source of truth.
- Admin source manager, health/last-fetch status, disable/remove controls and an approval/review path for sensitive or uncertain stories.
- Respect publisher copyright; do not republish full articles without permission.

## 3. Visual acceptance baseline

The four user-provided Library references are authoritative for the new 2.0 look:
- Mobile light mode: `LIGHT MODE.png`
- Mobile dark mode: `DARK MODE.jpg`
- Tablet: `TABLET MODE.png`
- Desktop: `DESKTOP.png`

Match the overall composition, responsive structure, navigation, spacing, typography, rounded surfaces, shadows, contrast and restrained purple/lavender palette. Validate all four layouts in both themes where applicable. Existing production locked pages/background remain untouched during the rebuild.

## 4. Audit gates before implementation

1. Map every route, component, server action, API route, client/server boundary and feature dependency.
2. Map Auth settings and flows; preserve existing user IDs and session semantics.
3. Inventory all schemas, tables, columns, constraints, indexes, RLS policies, triggers, functions/RPCs, views, Realtime publications, cron jobs and migrations.
4. Inventory Storage buckets, limits, MIME restrictions, policies and object-path references.
5. Inventory Edge Functions and their secrets by NAME only.
6. Inventory Brevo, JaaS/LiveKit, web-push, Render, GitHub Actions, PWA and Android configuration.
7. Verify current deployment source/commit and hosting boundary.
8. Establish backups and a tested rollback/recovery plan.
9. Build a feature parity matrix mapping every existing user-visible function to its 2.0 implementation and acceptance test.
10. Resolve contradictory documentation before treating any old note as authoritative.

## 5. Safety and release gates

- Work only on the isolated rebuild branch until a reviewed staging strategy exists.
- Never point unverified staging code at production for destructive testing.
- Do not create paid projects, branches or services without checking and presenting cost first.
- No production database migration, settings change, environment-secret change, merge or deployment without separate approval.
- Test registration, email confirmation, sign-in, sign-out, password reset, session restore and cross-device account continuity.
- Test privacy boundaries with at least two independent accounts.
- Run automated tests, typecheck, lint, production build and desktop/tablet/mobile visual checks.
- Cut over only after owner approval and a verified rollback path.

## 6. Implementation sequence after audit sign-off

Application implementation begins only after the audit, architecture, backup and staging gates are explicitly signed off. Build in independently testable vertical slices; do not replace the whole application in one unreviewable change.

| Phase | Scope | Required exit evidence |
|---|---|---|
| 0. Baseline freeze | Verify main SHA, working branch, current app behaviour, repository handover, deployment boundary and locked-page exclusions. | Baseline commit recorded; production boundary confirmed; no unreviewed source drift. |
| 1. Foundation | App shell, route protection, theme bootstrap, design tokens, responsive breakpoints, shared typography/surfaces and accessible navigation. | Four reference layouts reviewed at phone/tablet/desktop sizes; light/dark; keyboard/touch checks; locked welcome/sign-in/background scope explicitly protected. |
| 2. Identity and continuity | Registration, confirmation, resend, sign-in/out, recovery, session restore, profile bootstrap, admin role resolution. | Existing test account signs in without replacement; new-account flow and expired-link recovery pass; two-account privacy checks. |
| 3. Social graph and profiles | Profiles, profile media, People, friendships, follows, blocks, member preferences and profile visibility. | Ownership and RLS checks pass across at least two accounts; no private profile leakage. |
| 4. Publishing and community | Home feed, posts, photo compression/upload, reactions, comments, stories, groups, group feed, events and announcements. | Every create/edit/delete/join/RSVP/report path has loading, empty, error and success tests; image constraints and storage cleanup verified. |
| 5. Communication | Direct/group messaging, unread state, realtime refresh, notification centre, web push, email queues, sound preferences and calls. | Conversation membership isolation, notification dedupe, push opt-in/out, email queue retries and JaaS call lifecycle pass. |
| 6. Spotlight and discovery | Existing Spotlight hub/publication/article feed; approved-source article ingestion; People You May Know; Content You May Be Interested In; topic image carousels. | Source allowlist and editorial policy approved; source attribution/dedupe/freshness verified; privacy-safe recommendations; reduced-motion and lazy-load checks. |
| 7. Premium and administration | Premium advertising/products, admin review tools, announcements management, moderation and source-management interfaces. | Server-authorised admin access and private entitlement boundaries verified; no client-side role trust. |
| 8. Platform packaging | PWA manifest/service worker, install UX, Android TWA metadata/signing workflow, Render build/start configuration and CI. | Offline/cache behaviour reviewed; install checks and Android package identity preserved; secrets absent from client bundle and repository. |
| 9. Release candidate | Full regression, performance, accessibility, security, cross-device and rollback rehearsals. | CI green; production build; two-account privacy tests; screenshots at required viewports/themes; backup restore and rollback demonstrated. |
| 10. Controlled cutover | Owner-reviewed deployment plan, migration compatibility, monitored release and rollback readiness. | Explicit owner approval for each production change; no cutover until all release gates are evidenced. |

### Architecture guardrails

- Prefer the existing Next.js App Router, Supabase SSR and current server-action/API boundaries unless the audit demonstrates a concrete reason to change them.
- Keep authorization in server actions, route handlers, database RLS and narrowly scoped RPCs; UI visibility is never the security boundary.
- Treat database migrations as additive and backwards-compatible where possible. Never replay the historical migration directory against production or reset existing data.
- Reuse existing Supabase identities and storage object paths. Any unavoidable schema transformation needs a dry-run, backup, validation query and rollback plan.
- Use one shared source of truth for route metadata, feature entitlements and design tokens. Avoid global CSS overrides and avoid coupling page feature styles to the app shell.
- New discovery logic must operate only on data the member is permitted to see. Private message contents are excluded from recommendation signals.
- Spotlight ingestion uses an allowlisted source registry and canonical URL deduplication; sensitive or uncertain material is human-reviewed. AI summaries must link to and remain subordinate to the original source.
- Keep public static Spotlight imagery in optimised static assets rather than member-upload buckets unless a documented need proves otherwise.
- Every new animation must pause off-screen, honour reduced motion, avoid motion overload and preserve a useful static presentation.
- No music uploads, video-story uploads, call recording, call transcription or new paid infrastructure.

## 7. Kickoff audit findings

See the dated entry in `AI-INSPECTION-REPORT.md`. At kickoff the Supabase project was healthy; existing migrations and active Edge Functions were present. Security/performance advisor findings require review, not automatic production changes. The owner-supplied source and asset archives are now available in the Library and have been materialised for read-only inspection. See `docs/TIZIBANE-2.0-SOURCE-AUDIT.md`. The archive inventory is not a substitute for the remaining live configuration and feature-by-feature audits.

## 8. Mapping documents

- Feature preservation and acceptance matrix: `docs/TIZIBANE-2.0-FEATURE-PRESERVATION-MATRIX.md`.
- Owner asset-to-section manifest: `docs/TIZIBANE-2.0-ASSET-MANIFEST.md`.
- Source archive and route inventory: `docs/TIZIBANE-2.0-SOURCE-AUDIT.md`.
- Live Supabase schema, migration, Storage, Realtime, cron and advisor audit: `docs/TIZIBANE-2.0-LIVE-BACKEND-AUDIT.md`.\n- Page/API/server-action route dependency map: `docs/TIZIBANE-2.0-ROUTE-DEPENDENCY-MAP.md`.
- Audit log and dated evidence: `AI-INSPECTION-REPORT.md`.

These documents record evidence and planned acceptance gates; they do not claim that unrun tests or unverified live flows have passed.

## 9. Current state

- [x] User approved the preservation-first TIZIBANE 2.0 start.
- [x] Dedicated rebuild branch created from the verified current main commit.
- [x] Four design references inspected and recorded.
- [x] Existing source archive located in Library, extracted read-only and inventoried.
- [x] 40-image asset archive inventoried and reviewed in contact sheets; placement and rights approvals remain pending.
- [x] Initial read-only GitHub/Supabase inventory and feature-preservation matrix prepared.
- [x] Source archive inventory and route list recorded.
- [x] Read-only live Supabase metadata/catalog audit completed; migration and Edge Function drift documented.
- [ ] Full route-to-component/action/database trace and feature-by-feature audit.
- [ ] Reconcile the 64 live migration-history entries against the 37 source SQL files and live schema.
- [ ] Trace live-only Edge Functions, business directory and security-advisor findings.
- [ ] Complete external integration and deployment-boundary inventory.
- [ ] Backup and rollback plan.
- [ ] Final image selections, crop review and publication-rights confirmation.
- [ ] Staging strategy and explicit approval.
- [ ] Implementation and verification.
- [ ] Production cutover approval.
