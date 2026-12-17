# TIZIBANE route-bound guest access

## Design

Royalty Music Hub opens one of five real TIZIBANE routes through `/guest/start?destination=...`. The entry handler creates a Supabase anonymous identity and binds it to one destination for two hours. An active session cannot switch destinations.

| Destination | Existing TIZIBANE route |
|---|---|
| Spotlight | `/home/connect` |
| Explore | `/home/people` |
| Business | `/home/premium` |
| Groups | `/home/groups` |
| Funzone | `/home/events` |

Guests receive only the read-only projection for their bound destination. They cannot access base tables or Storage directly, invoke TIZIBANE API routes, submit Server Actions, or open other `/home` routes. Existing permanent users continue through the existing member pages and policies.

## Required Supabase Auth setting

Before guest entry can work in the hosted project, enable **Anonymous Sign-Ins** in Supabase Dashboard → Authentication → Sign In / Providers → Anonymous Sign-Ins. The current code intentionally fails closed if anonymous sign-in is disabled.

Before enabling anonymous sign-ins in production, configure Supabase CAPTCHA / Cloudflare Turnstile and review the project's anonymous sign-in rate limits. Supabase anonymous users use the `authenticated` Postgres role, so the restrictive policies in the migration are mandatory.

## Deployment sequence

1. Review the migration and the five destination projections.
2. Apply the migration to a Supabase development branch first; do not apply directly to production.
3. Enable Anonymous Sign-Ins and CAPTCHA in the intended environment.
4. Verify one guest per destination, wrong-destination denial, expiry, direct REST access, Storage access, API calls, Server Action POSTs, and existing permanent-member/admin regression tests.
5. Promote the migration and application PR only after those checks pass.

The migration does not change Welcome/Login pages, disable RLS, expose service-role credentials, or change existing member policies. It adds restrictive policies that exclude anonymous identities from direct table and Storage access; the dedicated private functions return only destination-approved fields.

## Registration and sign-in transition

- Signing in with an existing account replaces the anonymous session with the normal authenticated session.
- Creating an account first signs out the temporary anonymous identity, then uses the existing email/password signup and confirmation flow. Welcome and Login screens are unchanged.

## Required deployment order

1. Review and apply the SQL migration in a Supabase development environment.
2. Deploy the updated `account-management` Edge Function from `supabase/functions/account-management`. It must reject anonymous identities before guest sign-ins are enabled.
3. Deploy the TIZIBANE application branch after CI and security review.
4. Configure CAPTCHA / Turnstile and enable Anonymous Sign-Ins in Supabase Auth.
5. Test all five destinations and the negative security cases before merging the Royalty Music Hub gateway.

The GitHub application deployment does not automatically apply the SQL migration or deploy the Edge Function. Those are separate Supabase operations.

## Anonymous account housekeeping

The two-hour application session expiry does not itself delete the Supabase Auth anonymous user. The guest session row is removed when that Auth user is deleted. Monitor anonymous-user growth and periodically review stale anonymous identities for cleanup. For this initial low-cost implementation, do not add a paid scheduler solely for cleanup; use a reviewed maintenance process and retain CAPTCHA / rate limits to reduce abuse.
