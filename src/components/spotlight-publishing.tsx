"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./spotlight-hub.module.css";

type CompanyReview = {
  id: string; title: string; company_name: string; category: string; body: string;
  source_url: string | null; image_urls: string[]; expires_at: string | null;
  is_pinned: boolean; published_at: string | null; created_at: string;
};
type Submission = {
  id: string; category: string; title: string; public_url: string; note: string;
  status: "pending" | "approved" | "rejected"; admin_note: string; created_at: string; reviewed_at: string | null;
};
type CommunityPick = { id: string; category: string; title: string; public_url: string; note: string; created_at: string };
type PublicationResponse = { authenticated: boolean; companyReviews: CompanyReview[]; communitySubmissions: CommunityPick[]; submissions: Submission[]; error?: string };
const categories = ["Music talent", "Music video", "Photography"];

function officialReviewThumbnail(sourceUrl: string | null) {
  if (!sourceUrl) return null;
  try {
    const url = new URL(sourceUrl);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null;
    }
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      const id = url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];
      return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null;
    }
    return /\.(?:avif|gif|jpe?g|png|webp)$/i.test(url.pathname) ? url.toString() : null;
  } catch {
    return null;
  }
}

function OfficialReviewArtwork({ review, className }: { review: CompanyReview; className: string }) {
  const images = review.image_urls ?? [];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (images.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActiveIndex(current => (current + 1) % images.length), 6200);
    return () => window.clearInterval(timer);
  }, [images.length]);

  function move(direction: number) {
    setActiveIndex(current => (current + direction + images.length) % images.length);
  }

  return <div className={className} role="group" aria-label={`TIZIBANE feature image carousel for ${review.title}`}>
    {images.length > 0 ? <div className={styles.officialCarouselTrack} style={{ transform: `translate3d(-${activeIndex * 100}%,0,0)` }}>
      {images.map((url, index) => <div className={styles.officialCarouselSlide} key={`${review.id}-${index}`}>
        <img className={styles.officialArtImage} src={url} alt={`${review.title} — image ${index + 1} of ${images.length}`} loading={index === 0 ? "eager" : "lazy"}/>
      </div>)}
    </div> : <div className={styles.officialArtFallback}>
      <span className={styles.officialArtOrbit} />
      <span className={styles.officialArtSpark}>✦</span>
      <span className={styles.officialArtBrand}>TIZIBANE</span>
      <strong>ORIGINALS</strong>
      <small>ROYALTY STUDIOS · OFFICIAL FEATURE</small>
    </div>}
    {images.length > 1 && <div className={styles.officialCarouselControls}>
      <button type="button" onClick={() => move(-1)} aria-label="Previous Spotlight image">‹</button>
      <div className={styles.officialCarouselDots} aria-label={`Image ${activeIndex + 1} of ${images.length}`}>
        {images.map((url, index) => <button type="button" key={`${url}-dot`} className={index === activeIndex ? styles.officialCarouselDotActive : styles.officialCarouselDot} onClick={() => setActiveIndex(index)} aria-label={`Show image ${index + 1}`} aria-current={index === activeIndex ? "true" : undefined}/>)}
      </div>
      <button type="button" onClick={() => move(1)} aria-label="Next Spotlight image">›</button>
    </div>}
    <span className={styles.officialArtStamp}>OFFICIAL TIZIBANE</span>
  </div>;
}

