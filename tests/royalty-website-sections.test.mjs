import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const component = read("../src/components/royalty-website-sections.tsx");
const funzone = read("../src/app/home/events/page.tsx");
const premium = read("../src/app/home/premium/page.tsx");

test("FUNZONE adds the original Sam Shane Music World showcase without removing the existing Royalty carousel", () => {
  assert.match(funzone, /<RoyaltyMusicHubCarousel\s*\/>/);
  assert.match(funzone, /<RoyaltyYouTubeShowcase\s*\/>/);
  assert.ok(component.includes("<span className={styles.kicker}>Watch · Listen · Be inspired</span>"));
  assert.ok(component.includes("<h2 id=\"tizibane-royalty-youtube-title\">Sam Shane Music World on YouTube</h2>"));
  assert.ok(component.includes("Sam Shane Music World on YouTube"));
  assert.match(component, /https:\/\/www\.youtube\.com\/\@samshanemusicworld6626/);
  assert.match(component, /sub_confirmation=1/);
  for (const id of ["uP33XtCKLXw", "tdnRpvw7T9s", "rdwET7Q8d-U", "clH4OENVeSc"]) assert.ok(component.includes(id));
  assert.match(component, /youtube\.com\/embed/);
  assert.match(component, /Watch on YouTube/);
  assert.match(component, /Comment on YouTube/);
  assert.match(component, /Subscribe/);
  assert.match(component, /default\.jpg/);
  assert.match(component, /thumbUnavailable/);
});

test("PREMIUM adds all four One Creative Family cards and preserves the marketplace", () => {
  assert.match(premium, /<OneCreativeFamilySection\s*\/>/);
  assert.ok(component.includes("<span className={styles.kicker}>One creative family</span>"));
  assert.ok(component.includes("<h2 id=\"tizibane-one-family-title\">Music, Creativity &amp; Learning</h2>"));
  assert.ok(component.includes("Music, Creativity &amp; Learning"));
  assert.match(premium, /premium-live-marketplace/);
  for (const title of ["ROYALTY AUDIO STUDIO", "PHOTO, VIDEO & ANIMATION", "ROYALTY BOUTIQUES", "MUSIC DEALS & CONTRACTS"]) assert.ok(component.includes(title));
  assert.ok(component.includes("social-icons/whatsapp.svg"));
  assert.match(component, /fallback: "Royalty-Empire-Audio-Studio.jpg"/);
  assert.match(component, /7200/);
  assert.match(component, /5400/);
  assert.match(component, /prefers-reduced-motion/);
  assert.match(component, /IntersectionObserver/);
  assert.match(component, /galleryPointerStart/);
  assert.match(component, /suppressCarouselClick/);
  assert.match(component, /suppressGalleryClick/);
  assert.ok(component.indexOf("styles.photoControls") < component.indexOf("styles.featureContent"));
  assert.match(component, /9000/);
  assert.ok(component.includes("pauseFor(1600)"));
  assert.ok(component.includes('id: "studio" as const, cardIndex: 0, offset: 0'));
  assert.ok(component.includes('id: "deals" as const, cardIndex: 3, offset: 1350'));
  assert.ok(component.includes('id: "boutique" as const, cardIndex: 2, offset: 2700'));
  assert.ok(component.includes('id: "photo" as const, cardIndex: 1, offset: 4050'));
  assert.ok(component.includes("const gallerySizes = { studio: 5, photo: 7, boutique: 9, deals: 9 } as const;"));
  assert.match(component, /data-inner-gallery/);
  assert.ok(component.includes("width <= 680 ? 1 : 2"));
});

test("the embedded sections link back to the authoritative Royalty Music Hub website", () => {
  assert.match(component, /https:\/\/royalty-music-hub-spotlight-preview\.onrender\.com/);
  assert.match(component, /VISIT ROYALTY MUSIC HUB/);
  assert.match(component, /EXPLORE THE YOUTUBE CHANNEL/);
});
