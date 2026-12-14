"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import styles from "./spotlight-hub.module.css";

type CompanyReview = {
  id: string; title: string; company_name: string; category: string; body: string;
  source_url: string | null; image_urls: string[]; expires_at: string | null;
  is_pinned: boolean; published_at: string | null; created_at: string;
};
type Submission = {
  id: string; category: string; title: string; public_url: string; note: string;
  status: "pending" | "approved" | "rejected" | "request_changes"; admin_note: string; created_at: string; reviewed_at: string | null; image_urls?: string[];
};
type CommunityPick = { id: string; category: string; title: string; public_url: string; note: string; created_at: string; image_urls?: string[] };
type PublicationResponse = { authenticated: boolean; companyReviews: CompanyReview[]; communitySubmissions: CommunityPick[]; submissions: Submission[]; error?: string };

type EmbeddedMediaSource = {
  provider: string;
  src: string | null;
  openUrl: string;
  youtubeLikeUrl?: string | null;
  youtubeSubscribeUrl?: string | null;
};

function embeddedMediaSource(value: string): EmbeddedMediaSource | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const isHost = (domain: string) => host === domain || host.endsWith("." + domain);

    if (host === "youtu.be" || isHost("youtube.com") || isHost("youtube-nocookie.com")) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = host === "youtu.be" ? parts[0] : url.searchParams.get("v") || (
        ["embed", "shorts", "live", "v"].includes(parts[0] ?? "") ? parts[1] : ""
      );
      if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
        const watchUrl = `https://www.youtube.com/watch?v=${id}`;
        return {
          provider: "YouTube",
          src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0`,
          openUrl: watchUrl,
          youtubeLikeUrl: watchUrl,
          youtubeSubscribeUrl: null,
        };
      }

      const channelMatch = url.pathname.match(/^\/(@[A-Za-z0-9._-]{3,30}|(?:channel|c|user)\/[A-Za-z0-9._-]+)(?:\/(?:videos|shorts|streams|live|featured|community|about|playlists))?\/?$/);
      if (channelMatch) {
        const channelUrl = `https://www.youtube.com/${channelMatch[1]}`;
        return {
          provider: "YouTube",
          src: null,
          openUrl: channelUrl,
          youtubeLikeUrl: null,
          youtubeSubscribeUrl: `${channelUrl}?sub_confirmation=1`,
        };
      }
      return null;
    }

    if (isHost("tiktok.com")) {
      const parts = url.pathname.split("/").filter(Boolean);
      const videoIndex = parts.findIndex(part => part === "video");
      const id = videoIndex >= 0 ? parts[videoIndex + 1] : "";
      if (id && /^\\d{10,25}$/.test(id)) {
        return { provider: "TikTok", src: `https://www.tiktok.com/player/v1/${id}`, openUrl: url.toString() };
      }
    }

    if (isHost("facebook.com") || isHost("fb.watch")) {
      const isVideoPath = /\\/(videos|reel|reels|watch)\\//i.test(url.pathname) || url.searchParams.has("v") || host === "fb.watch";
      if (isVideoPath) {
        const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url.toString())}&show_text=0&width=560`;
        return { provider: "Facebook", src: embedUrl, openUrl: url.toString() };
      }
    }

    if (isHost("vimeo.com")) {
      const id = url.pathname.split("/").filter(Boolean).find(part => /^\d+$/.test(part));
      if (id) return { provider: "Vimeo", src: `https://player.vimeo.com/video/${id}`, openUrl: `https://vimeo.com/${id}` };
    }

    if (host === "dai.ly" || isHost("dailymotion.com")) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = host === "dai.ly" ? parts[0] : parts[0] === "video" ? parts[1] : "";
      if (id && /^[A-Za-z0-9]+$/.test(id)) return { provider: "Dailymotion", src: `https://www.dailymotion.com/embed/video/${id}`, openUrl: `https://www.dailymotion.com/video/${id}` };
    }

    if (isHost("open.spotify.com")) {
      const parts = url.pathname.split("/").filter(Boolean);
      if (["track", "album", "playlist", "episode", "show", "artist"].includes(parts[0] ?? "") && parts[1]) {
        const openUrl = `https://open.spotify.com/${parts[0]}/${encodeURIComponent(parts[1])}`;
        return { provider: "Spotify", src: `https://open.spotify.com/embed/${parts[0]}/${encodeURIComponent(parts[1])}`, openUrl };
      }
    }

    if (isHost("soundcloud.com") && url.pathname.split("/").filter(Boolean).length >= 2) {
      return { provider: "SoundCloud", src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.toString())}&auto_play=false&hide_related=true&show_comments=true&show_user=true&visual=true`, openUrl: url.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

export function SpotlightEmbeddedMedia({ url, title }: { url: string; title: string }) {
  const source = embeddedMediaSource(url);
  if (!source) return <div className={styles.embedUnavailable} role="note">
    <strong>In-app playback is not available for this link.</strong>
    <span>For playback, use a supported YouTube, Facebook, TikTok, Vimeo, Dailymotion, SoundCloud or Spotify link. Snapchat public content requires its official embed code; private or unsupported links open on Snapchat.</span>
  </div>;
  return <div className={styles.embeddedMedia}>
    <div className={styles.embeddedMediaHeader}><span>{source.provider}</span><span>{source.src ? "Plays inside TIZIBANE" : "Open channel on YouTube"}</span></div>
    {source.src && <div className={styles.embeddedMediaFrame}>
      <iframe src={source.src} title={`${title} — ${source.provider} player`} loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen/>
    </div>}
    <div className={styles.providerActions} aria-label={`${source.provider} actions`}>
      {source.provider === "YouTube" ? <>
        {source.youtubeLikeUrl
          ? <a href={source.youtubeLikeUrl} target="_blank" rel="noopener noreferrer">Like on YouTube ↗</a>
          : <span className={styles.providerActionDisabled} aria-disabled="true" title="A video link is required to like a video">Like unavailable</span>}
        {source.youtubeSubscribeUrl
          ? <a href={source.youtubeSubscribeUrl} target="_blank" rel="noopener noreferrer">Subscribe on YouTube ↗</a>
          : <span className={styles.providerActionDisabled} aria-disabled="true" title="A channel link is required to subscribe">Subscribe unavailable</span>}
      </> : <a href={source.openUrl} target="_blank" rel="noopener noreferrer">Open on {source.provider} ↗</a>}
    </div>
    <p className={styles.providerActionNote}>{source.provider === "YouTube"
      ? "These links open YouTube. Sign in there and confirm the action yourself; TIZIBANE does not like or subscribe on your behalf."
      : `TIZIBANE only provides the supported ${source.provider} playback and open action. Provider account actions are not available here.`}</p>
  </div>;
}


/**
 * Permanent media panel for every official TIZIBANE Originals feature.
 * Uses only the feature's existing source URL and already-uploaded artwork.
 * It never accepts or uploads audio/video files.
 */
export function SpotlightOriginalsMedia({ review }: { review: CompanyReview }) {
  const source = review.source_url ? embeddedMediaSource(review.source_url) : null;
  const image = review.image_urls?.[0] ?? null;

  return <section className={styles.originalsMediaPanel} aria-label={`Media for ${review.title}`}>
    <div className={styles.originalsMediaLabel}>
      <span>{source?.src ? source.provider + " · IN-APP PLAYER" : image ? "FEATURE ARTWORK" : "TIZIBANE ORIGINALS"}</span>
      <span aria-hidden="true">✦</span>
    </div>
    {source?.src ? <div className={styles.originalsMediaFrame}>
      <iframe
        src={source.src}
        title={`${review.title} — ${source.provider} player`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div> : image ? <div className={styles.originalsArtworkFrame}>
      <img src={image} alt={`${review.title} — official feature artwork`} loading="lazy" decoding="async"/>
      <span className={styles.originalsArtworkCaption}>ROYALTY STUDIOS · OFFICIAL</span>
    </div> : <div className={styles.originalsMediaFallback} aria-label="TIZIBANE Originals artwork placeholder">
      <span className={styles.originalsFallbackOrbit} aria-hidden="true"/>
      <span className={styles.originalsFallbackSpark} aria-hidden="true">✦</span>
      <strong>TIZIBANE</strong>
      <b>ORIGINALS</b>
      <small>{source ? "OPEN THE FEATURE LINK TO CONTINUE" : "ROYALTY STUDIOS · OFFICIAL FEATURE"}</small>
    </div>}
    {source?.src && <p className={styles.originalsMediaNote}>Playback is provided by {source.provider}. TIZIBANE does not host or upload the media.</p>}
    {!source?.src && review.source_url && <a className={styles.originalsExternalLink} href={review.source_url} target="_blank" rel="noopener noreferrer">Open supported source ↗</a>}
  </section>;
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
    fetch("/api/spotlight-publication?view=company", { cache: "no-store" })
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
            <SpotlightOriginalsMedia review={featured}/>
            <div className={styles.officialFeatureMeta}><span>{featured.category}</span>{featured.is_pinned && <b>✦ EDITOR'S PICK</b>}{featured.published_at && <time dateTime={featured.published_at}>{new Date(featured.published_at).toLocaleDateString("en-ZM", { day: "numeric", month: "short", year: "numeric" })}</time>}</div>
            <h3>{featured.title}</h3>
            <p>{featured.body}</p>
            <ShareSpotlightButton id={featured.id} title={featured.title} note={featured.body} sharePath={`/spotlight/official/${encodeURIComponent(featured.id)}`}/>
            {featured.source_url && <a className={styles.officialFeatureLink} href={featured.source_url} target="_blank" rel="noopener noreferrer">Explore this feature <span aria-hidden="true">↗</span></a>}
          </div>
        </article>
        {supporting.length > 0 && <div className={styles.officialReviewGrid} aria-label="More official TIZIBANE features">
          {supporting.map(review => <article className={styles.officialReviewCard} key={review.id}>
            <OfficialReviewArtwork review={review} className={styles.officialReviewArt}/>
            <div className={styles.officialReviewCopy}>
              <SpotlightOriginalsMedia review={review}/>
              <div className={styles.officialFeatureMeta}><span>{review.category}</span>{review.is_pinned && <b>FEATURED</b>}</div>
              <h3>{review.title}</h3>
              <p>{review.body}</p>
              <ShareSpotlightButton id={review.id} title={review.title} note={review.body} sharePath={`/spotlight/official/${encodeURIComponent(review.id)}`}/>
              {review.source_url && <a className={styles.companySource} href={review.source_url} target="_blank" rel="noopener noreferrer">View original source ↗</a>}
            </div>
          </article>)}
        </div>}
      </div>}
  </section>;
}


export function ShareSpotlightButton({ id, title, note = "", sharePath }: { id: string; title: string; note?: string; sharePath?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const destination = sharePath ?? `/spotlight/${encodeURIComponent(id)}`;
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}${destination}` : `https://tizibane-africa-next.onrender.com${destination}`;
  const shareText = `${title} — shared from TIZIBANE Africa${note ? `: ${note.slice(0, 180)}` : ""}`;
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title, text: shareText, url: shareUrl }); setOpen(false); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") return; }
    }
    setOpen(true);
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch { setOpen(true); }
  }
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  return <div className={styles.spotlightShare}>
    <button type="button" className={styles.spotlightShareTrigger} onClick={() => { void share(); }} aria-expanded={open}>
      <span aria-hidden="true">↗</span> Share
    </button>
    {open && <div className={styles.spotlightSharePanel} aria-label="Share Spotlight content">
      <input className={styles.spotlightShareUrl} readOnly value={shareUrl} onFocus={event => event.currentTarget.select()} aria-label="Spotlight share link" />
      <button type="button" onClick={() => void copyLink()}>{copied ? "Link copied" : "Copy link"}</button>
      <a href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`} target="_blank" rel="noopener noreferrer">X</a>
      <a href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`} target="_blank" rel="noopener noreferrer">Telegram</a>
      <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`} target="_blank" rel="noopener noreferrer">LinkedIn</a>
      <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodedText}%0A${encodedUrl}`}>Email</a>
      <button type="button" className={styles.spotlightShareClose} onClick={() => setOpen(false)}>Close</button>
    </div>}
    {copied && <span className={styles.spotlightShareStatus} role="status">Spotlight link copied</span>}
  </div>;
}

