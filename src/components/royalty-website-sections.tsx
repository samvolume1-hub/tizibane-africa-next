"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./royalty-website-sections.module.css";

const SITE = "https://royalty-music-hub-spotlight-preview.onrender.com";
const CHANNEL = "https://www.youtube.com/@samshanemusicworld6626?sub_confirmation=1";
const asset = (path: string) => path.startsWith("https://") ? path : `${SITE}/assets/${path}`;

const videos = [
  { id: "uP33XtCKLXw", label: "Featured video" },
  { id: "tdnRpvw7T9s", label: "Video 02" },
  { id: "rdwET7Q8d-U", label: "Video 03" },
  { id: "clH4OENVeSc", label: "Video 04" },
];

function VideoActions({ videoId }: { videoId: string }) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  return (
    <div className={styles.videoActions}>
      <a href={watchUrl} target="_blank" rel="noopener noreferrer">▶ Watch on YouTube</a>
      <a href={`${watchUrl}#comments`} target="_blank" rel="noopener noreferrer">💬 Comment on YouTube</a>
      <a href={CHANNEL} target="_blank" rel="noopener noreferrer">🔔 Subscribe</a>
    </div>
  );
}

export function RoyaltyYouTubeShowcase() {
  const [featuredId, setFeaturedId] = useState(videos[0].id);
  const [playing, setPlaying] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  const featured = videos.find((video) => video.id === featuredId) ?? videos[0];
  const companions = videos.filter((video) => video.id !== featuredId);

  return (
    <section className={styles.section} aria-labelledby="tizibane-royalty-youtube-title">
      <header className={styles.sectionHeading}>
        <span className={styles.kicker}>Watch · Listen · Be inspired</span>
        <h2 id="tizibane-royalty-youtube-title">Sam Shane Music World on YouTube</h2>
        <p>Watch the videos and explore more from Sam Shane Music World.</p>
      </header>

      <div className={styles.videoCanvas} aria-label="Sam Shane Music World video collection">
        <div className={styles.videoHeading}>
          <div>
            <span className={styles.videoEyebrow}>THE VIDEO COLLECTION</span>
            <h3>Featured &amp; more</h3>
            <p>Watch selected videos here, then explore the full channel.</p>
          </div>
          <span className={styles.videoCount}>04 VIDEOS</span>
        </div>

        <div className={styles.videoGrid}>
          <article className={styles.featuredVideo}>
            <div className={styles.videoFrame} data-video-id={featured.id}>
              {playing ? (
                <iframe
                  src={embedUrl}
                  title={`Sam Shane Music World ${featured.label}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  loading="eager"
                />
              ) : (
                <>
                  <img
                    src={`https://i.ytimg.com/vi/${featured.id}/hqdefault.jpg`}
                    alt={`Sam Shane Music World ${featured.label} thumbnail`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      const image = event.currentTarget;
                      const stage = Number(image.dataset.fallback ?? "0");
                      if (stage === 0) {
                        image.dataset.fallback = "1";
                        image.src = `https://i.ytimg.com/vi/${featured.id}/mqdefault.jpg`;
                      } else if (stage === 1) {
                        image.dataset.fallback = "2";
                        image.src = `https://i.ytimg.com/vi/${featured.id}/default.jpg`;
                      } else {
                        image.style.display = "none";
                        image.parentElement?.classList.add(styles.thumbUnavailable);
                      }
                    }}
                  />
                  <button
                    className={styles.playButton}
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams({ playsinline: "1", rel: "0", modestbranding: "1", enablejsapi: "1", origin: window.location.origin, widget_referrer: window.location.href });
                      setEmbedUrl(`https://www.youtube.com/embed/${featured.id}?${params.toString()}`);
                      setPlaying(true);
                    }}
                    aria-label={`Play ${featured.label} on this page`}
                  >
                    ▶
                  </button>
                </>
              )}
            </div>
            <div className={styles.videoCaption}>
              <span>FEATURED VIDEO</span>
              <strong>Sam Shane Music World</strong>
              <small>{playing ? "Playing here" : "Press play to watch"}</small>
            </div>
            <VideoActions videoId={featured.id} />
          </article>

          <div className={styles.videoList}>
            {companions.map((video) => (
              <article className={styles.compactVideo} key={video.id}>
                <button
                  className={styles.videoSelect}
                  type="button"
                  onClick={() => {
                    setFeaturedId(video.id);
                    setPlaying(false);
                    setEmbedUrl("");
                  }}
                  aria-label={`Feature ${video.label}`}
                >
                  <span className={styles.videoFrame}>
                    <img
                      src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                      alt={`Sam Shane Music World ${video.label} thumbnail`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        const image = event.currentTarget;
                        const stage = Number(image.dataset.fallback ?? "0");
                        if (stage === 0) {
                          image.dataset.fallback = "1";
                          image.src = `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`;
                        } else if (stage === 1) {
                          image.dataset.fallback = "2";
                          image.src = `https://i.ytimg.com/vi/${video.id}/default.jpg`;
                        } else {
                          image.style.display = "none";
                          image.parentElement?.classList.add(styles.thumbUnavailable);
                        }
                      }}
                    />
                    <span className={styles.selectPlay} aria-hidden="true">▶</span>
                  </span>
                  <span className={styles.videoCaption}>
                    <span>{video.label.toUpperCase()}</span>
                    <strong>Sam Shane Music World</strong>
                    <small>Select to feature</small>
                  </span>
                </button>
                <VideoActions videoId={video.id} />
              </article>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.sectionActions}>
        <a className={styles.smallSiteLink} href={CHANNEL} target="_blank" rel="noopener noreferrer">
          EXPLORE THE YOUTUBE CHANNEL ↗
        </a>
      </div>
    </section>
  );
}

