"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./royalty-music-hub-carousel.module.css";

const ROYALTY_MUSIC_HUB_URL = "https://royalty-music-hub-production.samvolume1.workers.dev/";

const slides = [
  {
    src: "/images/Royalty%20Music%20Hub%20Studio%20Banner.webp",
    alt: "Royalty Music Hub studio identity with crown, headphones and sound equaliser",
    label: "ROYALTY MUSIC",
  },
  {
    src: "/images/royalty-live-performance.webp",
    alt: "Musician performing live before an enthusiastic audience",
    label: "LIVE PERFORMANCE",
  },
  {
    src: "/images/royalty-music-community.webp",
    alt: "Friends celebrating together at an outdoor music gathering",
    label: "MUSIC BRINGS US TOGETHER",
  },
];

export function RoyaltyMusicHubCarousel() {
  const rootRef = useRef<HTMLElement | null>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.01 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion || !inView || !pageVisible) return;
    const timer = window.setInterval(() => {
      setCurrent((index) => (index + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, inView, pageVisible]);

  const move = (direction: number) => {
    setCurrent((index) => (index + direction + slides.length) % slides.length);
    setPaused(true);
  };

  return (
    <section
      ref={rootRef}
      className={styles.carousel}
      aria-label="Royalty Music Hub promotional image carousel"
      onMouseEnter={() => setPaused(true)}
    >
      <div className={styles.slides} aria-live="off">
        {slides.map((slide, index) => {
          const active = index === current;
          return (
            <div
              className={active ? `${styles.slide} ${styles.active}` : styles.slide}
              key={slide.src}
              aria-hidden={!active}
              inert={!active}
            >
              <img
                src={slide.src}
                alt={slide.alt}
                width={index === 0 ? 1672 : index === 1 ? 1054 : 986}
                height={index === 0 ? 941 : index === 1 ? 591 : 655}
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={index === 0 ? "high" : "auto"}
              />
              <span className={styles.shade} aria-hidden="true" />
              <span className={styles.caption}>{slide.label}</span>
            </div>
          );
        })}
      </div>

      <a
        className={styles.cta}
        href={ROYALTY_MUSIC_HUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Click to explore Royalty Music Hub in a new tab"
      >
        CLICK TO EXPLORE ROYALTY MUSIC HUB <span aria-hidden="true">↗</span>
      </a>

      <div className={styles.controls} aria-label="Carousel controls">
        <button type="button" onClick={() => move(-1)} aria-label="Previous image">‹</button>
        <div className={styles.dots} role="group" aria-label="Choose image">
          {slides.map((slide, index) => (
            <button
              type="button"
              key={slide.src}
              className={index === current ? styles.activeDot : undefined}
              aria-label={`Show image ${index + 1}`}
              aria-current={index === current ? "true" : undefined}
              onClick={() => {
                setCurrent(index);
                setPaused(true);
              }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-label={paused || reducedMotion ? "Resume automatic slideshow" : "Pause automatic slideshow"}
          title={paused || reducedMotion ? "Resume slideshow" : "Pause slideshow"}
        >
          {paused || reducedMotion ? "▶" : "Ⅱ"}
        </button>
        <button type="button" onClick={() => move(1)} aria-label="Next image">›</button>
      </div>
    </section>
  );
}
