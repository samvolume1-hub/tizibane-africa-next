# TIZIBANE app-wide guest exploration

## Experience

The TIZIBANE cover includes **Explore as Guest**. A visitor deliberately chooses this option, completes the security check when required, and enters the read-only guest overview at `/home`.

Guests can move between five approved public sections:

| Public section | Existing TIZIBANE route |
|---|---|
| Spotlight | `/home/connect` |
| Explore people | `/home/people` |
| Business listings | `/home/premium` |
| Public groups | `/home/groups` |
| Funzone events | `/home/events` |

The guest session is bound to the community scope for two hours, allowing navigation among those five read-only projections. Private member routes remain unavailable. Guest pages use narrowly scoped database read functions; they do not query member tables directly.

Guests can browse approved public information, but cannot post, comment, react, message, follow, send friend requests, join groups, RSVP, contact sellers through private details, or use member APIs and Server Actions. A restricted action or route leads to the existing registration/sign-in boundary.

## Security design

- Guest identities are Supabase anonymous users, never permanent member accounts.
- A GET request only displays the guest entry page. Anonymous identity creation happens only after an explicit POST from **Continue as guest**.
- Production guest creation fails closed until Cloudflare Turnstile is configured and Supabase Auth CAPTCHA verification is enabled.
- The database binds the anonymous identity to a two-hour community session.
- Middleware permits only the five approved GET destinations plus the guest overview. It blocks app API routes and all POST requests for anonymous users.
- A restrictive RLS policy is ANDed with existing member policies. Guest base-table access and anonymous writes remain denied.
- Five SECURITY DEFINER read projections expose only approved public fields; no private IDs, contact details, moderation fields or member-only signals are returned.
- The account-management Edge Function explicitly rejects anonymous identities.
- Signing in replaces the guest session with the member session. Registration closes the temporary anonymous session before using the existing email-confirmation flow.

## Supabase Auth and Turnstile configuration

Before guest entry can work in the hosted project:

1. Register the production hostname `tizibane-africa-next.onrender.com` (and any separate preview hostname used for testing) with Cloudflare Turnstile.
2. Add the Turnstile **site key** to Render as `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
3. Configure the matching Turnstile **secret key** in Supabase Dashboard → Authentication → CAPTCHA.
4. Enable **Anonymous Sign-Ins** in Supabase Dashboard → Authentication → Sign In / Providers → Anonymous Sign-Ins.
5. Review Supabase anonymous sign-in rate limits.

Keep Anonymous Sign-Ins disabled until the matching Render site key and Supabase secret are configured and CAPTCHA verification is enabled. Supabase anonymous users use the `authenticated` Postgres role, so the restrictive RLS migration is mandatory.

## Deployment order

1. Review the application code, read projections, middleware and SQL migration.
2. Apply the migration in a separate development Supabase environment first. Do not apply it directly to production.
3. Deploy the updated `account-management` Edge Function; it must reject anonymous identities before guest sign-ins are enabled.
4. Configure the Turnstile site key in the TIZIBANE Render service and the matching secret in Supabase Auth.
5. Deploy the application to a preview environment after CI and security review.
6. Verify the cover entry, all five guest sections, two-hour expiry, route switching, direct REST/Storage denial, API/Server Action denial, and permanent-member/admin regression.
7. Promote the migration and application only after those checks pass and production deployment is separately approved.

The application deployment does not automatically apply the SQL migration or deploy the Edge Function. These are separate Supabase operations. No production Supabase settings, policies, or data should be changed as part of code-only review.

## Anonymous account housekeeping

The two-hour application session expiry does not itself delete the Supabase Auth anonymous user. Monitor anonymous-user growth and periodically review stale identities for cleanup. Do not add a paid scheduler solely for cleanup; use a reviewed maintenance process and retain CAPTCHA and rate limits to reduce abuse.
