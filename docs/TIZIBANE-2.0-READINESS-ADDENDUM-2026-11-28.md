# TIZIBANE Africa 2.0 — 28 November 2026 Readiness Addendum

**Branch:** `rebuild/tizibane-africa-2.0`  
**Scope:** Readiness evidence and current platform compatibility. Documentation only.

## Verified local baseline

The supplied Library source archive was extracted read-only and its existing automated test suite was run under Node v22.16.0:

```
node --experimental-strip-types --test tests/*.test.mjs
```

**Result: 34 passed, 0 failed.**

Coverage includes:
- Safe internal authentication redirect destinations and provider-error parsing.
- Comment moderation categories, evasion handling and ordinary-language false-positive checks.
- Navigation destination uniqueness, route existence and active-key consistency.
- Notification vibration defaults and push-onboarding dismissal/permission behaviour.

This is a unit-test baseline for the supplied source archive. It is not a fresh GitHub Actions run, production build, browser/device test, or end-to-end test against Supabase.

## Current Supabase platform compatibility notes

The current Supabase changelog reports:
- Supabase CLI v3 is local-by-default. Hosted changes require explicit remote targeting and confirmation; CI workflows must be deliberately adapted or pinned rather than assuming older CLI behaviour.
- Public-schema tables are no longer automatically exposed through the Data API by default. New tables must receive only the explicit grants needed by the application.
- Data API access has two separate controls: Postgres grants determine whether a role can reach an object; RLS policies determine which rows it can access. Both must be reviewed together.
- The announced November 10, 2026 TLS 1.2 CBC cipher removal has passed. Modern supported clients should be unaffected; legacy devices that only support the removed suites may fail to connect.

Official references:
- https://supabase.com/changelog
- https://supabase.com/changelog/cbc-tls-ciphers-deprecated
- https://supabase.com/docs/guides/api/securing-your-api
- https://supabase.com/docs/guides/database/secure-data

## Required 2.0 database rules

1. Never assume a new public table is reachable through the Data API.
2. For each new exposed table, explicitly document required role grants, RLS enablement, policies, indexes, constraints and ownership rules in the same reviewed migration.
3. Keep private worker/admin tables outside the exposed API boundary wherever practical.
4. Never expose Supabase service-role or secret keys in browser code or `NEXT_PUBLIC_*` variables.
5. Test each policy with at least two independent member accounts and a privileged server-side context.
6. Run the current Supabase security/performance advisors after staging migrations; interpret findings against intended access patterns instead of applying automatic fixes.
7. Do not replay the source migration directory against the live production database. The live migration history and source archive are not version-identical.

## Build and preview boundary

- The current rebuild branch contains audit/planning documentation only; it is not yet a new application build.
- The production Render service must remain untouched during implementation.
- A separate preview deployment must use the rebuild branch and a deliberately isolated configuration. Do not point unfinished code at production data for destructive or exploratory tests.
- Render's linked repository, deploy branch, environment-variable names and current deployed SHA are not yet independently verified through the supplied dashboard URL.
- No new paid Render or Supabase resource may be created without checking the quoted cost and obtaining the required approval.

## Next execution gates

- [ ] Finish the page → server action → table/RPC → RLS/trigger trace for every feature.
- [ ] Reconcile source migration effects against the live schema, not just timestamp/version IDs.
- [ ] Confirm the intended retention/ownership of the two live-only closed HTTP 410 Edge Functions.
- [ ] Confirm Auth URL/redirect/password settings and integration secret names without reading or recording secret values.
- [ ] Confirm Render's production branch/deployed SHA and establish a separate preview route.
- [ ] Establish backup/restore and rollback evidence before any production schema or deployment change.
- [ ] Begin the first independently testable application slice only after the above staging and recovery gates are satisfied.

## Session result

No application source, production database, Auth setting, Storage policy/object, Edge Function, cron job, Render setting, environment secret, or member record was changed during this addendum. No deployment or production release was performed.


## Additional blockers confirmed in the continued audit

- **Database bootstrap is incomplete:** the 37 tracked source migrations contain only 12 table-creation statements and do not define the base `businesses`, `ad_campaigns`, `premium_products` or `premium_entitlements` tables. The source migration folder is not sufficient to provision an empty database. A reviewed schema-only baseline is required before isolated rebuild validation.
- **Legacy advertising dependency:** the current Premium marketplace uses `premium_products`; `businesses` and `ad_campaigns` are older tables still referenced by the deployed `can_view_photo_object` SECURITY DEFINER helper. Preserve them until a dependency-safe deprecation decision is made.
- **Premium entitlement grant review:** `premium_entitlements` has RLS enabled and no policies, but `authenticated` still has SELECT/INSERT/UPDATE/DELETE table grants. RLS currently denies row access; do not call this grant-level server-only protection. Review and test grants in a separate approved security change.
- **Free-tier recovery:** Supabase documentation says automatic daily backups are for paid plans; Free projects should make regular CLI logical exports and keep off-site copies. Database backups exclude Storage object bytes. PITR is paid and is not approved for this project.
- **Local restore not yet executable in this audit runtime:** Docker and Supabase CLI are absent. No backup export or restore rehearsal has been completed. This is an explicit release gate, not a passed check.

Updated evidence: [Live backend audit, sections 14–16](TIZIBANE-2.0-LIVE-BACKEND-AUDIT.md).


## Migration-effect reconciliation and baseline definition update

The live backend audit now records the 37-file source DDL/DML inventory, the exact 15 source migration IDs absent from the 64-entry live migration ledger, the 22 shared IDs, and the live catalog snapshot (32 public + 10 private tables, 3 views, 66 functions, 37 triggers, 109 policies, 12 Realtime memberships and 4 cron jobs). These are inventory facts; object-definition parity is still being reconciled and no migration replay is approved.

The reproducible baseline specification is now explicit: PostgreSQL schemas/ownership, all application tables and dependent types/sequences/constraints/indexes, views, function bodies and security attributes, triggers, RLS and grants, publication memberships, cron jobs, Storage policies/bucket configuration and object bytes, Auth configuration, Edge Function source/runtime settings, secret names (never values), and a separately protected data/recovery package. The baseline remains unproven until a schema-only export is restored and verified in an isolated environment.

Updated evidence: [Live backend audit, sections 17–18](TIZIBANE-2.0-LIVE-BACKEND-AUDIT.md).
