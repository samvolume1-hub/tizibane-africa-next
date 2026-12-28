import Link from "next/link";
import { Brand } from "@/components/brand";

export const dynamic = "force-dynamic";

export default async function GuestRegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; destination?: string }>;
}) {
  const params = await searchParams;
  const message = params.reason === "session-bound"
    ? "Your current guest preview is already active. Return to TIZIBANE home to continue exploring, or create an account to unlock member features."
    : params.reason === "expired"
      ? "Your two-hour guest preview has expired. Start a new preview or join TIZIBANE."
      : params.reason === "captcha"
        ? "Please complete the security check to start a guest preview. If the check does not load, try again or create an account."
        : params.reason === "restricted"
          ? "This area is reserved for TIZIBANE members. Create your free account to unlock the full community."
          : params.reason === "invalid"
            ? "That guest destination is not available."
            : "Guest preview could not be started right now. You can still create an account or sign in.";

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ width: "min(100%, 560px)", padding: "clamp(24px, 5vw, 42px)", borderRadius: 24, border: "1px solid rgba(132,109,166,.24)", background: "var(--card-background, rgba(255,255,255,.9))", boxShadow: "0 18px 48px rgba(53,36,77,.1)" }}>
        <Brand />
        <p style={{ margin: "26px 0 8px", color: "#8b6eb2", fontSize: 10, fontWeight: 900, letterSpacing: ".16em" }}>TIZIBANE AFRICA</p>
        <h1 style={{ margin: 0, fontSize: "clamp(25px, 5vw, 36px)", lineHeight: 1.15 }}>Welcome to TIZIBANE</h1>
        <p style={{ margin: "14px 0 22px", lineHeight: 1.65, color: "var(--muted-foreground, #6b6075)" }}>You're exploring as a guest. {message}</p>
        <div style={{ display: "grid", gap: 10 }}>
          <Link href="/signup" style={{ display: "grid", placeItems: "center", minHeight: 44, padding: "10px 16px", borderRadius: 11, background: "linear-gradient(135deg,#8d70b2,#6f568f)", color: "#fff", fontWeight: 800, textDecoration: "none" }}>Create an account</Link>
          <Link href="/login" style={{ display: "grid", placeItems: "center", minHeight: 44, padding: "10px 16px", borderRadius: 11, border: "1px solid rgba(126,102,164,.28)", color: "inherit", fontWeight: 750, textDecoration: "none" }}>Already a member? Sign in</Link>
          <Link href="/guest/start?destination=community" style={{ display: "grid", placeItems: "center", minHeight: 42, padding: "9px 16px", borderRadius: 11, border: "1px solid rgba(126,102,164,.22)", color: "#76589a", fontWeight: 750, textDecoration: "none" }}>Continue exploring as guest</Link>
        </div>
        <p style={{ margin: "20px 0 0", fontSize: 11, color: "var(--muted-foreground, #756a7f)" }}>Guest access is read-only. Posting, commenting, messaging, joining and other member actions require an account.</p>
        <p style={{ margin: "16px 0 0" }}><Link href="/" style={{ color: "#76589a", fontSize: 12, fontWeight: 800, textDecoration: "none" }}>← Return to TIZIBANE home</Link></p>
      </section>
    </main>
  );
}
