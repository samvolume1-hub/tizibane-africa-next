# TIZIBANE Auth email delivery and cross-browser confirmation

This guide covers Supabase Auth messages (signup confirmation and password recovery). It is separate from the Brevo Edge Function used for Spotlight and member-activity notification emails.

## 1. Configure a real Auth SMTP sender

Supabase's built-in email sender is for development only. It restricts delivery to authorized project-team addresses and has best-effort delivery and strict rate limits. TIZIBANE is a public application, so configure custom SMTP:

1. Open Supabase Dashboard → TIZIBANE Africa → Authentication → Emails → SMTP Settings.
2. Enable custom SMTP.
3. Use the SMTP credentials from a verified transactional-email sender. For the existing Brevo account, use:
   - Host: `smtp-relay.brevo.com`
   - Port: `587` (STARTTLS)
   - Username: the Brevo SMTP login shown in the Brevo account (not the API key and not the sender address unless Brevo explicitly shows those as identical).
   - Password: the Brevo SMTP key (not the Brevo API key).
   - Sender email: an address verified in Brevo.
   - Sender name: `TIZIBANE Zambia`.
4. Save the settings. Keep the SMTP key in the Supabase dashboard only; never commit it or paste it into chat.
5. Confirm that the sender address is verified and that the Brevo account is enabled for transactional email. A freemail sender can be used if verified, but a domain-authenticated sender with SPF/DKIM/DMARC is strongly preferred for deliverability.

Do not use the existing `BREVO_API_KEY` Edge Function secret as the SMTP password. The API key and SMTP key are different credentials. Do not assume the Spotlight notification worker sends Auth confirmation emails.

## 2. Configure confirmation templates for cross-browser use

The app already has a server-side `/auth/confirm` route that verifies Supabase `token_hash` and writes the resulting session cookies in the browser that opened the email. This avoids depending on a PKCE verifier stored in the browser that originally registered.

In Supabase Dashboard → Authentication → Email Templates → Confirm signup, use a link that sends the token hash directly to the app:

```html
<h2>Confirm your TIZIBANE account</h2>
<p>Use the link below to confirm your email address and finish creating your account.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/home">Confirm email address</a></p>
```

For the Reset Password template, use:

```html
<h2>Reset your TIZIBANE password</h2>
<p>Use the link below to choose a new password for your account.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/reset-password">Reset password</a></p>
```

Set the Supabase Site URL to:

`https://tizibane-africa-next.onrender.com`

Keep the allowed redirect URL for the production app, including:

`https://tizibane-africa-next.onrender.com/**`

The templates use `{{ .TokenHash }}` and the server-side verification route. Do not replace these with a browser-only PKCE code flow if users must be able to open the email in a different browser or device.

## 3. Test the complete journey

Use a fresh email address that is not already registered:

1. Register once in Browser A.
2. Confirm that the Auth request created a user and that Supabase accepted the confirmation email request.
3. Receive the email in the mailbox. Check spam/quarantine and Brevo transactional logs if it is missing.
4. Open the email link in Browser B (a different browser/device with no TIZIBANE session).
5. Confirm that Browser B lands on `/home` with a valid authenticated session.
6. Sign out in Browser B. Sign in again with the same email and password.
7. Request password recovery and open that link in a different browser. Confirm that the reset page accepts the recovery session and that the new password works.
8. Verify that one Auth user and one matching profile exist for the new registration. Do not repeat registration attempts for the same address while mail delivery is being diagnosed.

A Supabase API response of HTTP 200 for `/signup`, `/resend`, or `/recover` means the request was accepted; it is not a delivery receipt. Check the transactional sender's delivery logs for delivered, deferred, bounced, blocked, and rejected events.

## 4. Security rules

- Keep email confirmation enabled.
- Never expose the Supabase service-role/secret key or SMTP credentials in the browser or repository.
- Do not disable confirmation to work around delivery problems.
- Do not mix Auth transactional mail with marketing mail.
- Configure CAPTCHA and sensible Auth rate limits before opening registration to a large public audience.
