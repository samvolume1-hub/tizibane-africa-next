import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ShareSpotlightButton, SpotlightEmbeddedMedia } from "@/components/spotlight-publishing";
import styles from "@/components/spotlight-hub.module.css";

const siteUrl = "https://tizibane-africa-next.onrender.com";
const shareImage = "/images/zfYl72ihl030o9SInNkzfy4-KiVQKN_NSxKvmFQPSJ_TsRvOTWXol0PwR-_i9ylJeocFChP4YecYSB8rj33c-3K7f8Z0MUJOfhDOS1AImcZOaZquQcuhHsjk56tioosY2XbBpKWUkKvAIGTI3NZcPHcvrDD588zSAZrotyamDJB9NUTqtNuOdiGMgZSIFdFi.jpg?v=2";

type SpotlightItem = {
  id: string;
  category: string;
  title: string;
  public_url: string | null;
  note: string | null;
  created_at: string;
  image_paths?: string[];
  image_urls?: string[];
};

async function getApprovedSpotlight(id: string): Promise<SpotlightItem | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  const supabase = await createClient();
  let { data, error } = await supabase.from("spotlight_submissions")
    .select("id,category,title,public_url,note,image_paths,created_at")
    .eq("id", id).eq("status", "approved").maybeSingle();

  // Older approved link-only submissions remain shareable before the artwork migration.
  if (error?.code === "42703" && error.message.toLowerCase().includes("image_paths")) {
    const legacy = await supabase.from("spotlight_submissions")
      .select("id,category,title,public_url,note,created_at")
      .eq("id", id).eq("status", "approved").maybeSingle();
    data = legacy.data ? { ...legacy.data, image_paths: [] } : null;
    error = legacy.error;
  }
  if (error || !data) return null;

  const paths = Array.isArray(data.image_paths) ? data.image_paths : [];
  const { data: signed } = paths.length
    ? await supabase.storage.from("spotlight-submissions").createSignedUrls(paths, 60 * 60)
    : { data: [], error: null };
  // A temporary artwork-signing issue must not make an otherwise approved share link disappear.

  return {
    ...data,
    image_urls: (signed ?? []).map(item => item.signedUrl).filter((url): url is string => Boolean(url)),
  } as SpotlightItem;
}

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const item = await getApprovedSpotlight(id);
  if (!item) return { title: "Spotlight content unavailable | TIZIBANE Africa", robots: { index: false, follow: false } };
  const description = (item.note || `Discover ${item.title} in TIZIBANE Africa Community Spotlight.`).slice(0, 220);
  const url = `${siteUrl}/spotlight/${item.id}`;
  return {
    title: `${item.title} | TIZIBANE Spotlight`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article", url, siteName: "TIZIBANE Africa",
      title: item.title, description,
      images: [{ url: item.image_urls?.[0] ?? shareImage, alt: item.title }],
    },
    twitter: { card: "summary_large_image", title: item.title, description, images: [item.image_urls?.[0] ?? shareImage] },
  };
}

export default async function PublicSpotlightPage({ params }: PageProps) {
  const { id } = await params;
  const item = await getApprovedSpotlight(id);
  if (!item) notFound();

  return (
    <main className={styles.publicSpotlightPage}>
      <header className={styles.publicSpotlightHeader}>
        <Link href="/">TIZIBANE Africa</Link>
        <span>COMMUNITY SPOTLIGHT</span>
      </header>
      <article className={styles.publicSpotlightCard}>
        <span className={styles.publicSpotlightKicker}>{item.category}</span>
        <h1>{item.title}</h1>
        {item.image_urls?.length ? (
          <div className={styles.communityPickImages}>
            {item.image_urls.map((url, index) => <img key={url} src={url} alt={`${item.title} — artwork ${index + 1}`} />)}
          </div>
        ) : null}
        {item.note ? <p className={styles.publicSpotlightNote}>{item.note}</p> : null}
        {item.public_url && item.public_url !== "https://tizibane-africa-next.onrender.com/home/connect"
          ? <SpotlightEmbeddedMedia url={item.public_url} title={item.title} />
          : null}
        <ShareSpotlightButton id={item.id} title={item.title} note={item.note ?? ""} />
        <p className={styles.publicSpotlightFooter}>Shared from TIZIBANE Africa · Connect. Belong. Grow.</p>
      </article>
    </main>
  );
}
