import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Royalty Music Hub carousel is removed from Home and featured at the top of FUNZONE", async () => {
  const home = await read("../src/app/home/page.tsx");
  const funzone = await read("../src/app/home/events/page.tsx");
  assert.doesNotMatch(home, /RoyaltyMusicHubCarousel|royaltyPromoArt/);
  assert.match(funzone, /RoyaltyMusicHubCarousel/);
  assert.match(funzone, /funzone-featured-post/);
  assert.match(funzone, /FEATURED PARTNER/);
  assert.match(funzone, /Royalty Music Hub/);
  assert.ok(funzone.indexOf("funzone-featured-post") < funzone.indexOf("event-create"));
});

test("featured carousel retains its three original slides, CTA destination and text", async () => {
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.match(component, /https:\/\/royalty-music-hub-production\.samvolume1\.workers\.dev\//);
  assert.match(component, /CLICK TO EXPLORE ROYALTY MUSIC HUB/);
  assert.match(component, /Royalty%20Music%20Hub%20Studio%20Banner\.webp/);
  assert.match(component, /royalty-live-performance\.webp/);
  assert.match(component, /royalty-music-community\.webp/);
  assert.match(styles, /background:\s*#d8c7f2/i);
  assert.match(styles, /opacity 200ms ease/);
  assert.match(styles, /transform 200ms cubic-bezier/);
  assert.match(styles, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(styles, /max-width:\s*640px/);
});

test("carousel keeps visibility-aware six-second rotation and reduced-motion support", async () => {
  const component = await read("../src/components/royalty-music-hub-carousel.tsx");
  const styles = await read("../src/components/royalty-music-hub-carousel.module.css");
  assert.match(component, /IntersectionObserver/);
  assert.match(component, /6000/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /object-fit:\s*cover/);
});

test("Welcome page keeps its clickable Royalty Music Hub thumbnail without changing Login", async () => {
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

test("Home Hero keeps its right-aligned milky-purple golden T emblem without carousel placement rules", async () => {
  const home = await read("../src/app/home/page.tsx");
  const styles = await read("../src/app/home/bolt-dashboard.module.css");
  const emblem = await read("../public/images/tizibane-golden-t-emblem.svg");
  assert.match(home, /tizibane-golden-t-emblem\.svg/);
  assert.doesNotMatch(home, /RoyaltyMusicHubCarousel|royaltyPromoArt/);
  assert.doesNotMatch(styles, /royaltyPromoArt/);
  assert.match(styles, /\.royaltyBrandMark\s*\{[^}]*top:\s*50%[^}]*left:\s*auto[^}]*right:\s*0[^}]*translateY\(-50%\)/s);
  assert.equal((emblem.match(/<circle cx=/g) || []).length, 2);
  assert.match(emblem, /#d7b45b/);
  assert.match(emblem, /<circle cx="300" cy="300" r="285" stroke-width="7" transform="matrix\(1 0 0 0\.7071 0 87\.87\)"\/>/);
  assert.match(emblem, /<circle cx="300" cy="300" r="252" stroke-width="5\.5" transform="matrix\(0\.7071 0 0 1 87\.87 0\)"\/>/);
  assert.equal((emblem.match(/<path transform=/g) || []).length, 7);
  assert.equal((emblem.match(/<path transform="translate\([^"]+\) scale\(1\.5\) translate\(/g) || []).length, 6);
  assert.match(emblem, /aria-label="[^"]*oppositely tilted three-dimensional golden rings and stars"/);
  assert.doesNotMatch(emblem, /translate\(-375 -375\) scale\(2\.25\)/);
  assert.match(emblem, /transform="translate\(300 300\) scale\(0\.4\) translate\(-300 -300\) translate\(-150 -150\) scale\(1\.5\)" fill="#d9cbea"/);
});
