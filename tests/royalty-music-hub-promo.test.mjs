import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("authenticated Home Hero contains the three-image Royalty Music Hub carousel", async () => {
  const page = await read("../src/app/home/page.tsx");
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  assert.match(page, /RoyaltyMusicHubCarousel/);
  assert.match(page, /dashboardStyles\.royaltyPromoArt/);
  assert.match(component, /Royalty%20Music%20Hub%20Studio%20Banner\.webp/);
  assert.match(component, /royalty-live-performance\.webp/);
  assert.match(component, /royalty-music-community\.webp/);
  assert.match(component, /LIVE PERFORMANCE/);
  assert.match(component, /MUSIC BRINGS US TOGETHER/);
});

test("Home Hero carousel CTA is centred and links to the verified Royalty Music Hub site", async () => {
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.match(component, /https:\/\/royalty-music-hub-production\.samvolume1\.workers\.dev\//);
  assert.match(component, /CLICK TO EXPLORE ROYALTY MUSIC HUB/);
  assert.match(styles, /top:\s*50%/);
  assert.match(styles, /left:\s*50%/);
  assert.match(styles, /translate\(-50%,\s*-50%\)/);
  // The Hero now uses a lightweight 200ms pop-up (scale + opacity), not the old 240ms fade.
  assert.match(styles, /opacity 200ms ease/);
  assert.match(styles, /transform 200ms cubic-bezier/);
  assert.match(styles, /scale\(\.985\)/);
  assert.match(styles, /max-width:\s*270px/);
});

test("Welcome page adds one clickable Royalty Music Hub thumbnail without editing Login", async () => {
  const page = await read("../src/app/page.tsx");
  const card = await read("../src/components/royalty-music-hub-welcome-card.tsx");
  const styles = await read("../src/components/royalty-music-hub-welcome-card.module.css");
  const login = await read("../src/app/login/page.tsx");
  assert.match(page, /RoyaltyMusicHubWelcomeCard/);
  assert.match(card, /https:\/\/royalty-music-hub-production\.samvolume1\.workers\.dev\//);
  assert.match(card, /target="_blank"/);
  assert.match(card, /Discover Royalty Music Hub/);
  assert.match(styles, /top:\s*50%/);
  assert.match(styles, /left:\s*50%/);
  assert.match(styles, /translate\(-50%,\s*-50%\)/);
  assert.doesNotMatch(login, /Royalty Music Hub/);
});

test("mobile Home Hero restores carousel visibility while preserving the existing compact slot", async () => {
  const styles = await read("../src/app/home/bolt-dashboard.module.css");
  assert.match(styles, /\.royaltyPromoArt\s*\{[^}]*width:\s*min\(100%,\s*270px\)/s);
  assert.match(styles, /@media\s*\(max-width:\s*680px\)[\s\S]*?\.royaltyPromoArt\s*\{[^}]*width:\s*min\(100%,\s*250px\)/);
  assert.match(styles, /\.royaltyPromoArt\s*\{[^}]*pointer-events:\s*auto/s);
});


test("Home Hero places the restored oversized golden T emblem at the exact centre", async () => {
  const page = await read("../src/app/home/page.tsx");
  const styles = await read("../src/app/home/bolt-dashboard.module.css");
  const emblem = await read("../public/images/tizibane-golden-t-emblem.svg");
  assert.match(page, /tizibane-golden-t-emblem\.svg/);
  assert.match(styles, /\.royaltyBrandMark\s*\{[^}]*top:\s*50%[^}]*left:\s*50%[^}]*translate\(-50%,\s*-50%\)/s);
  assert.match(styles, /width:\s*clamp\(190px,\s*28vw,\s*260px\)/);
  assert.match(emblem, /ellipse/);
  assert.match(emblem, /#d7b45b/);
  assert.match(emblem, /fill="#76558f"/);
  assert.match(emblem, /<path/);
  assert.doesNotMatch(emblem, /<image|linearGradient|radialGradient|<filter|feGaussianBlur/);
});

test("Home Hero carousel uses a lightweight 200ms pop-up and six-second interval", async () => {
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.match(component, /6000/);
  assert.match(styles, /opacity 200ms ease/);
  assert.match(styles, /transform 200ms cubic-bezier/);
  assert.match(styles, /scale\(\.985\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});

test("Hero carousel images fill the frame without letterbox bars", async () => {
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.match(styles, /object-fit:\s*cover/);
  assert.match(styles, /object-position:\s*center/);
  assert.match(styles, /width:\s*100%/);
  assert.match(styles, /height:\s*100%/);
});


test("Hero carousel removes letterbox bars and navigation controls while keeping the CTA text unchanged", async () => {
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.doesNotMatch(component, /styles\.controls|Previous image|Next image|Choose image|Pause automatic slideshow/);
  assert.match(styles, /object-fit:\s*cover/);
  assert.doesNotMatch(styles, /\.controls|\.dots/);
  assert.match(component, /CLICK TO EXPLORE ROYALTY MUSIC HUB/);
  assert.match(styles, /background:\s*#d8c7f2/i);
  assert.doesNotMatch(styles, /background:\s*rgba\(118,\s*85,\s*143,/i);
  assert.match(styles, /font:\s*850 9px\/1\.2 Inter, Arial, sans-serif/);
  assert.match(styles, /color:\s*#211727/);
});


test("Home Hero stacks copy, T emblem and Royalty carousel without overlap on phones", async () => {
  const styles = await read("../src/app/home/bolt-dashboard.module.css");
  const mobile = styles.match(/@media \(max-width: 680px\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
  assert.match(mobile, /display:\s*flex/);
  assert.match(mobile, /flex-direction:\s*column/);
  assert.match(mobile, /\.heroCopy\s*\{[^}]*order:\s*1/s);
  assert.match(mobile, /\.royaltyBrandMark\s*\{[^}]*position:\s*relative/s);
  assert.match(mobile, /\.royaltyBrandMark\s*\{[^}]*order:\s*2/s);
  assert.match(mobile, /\.royaltyPromoArt\s*\{[^}]*order:\s*3/s);
  assert.match(mobile, /\.royaltyPromoArt\s*\{[^}]*margin:\s*0 auto/s);
});


test("phone Hero CSS places the emblem before the carousel after desktop positioning rules", async () => {
  const styles = await read("../src/app/home/bolt-dashboard.module.css");
  const finalMobile = styles.slice(styles.lastIndexOf("@media (max-width: 680px)"));
  assert.match(finalMobile, /\.royaltyBrandMark\s*\{[^}]*position:\s*relative/s);
  assert.match(finalMobile, /\.royaltyBrandMark\s*\{[^}]*order:\s*2/s);
  assert.match(finalMobile, /\.royaltyPromoArt\s*\{[^}]*order:\s*3/s);
  assert.match(finalMobile, /\.royaltyBrandMark\s*\{[^}]*transform:\s*none/s);
});
