import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { GuestStartForm } from "@/components/guest-start-form";
import { createClient } from "@/lib/supabase/server";
import { startGuestSession } from "./actions";
import styles from "@/components/guest-destination.module.css";

export const dynamic = "force-dynamic";

const DESTINATIONS = {
  spotlight: { title: "SPOTLIGHT", route: "/home/connect", description: "Stories, ideas and community highlights." },
  explore: { title: "EXPLORE", route: "/home/people", description: "Meet members who have chosen to make their profiles public." },
  business: { title: "BUSINESS", route: "/home/premium", description: "Discover published public business listings." },
  groups: { title: "GROUPS", route: "/home/groups", description: "Discover public groups and shared interests." },
  funzone: { title: "FUNZONE", route: "/home/events", description: "Find upcoming public events and activities." },
} as const;

export default async function GuestStartPage({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string }>;
}) {
  const params = await searchParams;
  const destination = params.destination as keyof typeof DESTINATIONS;
  const config = DESTINATIONS[destination];
  if (!config) redirect("/guest/register?reason=invalid");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Permanent members retain their normal authenticated access and skip the
  // guest confirmation step. A GET request never creates an anonymous user.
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
          Continue as a guest to view approved public content in this section. Guest access is read-only, limited to this destination and expires after two hours.
        </div>
        <GuestStartForm destination={destination} action={startGuestSession} siteKey={user ? "" : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />
        <div className={styles.actions}>
          <Link href="/signup" className={styles.secondaryAction}>Create an account</Link>
          <Link href="/login" className={styles.secondaryAction}>Already a member? Sign in</Link>
        </div>
      </section>
      <footer className={styles.footer}>
        <Link href="https://royalty-music-hub-spotlight-preview.onrender.com">← Back to Royalty Music Hub</Link>
        <span>Guests cannot post, comment, join groups, contact sellers or access private member areas.</span>
      </footer>
    </main>
  );
}
