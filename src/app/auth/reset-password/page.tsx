import Link from "next/link";
import { Brand } from "@/components/brand";
import { PendingIconButton } from "@/components/pending-icon-button";
import { PasswordField } from "@/components/password-field";
import { createClient } from "@/lib/supabase/server";
import { updateRecoveredPassword } from "@/app/password-recovery-actions";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  let hasRecoverySession = false;

  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    hasRecoverySession = Boolean(user && !error);
  } catch {
    hasRecoverySession = false;
  }

  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <Brand />
        {hasRecoverySession ? (
          <>
            <h1>Choose a new password.</h1>
            <p>Set a new password for your existing TIZIBANE account. Your profile and community data will stay as they are.</p>
            {params.error && <div className="notice" role="alert">{params.error}</div>}
            <form action={updateRecoveredPassword}>
              <PasswordField id="new-password" name="password" label="New password" autoComplete="new-password" minLength={10} />
              <PasswordField id="confirm-password" name="confirmPassword" label="Confirm new password" autoComplete="new-password" minLength={10} />
              <p className="muted password-help">Use at least 10 characters and make sure both entries match.</p>
              <PendingIconButton className="btn btn-primary" label="Update password" pendingLabel="Updating…">Update password</PendingIconButton>
            </form>
          </>
        ) : (
          <>
            <h1>Recovery link expired.</h1>
            <p>This link is invalid, expired, or has already been used. Request a fresh recovery email to continue with your existing account.</p>
            <p><Link href="/auth/forgot-password" className="btn btn-primary">Request a new link</Link></p>
          </>
        )}
        <p><Link href="/login" className="muted">← Back to sign in</Link></p>
      </section>
    </main>
  );
}