function CommunitySpotlight({ items, loading, error, onRetry }: { items: CommunityPick[]; loading: boolean; error: string; onRetry: () => void }) {
  return <section className={styles.communitySpotlight} aria-labelledby="community-spotlight-title">
    <div className={styles.companyHeading}><div><span className={styles.kicker}>MEMBER WORK · MODERATED</span><h2 id="community-spotlight-title">Community Spotlight</h2></div><span className={styles.companyPill}>Approved submissions</span></div>
    <p className={styles.companyIntro}>Selected work shared by TIZIBANE members. Every item is checked by the review team before it appears here.</p>
    {loading ? <p className={styles.companyEmpty} role="status">Loading approved community work…</p> :
      error ? <div className={styles.embedUnavailable} role="alert"><strong>Community Spotlight could not be loaded.</strong><span>{error}</span><button type="button" onClick={onRetry}>Try again</button></div> :
      items.length === 0 ? <p className={styles.companyEmpty}>Approved member submissions will appear here.</p> :
      <div className={styles.communityPicks}>{items.map(item => <article className={styles.communityPick} key={item.id}>
        <span>{item.category}</span><h3>{item.title}</h3>
        {item.image_urls?.length ? <div className={styles.communityPickImages}>{item.image_urls.map((url,index)=><img key={url} src={url} alt={`${item.title} — artwork ${index+1}`} loading="lazy"/> )}</div> : null}
        {item.note && <p>{item.note}</p>}
        {item.public_url && item.public_url !== "https://tizibane-africa-next.onrender.com/home/connect" && <SpotlightEmbeddedMedia url={item.public_url} title={item.title}/>}\n        <ShareSpotlightButton id={item.id} title={item.title} note={item.note}/>
      </article>)}</div>}
  </section>;
}