type GalleryImage = { path: string; alt: string; fallback?: string };
type FamilyCard = {
  id: "studio" | "photo" | "boutique" | "deals";
  title: string;
  description: string;
  images: GalleryImage[];
  layout: "studio" | "photo" | "boutique" | "deals";
  href: string;
  action: string;
};

const familyCards: FamilyCard[] = [
  {
    id: "studio",
    title: "ROYALTY AUDIO STUDIO",
    description: "Music production, live-band sessions, rehearsals and music opportunities.",
    layout: "studio",
    href: "https://wa.me/260760930509",
    action: "ENQUIRE ON WHATSAPP ↗",
    images: [
      { path: "Royalty-Guitarist-Performance.webp", alt: "Guitarist performing live under green stage lighting" },
      { path: "Royalty-Empire-Audio-Studio.jpg", alt: "Royalty Empire recording studio and mixing console" },
      { path: "Royalty-Studio-Rehearsal-Room.jpg", alt: "Royalty studio rehearsal room with drums and audio equipment" },
      { path: "https://images.squarespace-cdn.com/content/v1/68628a0fdaa2971beef8619b/73fe722b-7436-4b4b-9f64-a36ef5367e10/337F5FC3-701B-4A2A-B743-10255E709D85%2B%281%29.jpeg", alt: "Reference studio with blue and purple lighting, monitors and a mixing desk", fallback: "Royalty-Empire-Audio-Studio.jpg" },
      { path: "https://images.squarespace-cdn.com/content/v1/56712860a12f44d76866dc9e/1669939708294-DLR6047V4BGMSGW9SNUE/BAF_2022S2_DifferentFurStudios_KristenMurakoshi-2.jpg", alt: "Reference studio with purple lighting and a professional mixing console", fallback: "Royalty-Studio-Rehearsal-Room.jpg" },
    ],
  },
  {
    id: "photo",
    title: "PHOTO, VIDEO & ANIMATION",
    description: "Photo and video production, animation, and creative visual storytelling.",
    layout: "photo",
    href: "https://wa.me/260769614559",
    action: "CONTACT OUR TEAM ↗",
    images: [
      { path: "photo-video-carousel/photo-video-1.webp", alt: "Royalty photo and video portfolio image 1" },
      { path: "photo-video-carousel/photo-video-2.webp", alt: "Royalty photo and video portfolio image 2" },
      { path: "photo-video-carousel/photo-video-3.webp", alt: "Royalty photo and video portfolio image 3" },
      { path: "photo-video-carousel/photo-video-4.webp", alt: "Royalty photo and video portfolio image 4" },
      { path: "photo-video-carousel/photo-video-5.webp", alt: "Royalty photo and video portfolio image 5" },
      { path: "photo-video-carousel/photo-video-6.webp", alt: "Royalty photo and video portfolio image 6" },
      { path: "photo-video-carousel/photo-video-7.webp", alt: "Royalty photo and video portfolio image 7" },
    ],
  },
  {
    id: "boutique",
    title: "ROYALTY BOUTIQUES",
    description: "Explore boutique updates, fashion finds, products and promotions.",
    layout: "boutique",
    href: "https://vm.tiktok.com/ZS9UJdv9YXTQN-PcuqU/",
    action: "VIEW BOUTIQUE UPDATES ↗",
    images: [
      { path: "boutique-carousel/boutique-1.jpeg", alt: "Royalty Boutique fashion photo 1" },
      { path: "boutique-carousel/boutique-2.jpeg", alt: "Royalty Boutique fashion photo 2" },
      { path: "boutique-carousel/boutique-3.jpeg", alt: "Royalty Boutique fashion photo 3" },
      { path: "boutique-carousel/boutique-4.jpeg", alt: "Royalty Boutique fashion photo 4" },
      { path: "boutique-carousel/boutique-5.jpeg", alt: "Royalty Boutique fashion photo 5" },
      { path: "boutique-carousel/boutique-6.jpeg", alt: "Royalty Boutique fashion photo 6" },
      { path: "boutique-carousel/boutique-7.jpeg", alt: "Royalty Boutique fashion photo 7" },
      { path: "boutique-carousel/boutique-8.jpeg", alt: "Royalty Boutique fashion photo 8" },
      { path: "boutique-carousel/boutique-9.jpeg", alt: "Royalty Boutique fashion photo 9" },
    ],
  },
  {
    id: "deals",
    title: "MUSIC DEALS & CONTRACTS",
    description: "Discuss music opportunities, collaborations and professional arrangements.",
    layout: "deals",
    href: "https://wa.me/260760930509",
    action: "START A CONVERSATION ↗",
    images: [
      { path: "deals-images/ALL-ONE.webp", alt: "Nelly and JK — All One" },
      { path: "deals-images/Award-Zambia.webp", alt: "Royalty Empire representing Zambia" },
      { path: "deals-images/bro-ziphe.webp", alt: "Emmanuel Ziphe — Madaliiso" },
      { path: "deals-images/HELEN-COVER-glow.webp", alt: "Helen music cover artwork" },
      { path: "deals-images/Jpg.webp", alt: "Royalty live music performance" },
      { path: "deals-images/sam1.webp", alt: "Royalty artist performing live" },
      { path: "Royalty-Guitarist-Performance.webp", alt: "Royalty Audio Studio" },
      { path: "deals-images/we-need-peace.webp", alt: "We Need Peace — Royalty Family" },
      { path: "deals-images/WEDDING.webp", alt: "Wedding Day music artwork" },
    ],
  },
];