export function SpotlightCompanyReviews() {
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/spotlight-publication", { cache: "no-store" })
      .then(async response => {
        const data = await response.json() as PublicationResponse;
        if (!response.ok) throw new Error(data.error || "Company reviews could not be loaded.");
        if (active) setReviews(data.companyReviews ?? []);
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Company reviews could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const featured = reviews.find(review => review.is_pinned) ?? reviews[0];
  const supporting = featured ? reviews.filter(review => review.id !== featured.id) : [];

  return <section className={styles.companySpotlight} aria-labelledby="company-spotlight-title" id="tizibane-company-reviews">
    <div className={styles.companyHeading}>
      <div><span className={styles.kicker}>ROYALTY STUDIOS PRESENTS · OFFICIAL</span><h2 id="company-spotlight-title">TIZIBANE Originals</h2></div>
      <span className={styles.companyPill}>The home of our own features</span>
    </div>
    <p className={styles.companyIntro}>Our official reviews, announcements and selected TIZIBANE features. This is our own editorial showcase, led by content published by the TIZIBANE team.</p>
    {loading ? <p className={styles.companyEmpty}>Loading official features…</p> : error ? <p className={styles.companyEmpty} role="status">{error}</p> : !featured ?
      <div className={styles.officialEmpty}>
        <div className={styles.officialEmptyArt} aria-hidden="true"><span>✦</span><strong>TIZIBANE</strong><small>OUR ORIGINALS</small></div>
        <div><strong>Our first official feature is on its way.</strong><p>When Royalty publishes an official review or announcement, it will take centre stage here with its own visual feature artwork.</p></div>
      </div> :
      <div className={styles.officialShowcase}>
        <article className={styles.officialFeature}>
          <OfficialReviewArtwork review={featured} className={styles.officialFeatureArt}/>
          <div className={styles.officialFeatureCopy}>
            <div className={styles.officialFeatureMeta}><span>{featured.category}</span>{featured.is_pinned && <b>✦ EDITOR'S PICK</b>}{featured.published_at && <time dateTime={featured.published_at}>{new Date(featured.published_at).toLocaleDateString("en-ZM", { day: "numeric", month: "short", year: "numeric" })}</time>}</div>
            <h3>{featured.title}</h3>
            <p>{featured.body}</p>
            {featured.source_url && <a className={styles.officialFeatureLink} href={featured.source_url} target="_blank" rel="noopener noreferrer">Explore this feature <span aria-hidden="true">↗</span></a>}
          </div>
        </article>
        {supporting.length > 0 && <div className={styles.officialReviewGrid} aria-label="More official TIZIBANE features">
          {supporting.map(review => <article className={styles.officialReviewCard} key={review.id}>
            <OfficialReviewArtwork review={review} className={styles.officialReviewArt}/>
            <div className={styles.officialReviewCopy}>
              <div className={styles.officialFeatureMeta}><span>{review.category}</span>{review.is_pinned && <b>FEATURED</b>}</div>
              <h3>{review.title}</h3>
              <p>{review.body}</p>
              {review.source_url && <a className={styles.companySource} href={review.source_url} target="_blank" rel="noopener noreferrer">View original source ↗</a>}
            </div>
          </article>)}
        </div>}
      </div>}
  </section>;
}

function CommunitySpotlight({ items }: { items: CommunityPick[] }) {
  return <section className={styles.communitySpotlight} aria-labelledby="community-spotlight-title">
    <div className={styles.companyHeading}><div><span className={styles.kicker}>MEMBER WORK · MODERATED</span><h2 id="community-spotlight-title">Community Spotlight</h2></div><span className={styles.companyPill}>Approved submissions</span></div>
    <p className={styles.companyIntro}>Selected work shared by TIZIBANE members. Every item is checked by the review team before it appears here.</p>
    {items.length === 0 ? <p className={styles.companyEmpty}>Approved member submissions will appear here.</p> :
      <div className={styles.communityPicks}>{items.map(item => <article className={styles.communityPick} key={item.id}>
        <span>{item.category}</span><h3>{item.title}</h3>{item.note && <p>{item.note}</p>}
        <a href={item.public_url} target="_blank" rel="noopener noreferrer">View original work ↗</a>
      </article>)}</div>}
  </section>;
}


export function SpotlightCommunityPicks() {
  const [items, setItems] = useState<CommunityPick[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/spotlight-publication", { cache: "no-store" })
      .then(async response => {
        const data = await response.json() as PublicationResponse;
        if (response.ok && active) setItems(data.communitySubmissions ?? []);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return <CommunitySpotlight items={items}/>;
}

export function SpotlightSubmissionCentre() {
  const [category, setCategory] = useState(categories[0]);
  const [title, setTitle] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const [note, setNote] = useState("");
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const response = await fetch("/api/spotlight-publication", { cache: "no-store" });
      const data = await response.json() as PublicationResponse;
      if (!response.ok) throw new Error(data.error || "Submission status is unavailable.");
      setAuthenticated(data.authenticated);
      setSubmissions(data.submissions ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Submission status is unavailable.");
    }
  }
  useEffect(() => { void refresh(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/spotlight-publication", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ category, title, publicUrl, note }),
      });
      const data = await response.json() as { submission?: Submission; error?: string; signInRequired?: boolean };
      if (!response.ok) {
        if (data.signInRequired) setError("Please sign in to your TIZIBANE account before sending a submission. Your draft stays on this screen.");
        else setError(data.error || "Your submission could not be saved.");
        return;
      }
      if (data.submission) setSubmissions(current => [data.submission!, ...current]);
      setMessage("Your submission has been received and is awaiting review. It is not public yet.");
      setTitle(""); setPublicUrl(""); setNote("");
      setAuthenticated(true);
    } catch {
      setError("A connection problem prevented the submission. Please try again.");
    } finally { setBusy(false); }
  }

  return <section className={styles.reviewSection} id="submit-review" aria-labelledby="submit-review-title">
    <div className={styles.sectionHeading}>
      <div><span className={styles.kicker}>THE COMMUNITY SUBMISSION CENTRE</span><h2 id="submit-review-title">Submit your work for review</h2></div>
      <span className={styles.pill}>Private until approved</span>
    </div>
    <p className={styles.sectionIntro}>Share a public HTTPS link to music talent, a music video or photography. Your submission is saved privately to your account and sent to the TIZIBANE review queue. It only becomes visible to visitors after an administrator approves it. No media is uploaded or stored by TIZIBANE.</p>
    <form className={styles.reviewForm} onSubmit={submit}>
      <label>What are you submitting?
        <select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select>
      </label>
      <label>Title or artist name
        <input required minLength={2} maxLength={140} value={title} onChange={event => setTitle(event.target.value)} placeholder="Artist, song, video or photography title"/>
      </label>
      <label className={styles.fullField}>Public link
        <input required type="url" pattern="https://.*" title="Use a public HTTPS link." maxLength={1000} value={publicUrl} onChange={event => setPublicUrl(event.target.value)} placeholder="https://…"/>
        <small>Use a public YouTube, TikTok, Instagram, Facebook, portfolio or website link.</small>
      </label>
      <label className={styles.fullField}>Brief note <span className={styles.optional}>Optional · 500 characters</span>
        <textarea maxLength={500} rows={3} value={note} onChange={event => setNote(event.target.value)} placeholder="Tell our review team a little about this work…"/>
      </label>
      {(title || publicUrl || note) && <div className={styles.submissionPreview}>
        <strong>Your private preview</strong><span>{category}</span><b>{title || "Your title will appear here"}</b>
        {note && <p>{note}</p>}{publicUrl.startsWith("https://") && <a href={publicUrl} target="_blank" rel="noopener noreferrer">{publicUrl}</a>}
      </div>}
      <div className={styles.submitControls}>
        <span className={styles.channelHint}>{authenticated === false ? "Sign in is required to submit." : authenticated ? "Signed-in members can submit for review." : "Checking your sign-in…"}</span>
        <button type="submit" className={styles.submitButton} disabled={busy}>{busy ? "Sending for review…" : "Send for review"}</button>
      </div>
      {error && <p className={styles.formError} role="alert">{error} {error.includes("sign in") && <a href="/login">Sign in ↗</a>}</p>}
      {message && <p className={styles.formSuccess} role="status">{message}</p>}
      <p className={styles.privacyNote}>Your submissions and review status are private to your account and authorised moderators. Approval is required before a submission can appear publicly. You can return here to check its status.</p>
    </form>
    {authenticated && <div className={styles.submissionStatus}>
      <div className={styles.sectionHeading}><div><span className={styles.kicker}>YOUR ACCOUNT</span><h3>Your submissions</h3></div><button type="button" className={styles.refreshStatus} onClick={() => void refresh()}>Refresh status</button></div>
      {submissions.length === 0 ? <p className={styles.companyEmpty}>You have not submitted any work yet.</p> : submissions.map(item => <article className={styles.submissionRow} key={item.id}>
        <div><strong>{item.title}</strong><span>{item.category} · {new Date(item.created_at).toLocaleDateString("en-ZM")}</span>{item.admin_note && <small>Review note: {item.admin_note}</small>}</div>
        <span className={item.status === "approved" ? styles.statusApproved : item.status === "rejected" ? styles.statusRejected : styles.statusPending}>{item.status === "approved" ? "Approved" : item.status === "rejected" ? "Not approved" : "Awaiting review"}</span>
      </article>)}
    </div>}
  </section>;
}
