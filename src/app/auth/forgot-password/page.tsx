import Link from "next/link";
import { Brand } from "@/components/brand";
import { PendingIconButton } from "@/components/pending-icon-button";
import { LoginEmailField } from "@/components/login-email-field";
import { requestPasswordReset } from "@/app/password-recovery-actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <Brand />
        <h1>Reset your password.</h1>
        <p>Enter the email address linked to your existing TIZIBANE account. We’ll send you a secure link to choose a new password.</p>
        {params.error && <div className="notice" role="alert">{params.error}</div>}
        {params.sent && (
          <div className="notice" role="status">
            If an account uses that email address, a password recovery link has been sent. Check your inbox and spam folder.
          </div>
        )}
        <form action={requestPasswordReset}>
          <div className="field">
            <label htmlFor="recovery-email">Email address</label>
            <LoginEmailField id="recovery-email" name="email" />
          </div>
          <PendingIconButton className="btn btn-primary" label="Send recovery link" pendingLabel="Sending…">Send recovery link</PendingIconButton>
        </form>
        <p><Link href="/login" style={{ color: "var(--gold2)" }}>← Back to sign in</Link></p>
      </section>
    </main>
  );
}