const gallerySizes = { studio: 5, photo: 7, boutique: 9, deals: 9 } as const;

export function OneCreativeFamilySection() {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<number | null>(null);
  const galleryPointerStart = useRef<number | null>(null);
  const suppressCarouselClick = useRef(false);
  const suppressGalleryClick = useRef(false);
  const [index, setIndex] = useState(0);
  const [perView, setPerView] = useState(2);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const interactionTimer = useRef<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [motionOverride, setMotionOverride] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState<Record<string, number>>({ studio: 0, photo: 0, boutique: 0, deals: 0 });
  const maxIndex = Math.max(0, familyCards.length - perView);
  const motionEnabled = !reducedMotion || motionOverride;
  const canAutoplay = visible && pageVisible && !hovered && !focused && !paused && !interactionPaused && motionEnabled;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 });
    if (observer) observer.observe(section);
    else setVisible(true);
    const onVisibility = () => setPageVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(query.matches);
      if (!query.matches) setMotionOverride(false);
    };
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const measure = () => {
      const width = viewport.clientWidth;
      setPerView(width <= 680 ? 1 : 2);
      const first = track.children[0] as HTMLElement | undefined;
      if (first) {
        const gap = Number.parseFloat(window.getComputedStyle(track).columnGap || "18") || 18;
        setStep(first.getBoundingClientRect().width + gap);
      }
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(viewport);
    if (!observer) window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [perView]);

  useEffect(() => {
    setIndex((current) => Math.min(current, maxIndex));
  }, [maxIndex]);

  useEffect(() => {
    const track = trackRef.current;
    const first = track?.children[0] as HTMLElement | undefined;
    if (!first || !track) return;
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap || "18") || 18;
    setStep(first.getBoundingClientRect().width + gap);
  }, [perView]);

  useEffect(() => () => {
    if (interactionTimer.current !== null) window.clearTimeout(interactionTimer.current);
  }, []);

  const pauseFor = (duration: number) => {
    setInteractionPaused(true);
    if (interactionTimer.current !== null) window.clearTimeout(interactionTimer.current);
    interactionTimer.current = window.setTimeout(() => {
      interactionTimer.current = null;
      setInteractionPaused(false);
    }, duration);
  };
  const pauseForInteraction = () => pauseFor(9000);

  useEffect(() => {
    if (!canAutoplay || maxIndex === 0) return;
    let interval = 0;
    const initial = window.setTimeout(() => {
      setIndex((current) => current >= maxIndex ? 0 : current + 1);
      interval = window.setInterval(() => setIndex((current) => current >= maxIndex ? 0 : current + 1), 7200);
    }, 9800);
    return () => { window.clearTimeout(initial); if (interval) window.clearInterval(interval); };
  }, [canAutoplay, maxIndex]);

  useEffect(() => {
    if (!canAutoplay) return;
    const timers: number[] = [];
    const galleries = [
      { id: "studio" as const, cardIndex: 0, offset: 0 },
      { id: "deals" as const, cardIndex: 3, offset: 1350 },
      { id: "boutique" as const, cardIndex: 2, offset: 2700 },
      { id: "photo" as const, cardIndex: 1, offset: 4050 },
    ];
    const schedule = (gallery: (typeof galleries)[number], delay: number) => {
      const timer = window.setTimeout(() => {
        const cardVisible = gallery.cardIndex >= index && gallery.cardIndex < index + perView;
        if (cardVisible) {
          setGalleryIndex((current) => ({ ...current, [gallery.id]: ((current[gallery.id] ?? 0) + 1) % gallerySizes[gallery.id] }));
        }
        schedule(gallery, 5400);
      }, delay);
      timers.push(timer);
    };
    galleries.forEach((gallery) => schedule(gallery, gallery.offset));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [canAutoplay, index, perView]);

  const move = (direction: number) => {
    pauseForInteraction();
    setIndex((current) => maxIndex ? (current + direction + maxIndex + 1) % (maxIndex + 1) : 0);
  };
  const setGallery = (id: "photo" | "boutique", next: number) => {
    pauseForInteraction();
    setGalleryIndex((current) => ({ ...current, [id]: (next + gallerySizes[id]) % gallerySizes[id] }));
  };

  return (
    <section
      ref={sectionRef}
      className={`${styles.section} ${styles.familySection} ${motionEnabled ? styles.motionEnabled : ""}`}
      aria-labelledby="tizibane-one-family-title"
      onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(true); }}
      onPointerLeave={(event) => { if (event.pointerType !== "touch") { setHovered(false); pauseFor(1600); } }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { setFocused(false); pauseFor(1600); } }}
    >
      <header className={styles.sectionHeading}>
        <span className={styles.kicker}>One creative family</span>
        <h2 id="tizibane-one-family-title">Music, Creativity &amp; Learning</h2>
        <p>Helping artists and creators bring their vision to life.</p>
      </header>

      <div className={styles.serviceCarousel}>
        <div
          ref={viewportRef}
          className={styles.carouselViewport}
          onPointerDown={(event) => { pauseForInteraction(); suppressCarouselClick.current = false; if (!(event.target as HTMLElement).closest("[data-inner-gallery]")) pointerStart.current = event.clientX; }}
          onPointerUp={(event) => {
            if (pointerStart.current === null) return;
            const delta = event.clientX - pointerStart.current;
            if (Math.abs(delta) > 48) { suppressCarouselClick.current = true; move(delta < 0 ? 1 : -1); }
            pointerStart.current = null;
          }}
          onPointerCancel={() => { pointerStart.current = null; suppressCarouselClick.current = false; }}
          onClickCapture={(event) => { if (suppressCarouselClick.current) { event.preventDefault(); event.stopPropagation(); suppressCarouselClick.current = false; } }}
        >
          <div ref={trackRef} className={styles.carouselTrack} style={{ transform: `translate3d(-${index * step}px,0,0)` }}>
            {familyCards.map((card, cardIndex) => {
              const active = cardIndex >= index && cardIndex < index + perView;
              const galleryPosition = galleryIndex[card.id] ?? 0;
              return (
                <article className={styles.featureCard} key={card.id} aria-hidden={!active} inert={!active} aria-label={`${card.title} — ${cardIndex + 1} of 4`} style={{ flexBasis: `calc((100% - ${(perView - 1) * (perView === 1 ? 14 : 22)}px) / ${perView})` }}>
                  {card.id === "photo" ? (
                    <div className={`${styles.featureImage} ${styles.photo}`}>
                      <div
                        className={styles.photoGallery}
                        data-inner-gallery
                        onPointerDown={(event) => { event.stopPropagation(); galleryPointerStart.current = event.clientX; suppressGalleryClick.current = false; pauseForInteraction(); }}
                        onPointerUp={(event) => {
                          event.stopPropagation();
                          if (galleryPointerStart.current !== null) {
                            const delta = event.clientX - galleryPointerStart.current;
                            if (Math.abs(delta) > 36) setGallery("photo", galleryPosition + (delta < 0 ? 1 : -1));
                          }
                          galleryPointerStart.current = null;
                        }}
                        onPointerCancel={(event) => { event.stopPropagation(); galleryPointerStart.current = null; }}
                      >
                        <div className={styles.galleryTrack} style={{ width: `${card.images.length * 100}%`, transform: `translate3d(-${galleryPosition * (100 / card.images.length)}%,0,0)` }}>
                          {card.images.map((image) => <img key={image.path} src={asset(image.path)} alt={image.alt} loading="lazy" decoding="async" style={{ flex: `0 0 ${100 / card.images.length}%`, width: `${100 / card.images.length}%` }} />)}
                        </div>
                        <span className={styles.photoLabel}>📸 &nbsp; PHOTO · VIDEO · ANIMATION</span>
                        <div className={styles.photoControls} aria-label="Choose portfolio photo">
                          <button className={styles.photoArrow} type="button" aria-label="Previous portfolio photo" onClick={() => setGallery("photo", galleryPosition - 1)}>‹</button>
                          <div className={styles.photoDots}>
                            {card.images.map((image, photoIndex) => <button key={image.path} type="button" aria-label={`Show portfolio photo ${photoIndex + 1}`} aria-current={photoIndex === galleryPosition ? "true" : undefined} onClick={() => setGallery("photo", photoIndex)} />)}
                          </div>
                          <button className={styles.photoArrow} type="button" aria-label="Next portfolio photo" onClick={() => setGallery("photo", galleryPosition + 1)}>›</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <a className={`${styles.featureImage} ${styles[card.layout]}`} href={card.href} target="_blank" rel="noopener noreferrer" aria-label={card.title}>
                      {card.layout === "studio" || card.layout === "deals" ? (
                        <div className={card.layout === "studio" ? styles.studioGallery : styles.dealsGallery} data-inner-gallery>
                          <div className={styles.galleryTrack} style={{ width: `${card.images.length * 100}%`, transform: `translate3d(-${galleryPosition * (100 / card.images.length)}%,0,0)` }}>
                            {card.images.map((image) => <img key={image.path + image.alt} src={asset(image.path)} alt={image.alt} loading="lazy" decoding="async" style={{ flex: `0 0 ${100 / card.images.length}%`, width: `${100 / card.images.length}%` }} onError={image.fallback ? (event) => { event.currentTarget.onerror = null; event.currentTarget.src = asset(image.fallback!); } : undefined} />)}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={styles.boutiqueGallery}
                          data-inner-gallery
                          onPointerDown={(event) => { event.stopPropagation(); galleryPointerStart.current = event.clientX; suppressGalleryClick.current = false; pauseForInteraction(); }}
                          onPointerUp={(event) => {
                            event.stopPropagation();
                            if (galleryPointerStart.current !== null) {
                              const delta = event.clientX - galleryPointerStart.current;
                              if (Math.abs(delta) > 36) { suppressGalleryClick.current = true; setGallery("boutique", galleryPosition + (delta < 0 ? 1 : -1)); }
                            }
                            galleryPointerStart.current = null;
                          }}
                          onPointerCancel={(event) => { event.stopPropagation(); galleryPointerStart.current = null; suppressGalleryClick.current = false; }}
                          onClickCapture={(event) => { if (suppressGalleryClick.current) { event.preventDefault(); event.stopPropagation(); suppressGalleryClick.current = false; } }}
                        >
                          <div className={styles.galleryTrack} style={{ width: `${card.images.length * 100}%`, transform: `translate3d(-${galleryPosition * (100 / card.images.length)}%,0,0)` }}>
                            {card.images.map((image) => <img key={image.path} src={asset(image.path)} alt={image.alt} loading="lazy" decoding="async" style={{ flex: `0 0 ${100 / card.images.length}%`, width: `${100 / card.images.length}%` }} />)}
                          </div>
                        </div>
                      )}
                    </a>
                  )}
                  <div className={styles.featureContent}>
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                    {(card.id === "studio" || card.id === "deals") && (
                      <a className={styles.socialIconLink} href={card.href} target="_blank" rel="noopener noreferrer" aria-label="Enquire on WhatsApp">
                        <img className={styles.socialIcon} src={asset("social-icons/whatsapp.svg")} alt="WhatsApp" loading="lazy" />
                      </a>
                    )}
                    <a href={card.href} target="_blank" rel="noopener noreferrer">{card.action}</a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className={styles.carouselControls}>
          <button type="button" className={styles.carouselArrow} onClick={() => move(-1)} disabled={maxIndex === 0} aria-label="Previous services">‹</button>
          <div className={styles.carouselDots} aria-label="Choose carousel slide">
            {Array.from({ length: maxIndex + 1 }, (_, dotIndex) => (
              <button key={dotIndex} type="button" className={dotIndex === index ? styles.activeDot : ""} aria-label={`Show services starting at position ${dotIndex + 1}`} aria-current={dotIndex === index ? "true" : undefined} onClick={() => setIndex(dotIndex)} />
            ))}
          </div>
          <button type="button" className={styles.carouselArrow} onClick={() => move(1)} disabled={maxIndex === 0} aria-label="Next services">›</button>
          <button
            type="button"
            className={styles.autoplayToggle}
            onClick={() => {
              if (reducedMotion) {
                setMotionOverride((current) => !current);
                setPaused(false);
              } else {
                setPaused((current) => !current);
              }
            }}
            aria-label={reducedMotion ? (motionOverride ? "Disable carousel motion" : "Enable carousel motion") : (paused ? "Play automatic carousel playback" : "Pause automatic carousel playback")}
            aria-pressed={reducedMotion ? motionOverride : paused}
          >
            {reducedMotion ? (motionOverride ? "Disable motion" : "Enable motion") : (paused ? "Play" : "Pause")}
          </button>
        </div>
        <p className={styles.carouselHint}>SWIPE OR USE THE ARROWS TO EXPLORE OUR SERVICES</p>
      </div>

      <div className={styles.sectionActions}>
        <a className={styles.smallSiteLink} href={SITE} target="_blank" rel="noopener noreferrer">VISIT ROYALTY MUSIC HUB ↗</a>
      </div>
    </section>
  );
}
