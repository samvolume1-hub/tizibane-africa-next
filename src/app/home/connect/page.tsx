import { CommunityNavigation } from "@/components/community-navigation";
import { GuestDestinationView } from "@/components/guest-destination";
import { SpotlightHub } from "@/components/spotlight-hub";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SpotlightPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/guest/start?destination=spotlight");
  if (user.is_anonymous) return <GuestDestinationView destination="spotlight" />;

  return (
    <main className="app-layout">
      <CommunityNavigation active="connect" />
      <section className="app-main">
        <header className="topbar">
          <Link href="/home" className="back-link">↑ Up to Community home</Link>
          <span className="muted">TIZIBANE · SPOTLIGHT</span>
        </header>
        <div className="app-content">
          <SpotlightHub />
        </div>
      </section>
    </main>
  );
}
