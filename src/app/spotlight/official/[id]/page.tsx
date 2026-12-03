import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ShareSpotlightButton } from "@/components/spotlight-publishing";
import styles from "@/components/spotlight-hub.module.css";

const siteUrl = "https://tizibane-africa-next.onrender.com";
const shareImage = "/images/zfYl72ihl030o9SInNkzfy4-KiVQKN_NSxKvmFQPSJ_TsRvOTWXol0PwR-_i9ylJeocFChP4YecYSB8rj33c-3K7f8Z0MUJOfhDOS1AImcZOaZquQcuhHsjk56tioosY2XbBpKWUkKvAIGTI3NZcPHcvrDD588zSAZrotyamDJB9NUTqtNuOdiGMgZSIFdFi.jpg?v=2";

type OfficialSpotlight = { id: string; title: string; category: string; body: string; image_urls: string[] };

async function getOfficialSpotlight(id: string): Promise<OfficialSpotlight | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("spotlight_company_reviews")
    .select("id,title,category,body,image_paths")
    .eq("id", id).eq("status", "published")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .maybeSingle();
  if (error || !data) return null;
  const paths = Array.isArray(data.image_paths) ? data.image_paths as string[] : [];
  const imageUrls = paths.map(path => supabase.storage.from("spotlight-official").getPublicUrl(path).data.publicUrl);
  return { ...data, image_urls: imageUrls };
}

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const item = await getOfficialSpotlight(id);
  if (!item) return { title: "Spotlight content unavailable | TIZIBANE Africa", robots: { index: false, follow: false } };
  const description = item.body.slice(0, 220);
  const url = `${siteUrl}/spotlight/official/${item.id}`;
  return {
    title: `${item.title} | TIZIBANE Originals`,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: "TIZIBANE Africa", title: item.title, description, images: [{ url: item.image_urls[0] ?? shareImage, alt: item.title }] },
    twitter: { card: "summary_large_image", title: item.title, description, images: [item.image_urls[0] ?? shareImage] },
  };
}

export default async function PublicOfficialSpotlightPage({ params }: PageProps) {
  const { id } = await params;
  const item = await getOfficialSpotlight(id);
  if (!item) notFound();
  return (
    <main className={styles.publicSpotlightPage}>
      <header className={styles.publicSpotlightHeader}><Link href="/">TIZIBANE Africa</Link><span>OFFICIAL ORIGINALS</span></header>
      <article className={styles.publicSpotlightCard}>
        <span className={styles.publicSpotlightKicker}>{item.category} · ROYALTY STUDIOS</span>
        <h1>{item.title}</h1>
        {item.image_urls.length > 0 ? <div className={styles.communityPickImages}>{item.image_urls.map((url, index) => <img key={url} src={url} alt={`${item.title} — image ${index + 1}`} />)}</div> : null}
        <p className={styles.publicSpotlightNote}>{item.body}</p>
        <ShareSpotlightButton id={item.id} title={item.title} note={item.body} sharePath={`/spotlight/official/${encodeURIComponent(item.id)}`}/>
        <p className={styles.publicSpotlightFooter}>Shared from TIZIBANE Africa · Connect. Belong. Grow.</p>
      </article>
    </main>
  );
}
