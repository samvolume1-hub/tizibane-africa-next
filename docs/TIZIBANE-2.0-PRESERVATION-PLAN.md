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

## 6. Kickoff audit findings

See the dated entry in `AI-INSPECTION-REPORT.md`. At kickoff the Supabase project was healthy; existing migrations and active Edge Functions were present. Security/performance advisor findings require review, not automatic production changes. The owner-supplied source and asset archives are now available in the Library and have been materialised for read-only inspection. See `docs/TIZIBANE-2.0-SOURCE-AUDIT.md`. The archive inventory is not a substitute for the remaining live configuration and feature-by-feature audits.

## 7. Mapping documents\n\n- Feature preservation and acceptance matrix: `docs/TIZIBANE-2.0-FEATURE-PRESERVATION-MATRIX.md`.\n- Complete 40-file asset manifest: `docs/TIZIBANE-2.0-ASSET-MANIFEST.md`.\n- Audit log and evidence: `AI-INSPECTION-REPORT.md`.\n\nThe mapping is a documented baseline, not a claim that all acceptance tests have passed. Filename-level image assignments and secondary candidates still require full-size review and rights/placement confirmation.\n\n## 8. Current state

- [x] User approved the preservation-first TIZIBANE 2.0 start.
- [x] Dedicated rebuild branch created from the verified current main commit.
- [x] Four design references inspected and recorded.
- [x] Initial read-only GitHub/Supabase inventory completed.
- [ ] Full source and route audit.
- [ ] Complete backend/integration inventory.
- [ ] Backup and rollback plan.
- [ ] Asset folder inventory.
- [ ] Feature parity and acceptance test matrix.
- [ ] Staging strategy and explicit approval.
- [ ] Implementation and verification.
- [ ] Production cutover approval.
