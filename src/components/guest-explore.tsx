import Link from "next/link";
import type { ReactNode } from "react";
import { createGuestClient } from "@/lib/supabase/guest";
import styles from "./guest-explore.module.css";

export const GUEST_SECTIONS = [
  { slug: "spotlight", title: "Spotlight", label: "Discover", icon: "✦", accent: "gold", description: "Ideas, stories and community highlights worth discovering." },
  { slug: "people", title: "People", label: "People", icon: "◎", accent: "rose", description: "Meet members who have chosen to make their profiles public." },
  { slug: "business", title: "Business Hub", label: "Business", icon: "↗", accent: "green", description: "Discover local businesses, products and opportunities." },
  { slug: "groups", title: "Groups", label: "Groups", icon: "◇", accent: "violet", description: "Find communities, shared interests and your people." },
  { slug: "funzone", title: "FUNZONE", label: "FUNZONE", icon: "✺", accent: "blue", description: "Explore public events and what is happening around you." },
] as const;

export type GuestSection = (typeof GUEST_SECTIONS)[number]["slug"];

export function isGuestSection(value: string): value is GuestSection {
  return GUEST_SECTIONS.some((item) => item.slug === value);
}

type PublicProfile = { id: string; handle: string | null; display_name: string; avatar_color: string | null; initials: string | null; created_at: string };
type PublicGroup = { id: string; name: string; description: string; category: string; created_at: string };
type PublicEvent = { id: string; name: string; description: string; category: string; location: string; starts_at: string; ends_at: string };
type PublicProduct = { id: string; seller_type: string; product_name: string; category: string; description: string; price_zmw: number | string | null; seller_name: string; business_name: string | null; seller_location: string; is_featured: boolean; published_at: string | null };
type PublicReview = { id: string; title: string; company_name: string; category: string; body: string; source_url: string | null; published_at: string | null; is_pinned: boolean };
type PublicPick = { id: string; category: string; title: string; public_url: string; note: string; created_at: string };

function externalHttpsUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function dateLabel(value: string | null | undefined) {
  if (!value) return "Recently published";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently published" : date.toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" });
}

function GuestNavigation({ active = "" }: { active?: string }) {
  return (
    <header className={styles.topbar}>
      <Link href="/" className={styles.brand} aria-label="TIZIBANE home">
        <span className={styles.brandMark}><img src="/images/tizibane-app-icon-192.png" alt="" width="42" height="42" /></span>
        <span><strong>TIZIBANE</strong><small>AFRICA · CONNECT · GROW</small></span>
      </Link>
      <nav className={styles.navigation} aria-label="Guest exploration">
        <Link href="/explore" aria-current={!active ? "page" : undefined}>Explore</Link>
        {GUEST_SECTIONS.map((item) => (
          <Link key={item.slug} href={"/explore/" + item.slug} aria-current={active === item.slug ? "page" : undefined}>{item.label}</Link>
        ))}
      </nav>
      <div className={styles.accountActions}>
        <Link href="/login" className={styles.signIn}>Sign in</Link>
        <Link href="/signup" className={styles.joinButton}>Join TIZIBANE</Link>
      </div>
    </header>
  );
}

function GuestNotice() {
  return (
    <div className={styles.guestNotice}>
      <span className={styles.guestPill}>GUEST PREVIEW</span>
      <p>You’re exploring TIZIBANE as a guest. Browse public areas freely; member actions stay protected.</p>
    </div>
  );
}

function JoinPrompt({ action = "continue" }: { action?: string }) {
  return <Link className={styles.cardAction} href="/signup">Create an account to {action} <span aria-hidden="true">↗</span></Link>;
}

function EmptyState({ message }: { message: string }) {
  return <div className={styles.emptyState}><span aria-hidden="true">✦</span><p>{message}</p></div>;
}

