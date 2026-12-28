import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { GuestStartForm } from "@/components/guest-start-form";
import { createClient } from "@/lib/supabase/server";
import { startGuestSession } from "./actions";
import { GUEST_ENTRY_DESTINATIONS, isGuestDestination } from "@/lib/guest-access";
import styles from "@/components/guest-destination.module.css";

export const dynamic = "force-dynamic";

export default async function GuestStartPage({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string }>;
}) {
  const params = await searchParams;
  const destinationParam = params.destination ?? "community";
  if (!isGuestDestination(destinationParam)) redirect("/guest/register?reason=invalid");
  const destination = destinationParam;
  const config = GUEST_ENTRY_DESTINATIONS[destination];

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const siteKey = user ? "" : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const guestEntryUnavailable = !user && process.env.NODE_ENV === "production" && !siteKey;

  // Existing members skip guest setup. A GET request never creates an identity.
  if (user && !user.is_anonymous) redirect(config.route);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Brand className={styles.brand} />
        <span className={styles.guestPill}>PUBLIC GUEST PREVIEW</span>
      </header>
      <section className={styles.intro}>
        <span className={styles.kicker}>TIZIBANE AFRICA · DISCOVER</span>
        <h1>{config.title}</h1>
        <p>{config.description}</p>
        <div className={styles.notice}>
          Explore approved public areas across TIZIBANE as a guest. You can move between sections and view public content, but posting, messaging, joining and other member actions require an account. Guest access expires after two hours.
        </div>
        <GuestStartForm destination={destination} action={startGuestSession} siteKey={siteKey} disabled={guestEntryUnavailable} />
        {guestEntryUnavailable && <p className={styles.meta}>Guest preview is temporarily unavailable while security verification is being configured. You can still create an account or sign in.</p>}
        <div className={styles.actions}>
          <Link href="/signup" className={styles.secondaryAction}>Create an account</Link>
          <Link href="/login" className={styles.secondaryAction}>Already a member? Sign in</Link>
        </div>
      </section>
      <footer className={styles.footer}>
        <Link href="/">← Back to TIZIBANE home</Link>
        <span>Guest access is read-only across approved public sections.</span>
      </footer>
    </main>
  );
}