export function SpotlightCommunityPicks() {
  const [items, setItems] = useState<CommunityPick[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/spotlight-publication?view=community", { cache: "no-store" });
      const data = await response.json() as PublicationResponse;
      if (!response.ok) throw new Error(data.error || "Approved member work could not be loaded.");
      setItems(data.communitySubmissions ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Approved member work could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  return <CommunitySpotlight items={items} loading={loading} error={error} onRetry={() => void refresh()}/>;
}

export function SpotlightSubmissionCentre() {
  const submissionFormRef = useRef<HTMLFormElement | null>(null);
  const [category, setCategory] = useState("Photography");
  const [editingSubmissionId, setEditingSubmissionId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploadWarning, setUploadWarning] = useState("");
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const urls = files.map(file => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [files]);

  async function refresh() {
    try {
      const response = await fetch("/api/spotlight-publication?view=submissions", { cache: "no-store" });
      const data = await response.json() as PublicationResponse;
      if (!response.ok) {
        if (response.status === 401) setAuthenticated(false);
        throw new Error(data.error || "Submission status is unavailable.");
      }
      setError("");
      setAuthenticated(data.authenticated);
      setSubmissions(data.submissions ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Submission status is unavailable.");
    }
  }
  useEffect(() => { void refresh(); }, []);

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length > 4) {
      setUploadWarning("Choose no more than four images. Your existing selection has been kept.");
      return;
    }

    const oversized = selected.filter(file => file.size > 1024 * 1024);
    const unsupported = selected.filter(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type));
    const valid = selected.filter(file =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 1024 * 1024
    );
    const warnings = [
      oversized.length ? `Over 1 MB and not added: ${oversized.map(file => file.name).join(", ")}.` : "",
      unsupported.length ? `Unsupported image type and not added: ${unsupported.map(file => file.name).join(", ")}.` : "",
    ].filter(Boolean);

    setError("");
    setUploadWarning(warnings.join(" "));
    setFiles(valid);
  }

  function removeSelectedFile(index: number) {
    setFiles(current => current.filter((_, fileIndex) => fileIndex !== index));
    const fileInput = submissionFormRef.current?.querySelector<HTMLInputElement>('input[type="file"]');
    if (fileInput) fileInput.value = "";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const form = new FormData();
      form.set("category", category); form.set("title", title.trim());
      form.set("public_url", publicUrl.trim()); form.set("note", note.trim());
      if (editingSubmissionId) form.set("submission_id", editingSubmissionId);
      files.forEach(file => form.append("images", file));
      const response = await fetch("/api/spotlight-publication", {
        method: "POST", headers: { Accept: "application/json" }, body: form,
      });
      const data = await response.json() as { submission?: Submission; error?: string; signInRequired?: boolean };
      if (!response.ok) {
        if (data.signInRequired) setError("Please sign in to your TIZIBANE account before sending a submission. Your draft stays on this screen.");
        else setError(data.error || "Your submission could not be saved.");
        return;
      }
      if (data.submission) setSubmissions(current => [data.submission!, ...current.filter(item => item.id !== data.submission!.id)]);
      setMessage("Your work has been received. It is private while our team reviews it and will only appear publicly after approval.");
      setTitle(""); setPublicUrl(""); setNote(""); setFiles([]); setUploadWarning(""); setExistingImageUrls([]); setEditingSubmissionId(null);
      setAuthenticated(true);
    } catch {
      setError("A connection problem prevented the submission. Please try again.");
    } finally { setBusy(false); }
  }

  return <section className={styles.reviewSection} id="submit-review" aria-labelledby="submit-review-title">
    <div className={styles.sectionHeading}>
      <div><span className={styles.kicker}>THE COMMUNITY SUBMISSION CENTRE</span><h2 id="submit-review-title">Share your creativity with Spotlight</h2></div>
      <span className={styles.pill}>Private until approved</span>
    </div>
    <p className={styles.sectionIntro}>Upload your best artwork, photography or creative work, or share a public link. Your submission goes to the TIZIBANE review team. It will not appear in the official Spotlight showcase until an authorised administrator approves it. Ordinary Community posts remain available separately from the Community home page.</p>
    <form ref={submissionFormRef} className={styles.reviewForm} onSubmit={submit}>
      <label>Creative category
        <select className={styles.creativeCategorySelect} value={category} onChange={event => setCategory(event.target.value)}>
          {["Photography", "Digital Art & Design", "Visual Art & Illustration", "Music Talent", "Music talent", "Music Video (link only)", "Music video", "Other Creative Work"].map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label>Title or artist name
        <input required minLength={2} maxLength={140} value={title} onChange={event => setTitle(event.target.value)} placeholder="Give your work a memorable title"/>
      </label>
      <label className={styles.fullField}>Upload artwork or photographs <span className={styles.optional}>Optional · up to 4 images</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseFiles} aria-label="Choose or reupload artwork images"/>
        <small>JPG, PNG or WebP · maximum 1 MB per image · no video or music uploads.</small>
        <button type="button" className={styles.refreshStatus} onClick={() => submissionFormRef.current?.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>Reupload / choose images</button>
      </label>
      {editingSubmissionId && existingImageUrls.length > 0 && files.length === 0 && <div className={styles.spotlightUploadPreviews} aria-label="Current submission artwork">
        <strong>Current artwork</strong>{existingImageUrls.map((url, index) => <div className={styles.spotlightUploadPreview} key={url}><img src={url} alt={`Current artwork ${index + 1}`}/></div>)}
        <p className={styles.spotlightUploadStatus}>These images will be kept unless you choose replacements.</p>
      </div>}
      {uploadWarning && <p className={styles.formError} role="alert">{uploadWarning}</p>}
      {editingSubmissionId && files.length > 0 && <p className={styles.spotlightUploadStatus}>The new images will replace the current artwork when you resubmit.</p>}
      {previews.length > 0 && <div className={styles.spotlightUploadPreviews} aria-label="Submission image previews">
        {previews.map((url, index) => <div className={styles.spotlightUploadPreview} key={url}>
          <img src={url} alt={files[index]?.name ? `Artwork preview: ${files[index].name}` : "Artwork preview"}/>
          <span>{files[index]?.name}</span>
          <button type="button" className={styles.spotlightUploadRemove} onClick={() => removeSelectedFile(index)} aria-label={`Remove ${files[index]?.name || `image ${index + 1}`}`}>Remove</button>
        </div>)}
        <p className={styles.spotlightUploadStatus}>{files.length} image{files.length === 1 ? "" : "s"} selected · ready for private review</p>
      </div>}
      <label className={styles.fullField}>Public link <span className={styles.optional}>Optional · HTTPS only</span>
        <input type="url" pattern="https://.*" title="Use a public HTTPS link." maxLength={1000} value={publicUrl} onChange={event => setPublicUrl(event.target.value)} placeholder="https://…"/>
        <small>For external portfolios, websites or music/video links. Video and music files are not uploaded to TIZIBANE.</small>
      </label>
      <label className={styles.fullField}>Tell us about your work <span className={styles.optional}>Optional · 500 characters</span>
        <textarea maxLength={500} rows={3} value={note} onChange={event => setNote(event.target.value)} placeholder="Add a short description, inspiration or credit…"/>
      </label>
      {(title || publicUrl || note || previews.length > 0) && <div className={styles.submissionPreview}>
        <strong>Your private preview</strong><span>{category}</span><b>{title || "Your title will appear here"}</b>
        {note && <p>{note}</p>}{publicUrl.startsWith("https://") && <SpotlightEmbeddedMedia url={publicUrl} title={title || "Your submission"}/>}
      </div>}
      <div className={styles.submitControls}>
        <span className={styles.channelHint}>{authenticated === false ? "Sign in is required to submit." : authenticated ? "Signed-in members can submit for review." : "Checking your sign-in…"}</span>
        <button type="submit" className={styles.submitButton} disabled={busy || (!files.length && !publicUrl.trim() && !editingSubmissionId)}>{busy ? "Submitting for review…" : editingSubmissionId ? "Resubmit for review" : "Submit for review"}</button>
      </div>
      {error && <p className={styles.formError} role="alert">{error} {error.includes("sign in") && <a href="/login">Sign in ↗</a>}</p>}
      {message && <p className={styles.formSuccess} role="status">{message}</p>}
      <p className={styles.privacyNote}>Pending artwork is stored privately. Only you and authorised administrators can access it before approval. Approved artwork is then shown in the Community Spotlight area of the official Spotlight page.</p>
    </form>
    {authenticated && <div className={styles.submissionStatus}>
      <div className={styles.sectionHeading}><div><span className={styles.kicker}>YOUR ACCOUNT</span><h3>Your submissions</h3></div><button type="button" className={styles.refreshStatus} onClick={() => void refresh()}>Refresh status</button></div>
      {submissions.length === 0 ? <p className={styles.companyEmpty}>You have not submitted any work yet.</p> : submissions.map(item => <article className={styles.submissionRow} key={item.id}>
        <div><strong>{item.title}</strong><span>{item.category} · {new Date(item.created_at).toLocaleDateString("en-ZM")}</span>{item.admin_note && <small>Review note: {item.admin_note}</small>}{item.status === "request_changes" && <button type="button" className={styles.refreshStatus} onClick={() => { setEditingSubmissionId(item.id); setCategory(item.category); setTitle(item.title); setPublicUrl(item.public_url === "https://tizibane-africa-next.onrender.com/home/connect" ? "" : item.public_url); setNote(item.note); setFiles([]); setUploadWarning(""); setExistingImageUrls(item.image_urls ?? []); setMessage("Update your work below, then send it back for review."); document.getElementById("submit-review")?.scrollIntoView({behavior:"smooth",block:"start"}); }}>Revise submission</button>}</div>
        <span className={item.status === "approved" ? styles.statusApproved : item.status === "rejected" ? styles.statusRejected : styles.statusPending}>{item.status === "approved" ? "Approved" : item.status === "rejected" ? "Not approved" : item.status === "request_changes" ? "Changes requested" : "Awaiting review"}</span>
      </article>)}
    </div>}
  </section>;
}
