import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

type HomeGroup = { id: string; name: string; category: string };
type HomeEvent = { id: string; name: string; category: string; location: string; starts_at: string };

function initialsFromName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "M";
}

/**
 * Secondary Home content intentionally streams separately from the essential
 * feed. These public previews must never delay the member's primary feed path.
 */
export async function HomeOpportunityRail() {
  const supabase = await createClient();
  const [groupResult, eventResult] = await Promise.all([
    supabase.from("groups").select("id,name,category,description,visibility")
      .eq("visibility", "public").order("created_at", { ascending: false }).limit(3),
    supabase.from("events").select("id,name,category,location,starts_at,is_public")
      .eq("is_public", true).gte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true }).limit(2),
  ]);
  const featuredGroups = (groupResult.data ?? []) as HomeGroup[];
  const upcomingEvents = (eventResult.data ?? []) as HomeEvent[];

  return (
    <aside className="reference-right-rail" aria-label="Discover community opportunities">
      <section className="reference-rail-card">
        <div className="reference-rail-heading">
          <div><h2>Groups</h2></div>
          <span aria-hidden="true" className="reference-rail-sparkle">✧</span>
        </div>
        {featuredGroups.length ? featuredGroups.map((group) => (
          <Link className="reference-suggestion-row" href={"/home/groups/" + group.id} key={group.id}>
            <span className="reference-suggestion-icon">{initialsFromName(group.name)}</span>
            <span><strong>{group.name}</strong><small>{group.category || "Community group"}</small></span>
            <span className="reference-suggestion-arrow" aria-hidden="true">＋</span>
          </Link>
        )) : <p className="reference-rail-empty">No groups yet.</p>}
        <Link href="/home/groups" className="reference-rail-action">Explore all groups <span aria-hidden="true">→</span></Link>
      </section>
      <section className="reference-rail-card">
        <div className="reference-rail-heading">
          <div><h2>Upcoming</h2></div>
        </div>
        {upcomingEvents.length ? upcomingEvents.map((event) => (
          <Link className="reference-event-row" href={"/home/events#event-" + event.id} key={event.id}>
            <span className="reference-event-date">
              <strong>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</strong>
              <small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" }).toUpperCase()}</small>
            </span>
            <span><strong>{event.name}</strong><small>{[event.category, event.location].filter(Boolean).join(" · ") || "Community opportunity"}</small></span>
          </Link>
        )) : <p className="reference-rail-empty">No upcoming activities.</p>}
        <Link href="/home/events" className="reference-rail-action">Explore Funzone <span aria-hidden="true">→</span></Link>
      </section>
      <section className="reference-community-cta">
        <span aria-hidden="true">✧</span>
        <blockquote>“Great communities are built by people who choose to grow together.”</blockquote>
        <small>THE TIZIBANE SPIRIT</small>
      </section>
    </aside>
  );
}