export async function GuestExplore({ section }: { section?: GuestSection }) {
  const supabase = createGuestClient();
  const now = new Date().toISOString();

  if (!section) {
    const [peopleResult, groupsResult, eventsResult, productsResult, reviewsResult] = await Promise.all([
      supabase.from("profiles").select("id").limit(100),
      supabase.from("groups").select("id").limit(100),
      supabase.from("events").select("id").gte("ends_at", now).limit(100),
      supabase.from("premium_products").select("id").limit(100),
      supabase.from("spotlight_company_reviews").select("id").eq("status", "published").or("expires_at.is.null,expires_at.gt." + now).limit(100),
    ]);
    const overviewHasError = [peopleResult, groupsResult, eventsResult, productsResult, reviewsResult].some((result) => Boolean(result.error));
    const counts: Record<GuestSection, number> = {
      spotlight: reviewsResult.data?.length ?? 0,
      people: peopleResult.data?.length ?? 0,
      business: productsResult.data?.length ?? 0,
      groups: groupsResult.data?.length ?? 0,
      funzone: eventsResult.data?.length ?? 0,
    };
    return (
      <main className={styles.page}>
        <GuestNavigation />
        <div className={styles.content}>
          <GuestNotice />
          {overviewHasError && <p className={styles.loadingNote}>Some public previews are being prepared. You can still explore the available sections.</p>}
          <section className={styles.hero}>
            <span className={styles.eyebrow}>A COMMUNITY WITHOUT BORDERS</span>
            <h1>Welcome to TIZIBANE.</h1>
            <p>Take a look around, discover what’s happening and see where you belong. No account is needed to explore the public side of our community.</p>
            <div className={styles.heroActions}>
              <Link href="/explore/spotlight" className={styles.primaryAction}>Start exploring <span aria-hidden="true">↗</span></Link>
              <Link href="/signup" className={styles.secondaryAction}>Create your free account</Link>
            </div>
          </section>

          <section className={styles.sectionIntro}>
            <div><span className={styles.eyebrow}>THE TIZIBANE EXPERIENCE</span><h2>Choose where to explore.</h2></div>
            <p>These public areas are open to guests. Private spaces and member actions remain behind the sign-in boundary.</p>
          </section>
          <div className={styles.sectionGrid}>
            {GUEST_SECTIONS.map((item) => (
              <Link className={styles.sectionCard} href={"/explore/" + item.slug} key={item.slug}>
                <span className={styles.sectionCardTop}><span className={styles.sectionIcon} data-accent={item.accent} aria-hidden="true">{item.icon}</span><span className={styles.sectionNumber}>{String(GUEST_SECTIONS.indexOf(item) + 1).padStart(2, "0")}</span></span>
                <div className={styles.sectionCardCopy}><span className={styles.sectionLabel}>{item.label}</span><h3>{item.title}</h3><p>{item.description}</p></div>
                <span className={styles.sectionFooter}><span>{counts[item.slug]} public {counts[item.slug] === 1 ? "item" : "items"}</span><strong>Explore section <span aria-hidden="true">↗</span></strong></span>
              </Link>
            ))}
          </div>
          <section className={styles.bottomCta}>
            <div><span className={styles.eyebrow}>READY TO TAKE PART?</span><h2>Find your people. Build your community.</h2><p>Create an account to connect, post, message, join groups, RSVP and contact businesses.</p></div>
            <Link href="/signup" className={styles.primaryAction}>Join TIZIBANE <span aria-hidden="true">↗</span></Link>
          </section>
        </div>
      </main>
    );
  }

  let content: ReactNode;

  if (section === "spotlight") {
    const [reviewsResult, picksResult] = await Promise.all([
      supabase.from("spotlight_company_reviews")
        .select("id,title,company_name,category,body,source_url,published_at,is_pinned")
        .eq("status", "published")
        .or("expires_at.is.null,expires_at.gt." + now)
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(20),
      supabase.from("spotlight_submissions")
        .select("id,category,title,public_url,note,created_at")
        .order("created_at", { ascending: false })
        .limit(12),
    ]);
    const reviews = (reviewsResult.data ?? []) as PublicReview[];
    const picks = (picksResult.data ?? []) as PublicPick[];
    content = (
      <>
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>IDEAS · STORIES · HIGHLIGHTS</span><h1>Spotlight</h1><p>Discover published highlights and approved community recommendations.</p></div>
        <div className={styles.cardGrid}>
          {reviews.map((item) => {
            const source = externalHttpsUrl(item.source_url);
            return <article className={styles.contentCard} key={item.id}>
              <div className={styles.cardMeta}><span>{item.category}</span>{item.is_pinned && <strong>FEATURED</strong>}</div>
              <h2>{item.title}</h2><p className={styles.cardSubhead}>{item.company_name} · {dateLabel(item.published_at)}</p>
              <p>{item.body}</p>
              {source && <a className={styles.textLink} href={source} target="_blank" rel="noopener noreferrer">Read original source ↗</a>}
            </article>;
          })}
          {picks.map((item) => {
            const source = externalHttpsUrl(item.public_url);
            return <article className={styles.contentCard} key={item.id}>
              <div className={styles.cardMeta}><span>{item.category}</span><strong>COMMUNITY PICK</strong></div>
              <h2>{item.title}</h2>{item.note && <p>{item.note}</p>}
              {source && <a className={styles.textLink} href={source} target="_blank" rel="noopener noreferrer">Explore recommendation ↗</a>}
            </article>;
          })}
        </div>
        {reviews.length + picks.length === 0 && <EmptyState message={reviewsResult.error || picksResult.error ? "The public Spotlight preview is temporarily unavailable. Please try again shortly." : "There are no public Spotlight features to show right now. Check back soon."} />}
      </>
    );
  } else if (section === "people") {
    const result = await supabase.from("profiles")
      .select("id,handle,display_name,avatar_color,initials,created_at")
      .order("created_at", { ascending: false }).limit(60);
    const people = (result.data ?? []) as PublicProfile[];
    content = (
      <>
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>PUBLIC MEMBER DIRECTORY</span><h1>People</h1><p>Meet members who have chosen to make their profiles visible to everyone.</p></div>
        <div className={styles.cardGrid}>
          {people.map((person) => {
            const initials = person.initials || person.display_name.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase();
            return <article className={styles.personCard} key={person.id}>
              <span className={styles.avatar} style={{ backgroundColor: person.avatar_color || "#d9b65d" }}>{initials || "TZ"}</span>
              <div><h2>{person.display_name}</h2><p>{person.handle ? "@" + person.handle : "TIZIBANE member"}</p></div>
              <JoinPrompt action="connect with members" />
            </article>;
          })}
        </div>
        {people.length === 0 && <EmptyState message={result.error ? "The public people directory is temporarily unavailable. Please try again shortly." : "No public member profiles are available yet."} />}
      </>
    );
  } else if (section === "business") {
    const result = await supabase.from("premium_products")
      .select("id,seller_type,product_name,category,description,price_zmw,seller_name,business_name,seller_location,is_featured,published_at")
      .order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(40);
    const products = (result.data ?? []) as PublicProduct[];
    content = (
      <>
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>PUBLIC BUSINESS LISTINGS</span><h1>Business Hub</h1><p>Browse published listings from businesses and sellers. Seller contact details are reserved for members.</p></div>
        <div className={styles.cardGrid}>
          {products.map((product) => {
            const seller = product.seller_type === "business" ? (product.business_name || product.seller_name) : product.seller_name;
            const price = product.price_zmw === null ? null : "K" + Number(product.price_zmw).toLocaleString("en-ZM", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            return <article className={styles.contentCard} key={product.id}>
              <div className={styles.cardMeta}><span>{product.category}</span>{product.is_featured && <strong>FEATURED</strong>}</div>
              <h2>{product.product_name}</h2>{price && <p className={styles.price}>{price}</p>}
              {product.description && <p>{product.description}</p>}
              <p className={styles.cardSubhead}>{seller} · {product.seller_location || "Zambia"}</p>
              <JoinPrompt action="contact this seller" />
            </article>;
          })}
        </div>
        {products.length === 0 && <EmptyState message={result.error ? "The public Business Hub preview is temporarily unavailable. Please try again shortly." : "There are no active public business listings to show right now."} />}
      </>
    );
  } else if (section === "groups") {
    const result = await supabase.from("groups")
      .select("id,name,description,category,created_at")
      .order("created_at", { ascending: false }).limit(60);
    const groups = (result.data ?? []) as PublicGroup[];
    content = (
      <>
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>PUBLIC COMMUNITIES</span><h1>Groups</h1><p>Discover public communities and the interests that bring people together.</p></div>
        <div className={styles.cardGrid}>
          {groups.map((group) => <article className={styles.contentCard} key={group.id}>
            <div className={styles.cardMeta}><span>{group.category}</span><strong>PUBLIC GROUP</strong></div>
            <h2>{group.name}</h2><p>{group.description || "A TIZIBANE community."}</p>
            <JoinPrompt action="join this group" />
          </article>)}
        </div>
        {groups.length === 0 && <EmptyState message={result.error ? "The public Groups preview is temporarily unavailable. Please try again shortly." : "No public groups are available yet. Be among the first to build a community."} />}
      </>
    );
  } else {
    const result = await supabase.from("events")
      .select("id,name,description,category,location,starts_at,ends_at")
      .gte("ends_at", now).order("starts_at", { ascending: true }).limit(60);
    const events = (result.data ?? []) as PublicEvent[];
    content = (
      <>
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>PUBLIC EVENTS & ACTIVITIES</span><h1>FUNZONE</h1><p>See what’s coming up in the community. Guest browsing does not create an RSVP.</p></div>
        <div className={styles.cardGrid}>
          {events.map((event) => <article className={styles.contentCard} key={event.id}>
            <div className={styles.cardMeta}><span>{event.category}</span><strong>PUBLIC EVENT</strong></div>
            <h2>{event.name}</h2><p>{event.description}</p>
            <p className={styles.cardSubhead}>{dateLabel(event.starts_at)} · {event.location || "Location to be announced"}</p>
            <JoinPrompt action="RSVP for this event" />
          </article>)}
        </div>
        {events.length === 0 && <EmptyState message={result.error ? "The public FUNZONE preview is temporarily unavailable. Please try again shortly." : "There are no upcoming public activities to show right now."} />}
      </>
    );
  }

  return (
    <main className={styles.page}>
      <GuestNavigation active={section} />
      <div className={styles.content}>
        <GuestNotice />
        {content}
        <section className={styles.bottomCta}>
          <div><span className={styles.eyebrow}>TAKE THE NEXT STEP</span><h2>Enjoying the preview?</h2><p>Create a free account to take part, connect with people and unlock the member experience.</p></div>
          <Link href="/signup" className={styles.primaryAction}>Create your account <span aria-hidden="true">↗</span></Link>
        </section>
      </div>
    </main>
  );
}
