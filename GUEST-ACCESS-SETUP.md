# TIZIBANE route-bound guest access

## Design

Royalty Music Hub opens one of five real TIZIBANE entry URLs through `/guest/start?destination=...`. A safe GET page checks whether the visitor is already a permanent member. Permanent members go straight to the destination. New visitors explicitly press **Continue as guest**, which submits a server action (POST) to create a Supabase anonymous identity and bind it to one destination for two hours. Link previews and crawlers cannot create guest accounts just by requesting the URL.

| Destination | Existing TIZIBANE route |
|---|---|
| Spotlight | `/home/connect` |
| Explore | `/home/people` |
| Business | `/home/premium` |
| Groups | `/home/groups` |
| Funzone | `/home/events` |

Guests receive only the read-only projection for their bound destination. They cannot access base tables or Storage directly, invoke TIZIBANE API routes, submit member Server Actions, or open other `/home` or Spotlight-detail routes. Existing permanent users continue through the existing member pages and policies.

## Existing public data surfaces reviewed

- All public and Storage tables currently have RLS enabled.
- Anonymous table-wide grants are reset by the migration. Only the safe public Spotlight columns used by the existing public detail pages are re-granted, along with the Storage object read permission needed for approved public artwork.
- Anonymous table and column-level INSERT / UPDATE / DELETE grants are removed. The existing public Spotlight read policies remain limited to approved submissions and published, unexpired official content.
- The member-only `conversation_unread_counts`, `group_member_counts` and `profile_social_counts` views explicitly return no rows for anonymous identities; permanent members retain their existing results.
- The existing public Spotlight detail pages were checked to confirm they select only the re-granted safe columns.
- Existing admin-only SECURITY DEFINER functions retain their platform-admin checks. Public invoker wrappers continue to rely on RLS.
- The deployed worker Edge Functions require their existing cron token or are closed. The live `account-management` Edge Function still needs the branch's explicit anonymous-user rejection deployed before anonymous sign-ins are enabled.

## Supabase Auth and Turnstile configuration

Before guest entry can work in the hosted project:

1. Register the production hostname `tizibane-africa-next.onrender.com` (and any separate preview hostname used for testing) with Cloudflare Turnstile (free).
2. Add the Turnstile **site key** to Render as `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
3. Configure the matching Turnstile **secret key** in Supabase Dashboard → Authentication → CAPTCHA.
4. Enable **Anonymous Sign-Ins** in Supabase Dashboard → Authentication → Sign In / Providers → Anonymous Sign-Ins.
5. Review Supabase anonymous sign-in rate limits.

The guest-start page renders Turnstile only for visitors who need a new anonymous identity. Existing anonymous sessions do not need to solve the challenge again. In production, the server action fails closed and does not create a new anonymous identity unless the public site key is configured. Keep Anonymous Sign-Ins disabled until the matching Render site key and Supabase secret are configured and Supabase Auth CAPTCHA verification is enabled.

Supabase anonymous users use the `authenticated` Postgres role, so the restrictive policies in the migration are mandatory.

## Deployment order

1. Review the migration and the five destination projections.
2. Apply the migration to a Supabase development environment first; do not apply directly to production.
3. Deploy the updated `account-management` Edge Function from `supabase/functions/account-management`; it must reject anonymous identities before guest sign-ins are enabled.
4. Set the Turnstile site key in Render and the matching secret in Supabase Auth.
5. Deploy the TIZIBANE application branch after CI and security review.
6. Enable Anonymous Sign-Ins and verify the five destinations, route switching denial, expiry, direct REST/Storage denial, API/Edge Function denial, and member/admin regression.
7. Promote the migration and application PR only after those checks pass.

The GitHub application deployment does not automatically apply the SQL migration or deploy the Edge Function. Those are separate Supabase operations. The migration does not change Welcome/Login pages, disable RLS, expose service-role credentials, or replace existing member policies.

## Registration and sign-in transition

- Signing in with an existing account replaces the anonymous session with the normal authenticated session.
- Creating an account first signs out the temporary anonymous identity, then uses the existing email/password signup and confirmation flow. Welcome and Login screens are unchanged.

## Anonymous account housekeeping

The two-hour application session expiry does not itself delete the Supabase Auth anonymous user. The guest session row is removed when that Auth user is deleted. Monitor anonymous-user growth and periodically review stale anonymous identities for cleanup. For this initial low-cost implementation, do not add a paid scheduler solely for cleanup; use a reviewed maintenance process and retain CAPTCHA / rate limits to reduce abuse.
