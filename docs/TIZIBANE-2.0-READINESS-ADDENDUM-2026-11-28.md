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
