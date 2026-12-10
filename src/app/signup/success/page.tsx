import { Brand } from "@/components/brand";
import Link from "next/link";

export default function SignupSuccess() {
  return (
    <main className="auth-wrap">
      <section className="auth-card signup-success-card">
        <Brand />

        <div className="signup-success-mark" aria-hidden="true">✓</div>
        <p className="signup-step-label">STEP 1 — REGISTRATION REQUEST</p>
        <h1>Check your email to continue.</h1>
        <p>Your request has been received. If this address is eligible for a new account, TIZIBANE will send a confirmation message. If you already have an account, sign in or request a fresh confirmation email.</p>

        <div className="signup-step">
          <span>STEP 2 — EMAIL CONFIRMATION</span>
          <h2>Open the newest confirmation message.</h2>
          <p>Check your inbox and spam folder. Open the newest TIZIBANE confirmation email. To use the link in a different browser, the Supabase Confirm Signup email template must use TIZIBANE’s token-hash confirmation URL. The setup instructions are in the Auth email delivery guide.</p>
        </div>

        <div className="signup-step">
          <span>IF NO EMAIL ARRIVES</span>
          <h2>Do not create repeated accounts.</h2>
          <p>Return to sign in and request a fresh confirmation email. If no message arrives, the Auth email sender needs attention; a successful request alone does not confirm delivery.</p>
        </div>

        <Link className="btn btn-primary signup-success-button" href="/login">
          Open sign in / resend confirmation
        </Link>
      </section>
    </main>
  );
}
