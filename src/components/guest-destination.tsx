import Link from "next/link";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/server";
import { GUEST_DESTINATIONS, type GuestDestination } from "@/lib/guest-access";
import styles from "./guest-destination.module.css";

export type { GuestDestination } from "@/lib/guest-access";

type GuestRow = Record<string, string | number | boolean | null>;
const guestSections = Object.entries(GUEST_DESTINATIONS) as Array<
  [GuestDestination, (typeof GUEST_DESTINATIONS)[GuestDestination]]
>;

function textValue(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function safeExternalUrl(value: unknown) {
  try {
    const parsed = new URL(textValue(value).trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function dateValue(value: unknown) {
  const date = new Date(textValue(value));
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" });
}

function GuestSectionNavigation({ active }: { active?: GuestDestination }) {
  return (
    <nav className={styles.sectionNav} aria-label="Guest preview sections">
      <Link href="/home" className={styles.sectionLink} aria-current={!active ? "page" : undefined}>Overview</Link>
      {guestSections.map(([destination, config]) => (
        <Link
          key={destination}
          href={config.route}
          className={styles.sectionLink}
          aria-current={active === destination ? "page" : undefined}
        >
          {config.title}
        </Link>
      ))}
    </nav>
  );
}

function GuestCard({ destination, row }: { destination: GuestDestination; row: GuestRow }) {
  if (destination === "explore") {
    const name = textValue(row.display_name) || "TIZIBANE member";
    const initials = textValue(row.initials) || name.slice(0, 1).toUpperCase();
    const suppliedAvatarColor = textValue(row.avatar_color);
    const avatarColor = /^#[0-9a-f]{3,8}$/i.test(suppliedAvatarColor) ? suppliedAvatarColor : "#8c78b8";
    return (
      <article className={styles.item}>
        <div className={styles.personAvatar} style={{ backgroundColor: avatarColor }}>
          {initials.slice(0, 3)}
        </div>
        <div className={styles.itemCopy}>
          <h3>{name}</h3>
          {row.handle && <p className={styles.handle}>@{textValue(row.handle)}</p>}
          {row.bio && <p>{textValue(row.bio)}</p>}
          {row.location && <span className={styles.meta}>{textValue(row.location)}</span>}
        </div>
      </article>
    );
  }

  if (destination === "business") {
    const price = row.price_zmw === null ? "" : `K${Number(row.price_zmw).toLocaleString("en-ZM", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return (
      <article className={styles.item}>
        <span className={styles.eyebrow}>{textValue(row.category) || "Local listing"}</span>
        {row.is_featured === true && <span className={styles.featured}>FEATURED</span>}
        <h3>{textValue(row.product_name)}</h3>
        {price && <strong className={styles.price}>{price}</strong>}
        {row.description && <p>{textValue(row.description)}</p>}
        <span className={styles.meta}>
          {[textValue(row.seller_label), textValue(row.seller_location)].filter(Boolean).join(" · ")}
        </span>
      </article>
    );
  }

  if (destination === "funzone") {
    return (
      <article className={styles.item}>
        <span className={styles.eyebrow}>{textValue(row.category) || "Community activity"}</span>
        <h3>{textValue(row.name)}</h3>
        {row.description && <p>{textValue(row.description)}</p>}
        <span className={styles.meta}>
          {[textValue(row.location), dateValue(row.starts_at)].filter(Boolean).join(" · ")}
        </span>
      </article>
    );
  }

  if (destination === "groups") {
    return (
      <article className={styles.item}>
        <span className={styles.eyebrow}>{textValue(row.category) || "Community group"}</span>
        <h3>{textValue(row.name)}</h3>
        {row.description && <p>{textValue(row.description)}</p>}
        <span className={styles.meta}>Public group</span>
      </article>
    );
  }

  const destinationUrl = safeExternalUrl(row.destination_url);
  return (
    <article className={styles.item}>
      <span className={styles.eyebrow}>
        {textValue(row.content_type) === "official" ? "TIZIBANE ORIGINALS" : textValue(row.category) || "COMMUNITY STORY"}
      </span>
      <h3>{textValue(row.title)}</h3>
      {row.summary && <p>{textValue(row.summary)}</p>}
      <div className={styles.itemFooter}>
        {destinationUrl && (
          <a href={destinationUrl} target="_blank" rel="noopener noreferrer">
            Explore story ↗
          </a>
        )}
        {row.published_at && <span className={styles.meta}>{dateValue(row.published_at)}</span>}
      </div>
    </article>
  );
}

function GuestJoinSection() {
  return (
    <section className={styles.join}>
      <div>
        <span className={styles.kicker}>UNLOCK THE FULL EXPERIENCE</span>
        <h2>Become part of TIZIBANE.</h2>
        <p>Create your free account to connect, participate, publish and access the full community.</p>
      </div>
      <div className={styles.actions}>
        <Link href="/signup" className={styles.primaryAction}>Create an account</Link>
        <Link href="/login" className={styles.secondaryAction}>Already a member? Sign in</Link>
      </div>
    </section>
  );
}

export function GuestCommunityHub() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Brand className={styles.brand} />
        <span className={styles.guestPill}>READ-ONLY GUEST PREVIEW</span>
      </header>
      <GuestSectionNavigation />
      <section className={styles.intro}>
        <span className={styles.kicker}>WELCOME TO TIZIBANE AFRICA</span>
        <h1>Explore the community.</h1>
        <p>Take a look around TIZIBANE. Browse public people profiles, local business listings, groups, upcoming activities and Spotlight stories.</p>
        <div className={styles.notice}>
          You're exploring as a guest. You can move between these public sections freely. Joining, posting, commenting, messaging, reacting and other member actions require a free account.
        </div>
      </section>
      <section className={styles.content} aria-label="Explore public TIZIBANE sections">
        <div className={styles.destinationGrid}>
          {guestSections.map(([destination, config], index) => (
            <Link key={destination} href={config.route} className={styles.destinationCard}>
              <span className={styles.destinationNumber}>{String(index + 1).padStart(2, "0")}</span>
              <span className={styles.eyebrow}>PUBLIC PREVIEW</span>
              <h2>{config.title}</h2>
              <p>{config.description}</p>
              <span className={styles.destinationAction}>Explore section <span aria-hidden="true">↗</span></span>
            </Link>
          ))}
        </div>
      </section>
      <GuestJoinSection />
      <footer className={styles.footer}>
        <Link href="/">← Back to TIZIBANE home</Link>
        <span>Read-only guest access expires after two hours.</span>
      </footer>
    </main>
  );
}

export async function GuestDestinationView({ destination }: { destination: GuestDestination }) {
  const config = GUEST_DESTINATIONS[destination];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(config.rpc);
  const rows = (Array.isArray(data) ? data : []) as GuestRow[];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Brand className={styles.brand} />
        <span className={styles.guestPill}>READ-ONLY GUEST PREVIEW</span>
      </header>
      <GuestSectionNavigation active={destination} />
      <section className={styles.intro}>
        <span className={styles.kicker}>TIZIBANE AFRICA · DISCOVER</span>
        <h1>{config.title}</h1>
        <p>{config.subtitle}</p>
        <div className={styles.notice}>
          You're exploring as a guest. Browse this section and move to another public area using the navigation above. Member features remain protected.
        </div>
      </section>

      <section className={styles.content} aria-label={config.title + " public content"}>
        {error ? (
          <div className={styles.empty} role="status">
            This public preview is temporarily unavailable. Please try again later.
          </div>
        ) : rows.length === 0 ? (
          <div className={styles.empty}>{config.empty}</div>
        ) : (
          <div className={styles.grid}>
            {rows.map((row, index) => (
              <GuestCard key={`${textValue(row.id) || textValue(row.handle) || textValue(row.name) || textValue(row.product_name) || "item"}-${index}`} destination={destination} row={row} />
            ))}
          </div>
        )}
      </section>

      <GuestJoinSection />
      <footer className={styles.footer}>
        <Link href="/home">← TIZIBANE guest overview</Link>
        <span>Read-only guest access expires after two hours.</span>
      </footer>
    </main>
  );
}
