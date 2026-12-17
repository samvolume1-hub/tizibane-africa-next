import styles from "./royalty-music-hub-welcome-card.module.css";

const ROYALTY_MUSIC_HUB_URL = "https://royalty-music-hub-production.samvolume1.workers.dev/";

export function RoyaltyMusicHubWelcomeCard() {
  return (
    <section className={styles.section} aria-label="Discover Royalty Music Hub">
      <a
        className={styles.card}
        href={ROYALTY_MUSIC_HUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Discover Royalty Music Hub — opens in a new tab"
      >
        <img
          src="/images/Royalty%20Music%20Hub%20Studio%20Banner.webp"
          alt=""
          aria-hidden="true"
          width="1672"
          height="941"
          loading="lazy"
          decoding="async"
        />
        <span className={styles.shade} aria-hidden="true" />
        <span className={styles.heading}>Discover Royalty Music Hub</span>
        <span className={styles.tagline}>Where music meets inspiration.</span>
        <span className={styles.cta}>DISCOVER ROYALTY MUSIC HUB <span aria-hidden="true">↗</span></span>
      </a>
    </section>
  );
}
