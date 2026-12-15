import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { createRequire } from "node:module";

const postcss = createRequire(import.meta.url)("postcss");
const root = process.cwd();
const buttonCss = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
function collectStylesheets(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectStylesheets(path);
    return entry.isFile() && entry.name.endsWith(".css") ? [relative(root, path).split(sep).join("/")] : [];
  });
}

// Welcome and Login are deliberately locked; their page-specific CSS is audited
// separately from the authenticated application button system.
const legacySheets = collectStylesheets(resolve(root, "src")).filter((path) =>
  path !== "src/app/auth-readability.css" &&
  path !== "src/app/landing-page.module.css"
);

function stripNegatedBranches(selector) {
  return selector.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, " ");
}

function targetsControl(selector) {
  const positiveSelector = stripNegatedBranches(selector);
  // Preserve the approved small-phone navigation and More-panel treatment.
  if (/(mobile-bottom-nav|mobile-more-panel|mobile-more-menu|mobile-more-signout|tizibane-mobile-link|tizibane-mobile-more-trigger)/i.test(positiveSelector)) return false;
  if (/\.tizibane-shell-theme-label/i.test(positiveSelector)) return false;
  if (/(officialCarouselControls|officialCarouselDots|carouselControls|storyChoice|cardTrigger)/i.test(positiveSelector)) return false;
  if (/\.filter(?:Active)?\s+span/i.test(positiveSelector)) return false;
  if (/:has\([^)]*button[^)]*\)/i.test(selector)) return false;
  if (/:not\(\s*button\s*\*\s*\)/i.test(selector)) return false;
  return controlSelector.test(positiveSelector);
}

function declarations(css) {
  const parsed = postcss.parse(css);
  const rules = [];
  parsed.walkRules((rule) => rules.push(rule));
  return rules;
}

function variableBlock(css, selector) {
  const parsed = postcss.parse(css);
  let found = null;
  parsed.walkRules((rule) => {
    if (rule.selector === selector) {
      found = {};
      rule.walkDecls((decl) => { found[decl.prop] = decl.value; });
    }
  });
  assert.ok(found, `Missing token block: ${selector}`);
  return found;
}

function rgb(hex) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
}

function contrast(foreground, background) {
  const a = rgb(foreground), b = rgb(background);
  const luminance = (channels) => 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

function compositeRgba(value, underlay) {
  const match = value.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/i);
  assert.ok(match, "Expected an rgba() palette value: " + value);
  const alpha = Number(match[4]);
  const base = [0, 2, 4].map((index) => parseInt(underlay.slice(index + 1, index + 3), 16));
  const foreground = [Number(match[1]), Number(match[2]), Number(match[3])];
  const channels = foreground.map((channel, index) => Math.round(channel * alpha + base[index] * (1 - alpha)));
  return "#" + channels.map((channel) => channel.toString(16).padStart(2, "0")).join("");
}

const controlSelector = /(?:\bbutton\b|\.button\b|\.btn\b|\.content-more-trigger\b|\.arrow\b|\.androidButton\b|\.photo-picker\b|\.theme-choice-button\b|\.text-action\b|\.comment-submit-icon\b|\.report-menu-trigger\b|\.profile-image-picker\b|\.messages-open-full\b|\.messages-back-to-chats\b|\.notification-action-button\b|\.feature-admin-link\b|\.premium-wide-button\b|\.premium-contact-seller\b|\.social-profile-tabs\s+a\b|\.tizibane-signout-button\b|\.tizibane-nav-link\b|\.tizibane-nav-submenu\s*>?\s*a\b|\.tizibane-nav-disclosure\b|\.tizibane-create-post\b|\.tizibane-shell-icon\b|\.tizibane-shell-theme\b|\.tizibane-shell-more\b|\.side-nav\s+a\b|\.mobile-bottom-nav\s*[> ]\s*a\b|\.mobile-more-panel\s*>?\s*a\b|\.mobile-more-menu\s*>?\s*summary\b|\.reference-top-actions\s*>\s*a\b|\.reference-story-open\b|\.reference-add-story\b|\.reference-community-cta\s+a\b|\.notification-copy\s+\.text-action\b|\.heroAction\b|\.fileInput::file-selector-button\b|\.createAction\b|\.exploreAction\b|\.group-card-actions\s+\.btn\b|\.group-card-actions\s+button\b|\.groups-search-row\s+\.btn\b|\.group-composer\s+\.btn\b|\.groups-category-chips\s+a\b|\.create-group-section[^{}]*\.submit\b|\.submit\b|\.markAll\b|\.filterActive\b|\.filter\b|\.openLink\b|\.readButton\b|\.people-search\s+\.btn\b|\.person-actions\s+\.text-action\b|\.person-actions\s+\.btn-primary\b|\.dangerButton\b|\.dangerSmall\b|\.secondaryButton\b|\.primaryLink\b|\.utilityButton\b|\.logoutConfirm\s+button\b|\.moreLink\b|\.sidebarAction\b|\.sidebarLogoutConfirm\s+button\b|\.mobileMoreFooter\s+button\b|\.submitButton\b|\.officialFeatureLink\b|\.refreshStatus\b|\.embedUnavailable\s+button\b|\.spotlightShareTrigger\b|\.spotlightSharePanel\s+a\b|\.spotlightSharePanel\s+button\b|\.providerActions\s+a\b|\.providerActionDisabled\b|\.submitLink\b|\.readStory\b|\.navButton\b|\.notificationsLink\b|\.readMoreButton\b|\.premiumButton\b|\.readerClose\b|\.backToStories\b|\.storyDetails\s+summary\b|\bsummary\b|\[role="(?:button|tab|menuitem)"\]|\.tizibane-nav-icon\b|\.tizibane-nav-disclosure-wrap\b|\.mobileLink\b|\.moreTrigger\b|\.desktopMoreTrigger\b|\.mobileMorePanel\s+a\b|\.tizibane-notification-bell\b|\.tizibane-shell-theme\b|\.tizibane-shell-performance\b|\.tizibane-nav-disclosure\b|\.content-more-trigger\b|\.person-more-trigger\b|\.report-menu-trigger\b|\.notification-action-button\b|\.messages-back-to-chats\b|\.photo-picker\b)/i;
const colorProperties = new Set(["color", "-webkit-text-fill-color", "background", "background-color", "background-image", "border", "border-color", "fill", "stroke"]);


test("the button audit automatically covers every authenticated application stylesheet, including route and component CSS modules", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const imports = [...layout.matchAll(/import\s+["']([^"']+\.css)["']/g)]
    .map((match) => `src/app/${match[1].replace(/^\.\//, "")}`)
    .filter((path) => path !== "src/app/auth-readability.css");
  const covered = new Set(legacySheets);
  for (const path of imports) {
    assert.ok(covered.has(path), `Button audit is missing imported stylesheet: ${path}`);
  }
});

test("shared Light and Dark button palettes meet WCAG AA for normal text", () => {
  const light = variableBlock(buttonCss, ":root");
  const dark = variableBlock(buttonCss, 'html[data-theme="dark"]');
  const pairs = [
    ["Light primary", light["--tz-button-primary-text"], light["--tz-button-primary-bottom"]],
    ["Dark primary", dark["--tz-button-primary-text"], dark["--tz-button-primary-bottom"]],
    ["Light secondary", light["--tz-button-secondary-text"], light["--tz-button-secondary-bg"]],
    ["Dark secondary", dark["--tz-button-secondary-text"], dark["--tz-button-secondary-bg"]],
    ["Destructive", light["--tz-button-danger-text"], light["--tz-button-danger-bottom"]],
    ["Soft destructive", light["--tz-button-danger-soft-text"], light["--tz-button-danger-soft-bg"]],
    ["Light theme preview", light["--tz-button-theme-light-text"], light["--tz-button-theme-light-bg"]],
    ["Dark theme preview", light["--tz-button-theme-dark-text"], light["--tz-button-theme-dark-bg"]],
    ["Pale action label", light["--tz-button-light-surface-text"], "#ffffff"],
    ["Light menu", light["--tz-button-menu-text"], compositeRgba(light["--tz-button-menu-bg"], "#ffffff")],
    ["Light menu hover", light["--tz-button-menu-hover-text"], compositeRgba(light["--tz-button-menu-hover-bg"], "#ffffff")],
    ["Dark menu", dark["--tz-button-menu-text"], compositeRgba(dark["--tz-button-menu-bg"], "#21192e")],
    ["Dark menu hover", dark["--tz-button-menu-hover-text"], compositeRgba(dark["--tz-button-menu-hover-bg"], "#21192e")],
    ["Light mobile nav", light["--tz-button-mobile-nav-text"], "#ffffff"],
    ["Dark mobile nav", dark["--tz-button-mobile-nav-text"], "#21192e"],
    ["Light mobile selected nav", light["--tz-button-mobile-nav-active-text"], "#694986"],
    ["Dark mobile selected nav", dark["--tz-button-mobile-nav-active-text"], "#705294"],
    ["Light mobile More active", light["--tz-button-mobile-more-active-text"], light["--tz-button-mobile-more-active-bg"]],
    ["Dark mobile More active", dark["--tz-button-mobile-more-active-text"], compositeRgba(dark["--tz-button-mobile-more-active-bg"], "#21192e")],
    ["Light mobile panel", light["--tz-button-mobile-panel-text"], light["--tz-button-mobile-panel-bg"]],
    ["Dark mobile panel", dark["--tz-button-mobile-panel-text"], dark["--tz-button-mobile-panel-bg"]],
    ["Light compact nav", light["--tz-button-mobile-component-active-text"], light["--tz-button-mobile-component-active-bg"]],
    ["Dark compact nav", dark["--tz-button-mobile-component-active-text"], dark["--tz-button-mobile-component-active-bg"]]
  ];
  for (const [label, foreground, background] of pairs) {
    assert.ok(foreground && background, `${label} palette tokens must be defined`);
    assert.ok(contrast(foreground, background) >= 4.5, `${label} contrast is below 4.5:1`);
  }
});

test("page-specific action controls cannot override the shared button colour palette", () => {
  for (const path of legacySheets) {
    const css = readFileSync(resolve(root, path), "utf8");
    for (const rule of declarations(css)) {
      if (!targetsControl(rule.selector)) continue;
      if (path.endsWith("/globals.css") && !rule.selector.includes(".app-layout")) continue;
      if (rule.selector.includes(".premium-gallery-controls")) continue;
      rule.walkDecls((decl) => {
        if (!colorProperties.has(decl.prop.toLowerCase())) return;
        const value = decl.value.trim().toLowerCase();
        if (["transparent", "none", "inherit", "currentcolor"].includes(value)) return;
        if (decl.prop.toLowerCase() === "border" && /(?:^|\s)(?:0|none|transparent)(?:\s|$)/i.test(value)) return;
        assert.ok(value.includes("var(--tz-button-"), `${path} overrides button colour with ${decl.prop}: ${decl.value} in ${rule.selector}`);
      });
    }
  }
});

test("primary, secondary, destructive and menu actions have explicit shared semantic tokens", () => {
  for (const token of [
    "--tz-button-primary-top", "--tz-button-primary-bottom", "--tz-button-primary-border", "--tz-button-primary-text",
    "--tz-button-secondary-bg", "--tz-button-secondary-border", "--tz-button-secondary-text",
    "--tz-button-danger-top", "--tz-button-danger-bottom", "--tz-button-danger-border", "--tz-button-danger-text",
    "--tz-button-menu-bg", "--tz-button-menu-border", "--tz-button-menu-text",
    "--tz-button-menu-hover-bg", "--tz-button-menu-hover-text",
    "--tz-button-primary-hover-top", "--tz-button-primary-hover-bottom",
    "--tz-button-secondary-hover-bg", "--tz-button-secondary-hover-text",
    "--tz-button-disabled-bg", "--tz-button-disabled-border", "--tz-button-disabled-text",
    "--tz-button-nav-text", "--tz-button-nav-hover-bg", "--tz-button-nav-hover-text",
    "--tz-button-nav-active-bg", "--tz-button-nav-active-text", "--tz-button-nav-border",
    "--tz-button-overlay-bg", "--tz-button-overlay-border", "--tz-button-icon-text",
    "--tz-button-light-surface-text", "--tz-button-theme-light-bg", "--tz-button-theme-light-selected-bg",
    "--tz-button-theme-light-border", "--tz-button-theme-light-selected-border", "--tz-button-theme-light-text",
    "--tz-button-theme-dark-bg", "--tz-button-theme-dark-selected-bg", "--tz-button-theme-dark-border",
    "--tz-button-theme-dark-selected-border", "--tz-button-theme-dark-text",
    "--tz-button-mobile-nav-text", "--tz-button-mobile-nav-active-text", "--tz-button-mobile-nav-active-bg",
    "--tz-button-mobile-nav-active-border", "--tz-button-mobile-more-trigger-text",
    "--tz-button-mobile-more-active-text", "--tz-button-mobile-more-active-bg",
    "--tz-button-mobile-more-dot", "--tz-button-mobile-panel-bg", "--tz-button-mobile-panel-text",
    "--tz-button-mobile-panel-border"
  ]) {
    assert.ok(buttonCss.includes(token), `Missing shared token: ${token}`);
  }
});


test("every shared button token referenced by page controls is defined centrally", () => {
  for (const path of legacySheets) {
    const css = readFileSync(resolve(root, path), "utf8");
    for (const match of css.matchAll(/var\((--tz-button-[\w-]+)/g)) {
      assert.ok(buttonCss.includes(`${match[1]}:`), `${path} uses undefined token ${match[1]}`);
    }
  }
});


test("compact community navigation keeps its approved Light and Dark colour states tokenized", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");
  const reference = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const light = variableBlock(buttonCss, ":root");
  const dark = variableBlock(buttonCss, 'html[data-theme="dark"]');
  assert.equal(light["--tz-button-mobile-component-nav-text"], "#766a80");
  assert.equal(light["--tz-button-mobile-component-active-bg"], "#f1eaf7");
  assert.equal(light["--tz-button-mobile-component-active-text"], "#563477");
  assert.equal(dark["--tz-button-mobile-component-nav-text"], "#c8b9d3");
  assert.equal(dark["--tz-button-mobile-component-active-bg"], "#3b2949");
  assert.equal(dark["--tz-button-mobile-component-active-text"], "#ffffff");
  assert.match(navigation, /\.mobileLink,\.moreTrigger\s*\{[^}]*color:\s*var\(--tz-button-mobile-component-nav-text\)/);
  assert.match(navigation, /\.mobileLink\[aria-current="page"\][^{]*\{[^}]*background:\s*var\(--tz-button-mobile-component-active-bg\)[^}]*color:\s*var\(--tz-button-mobile-component-active-text\)/);
  assert.match(navigation, /html\[data-theme="dark"\][\s\S]*?\.mobileLink,.*?\.moreTrigger\s*\{[^}]*color:\s*var\(--tz-button-mobile-component-nav-text\)/);
  assert.match(reference, /\.tizibane-mobile-link\s*\{\s*color:\s*var\(--tz-button-mobile-nav-text\)/);
  assert.match(reference, /\.tizibane-mobile-more-trigger\s*\{\s*color:\s*var\(--tz-button-mobile-more-trigger-text\)/);
  assert.match(reference, /\.tizibane-mobile-more-panel[\s\S]*?color:\s*var\(--tz-button-mobile-panel-text\)/);
});

test("Spotlight card, story-row and carousel-arrow controls keep their component roles", () => {
  const feed = readFileSync(resolve(root, "src/components/spotlight-vertical-feed.module.css"), "utf8");
  const markup = readFileSync(resolve(root, "src/components/spotlight-vertical-feed.tsx"), "utf8");
  assert.match(markup, /data-control-appearance="content-card"/);
  assert.match(markup, /data-control-appearance="content-row"/);
  assert.match(markup, /data-control-appearance="overlay-icon"/);
  assert.match(buttonCss, /button:not\(\[role="switch"\]\):not\(\[data-control-appearance\]\)/);
  assert.match(buttonCss, /button:not\(\[data-control-appearance\]\)/);
  for (const path of ["src/app/content-button-system.css", "src/app/middle-content-button-sculpting.css", "src/app/global-control-sizing.css"]) {
    const layer = readFileSync(resolve(root, path), "utf8");
    assert.match(layer, /button:not\(\[role="switch"\]\):not\(\[data-control-appearance\]\)/, path + " must respect component-owned appearances");
  }
  assert.match(feed, /\.cardTrigger\{[^}]*background:#eadcf7;color:#21152c/);
  assert.match(feed, /\.storyChoice\{[^}]*background:transparent;color:#21152c/);
  assert.match(feed, /\.carouselControls button\{[^}]*background:var\(--tz-button-overlay-bg\);color:var\(--tz-button-primary-text\)/);
  assert.match(feed, /var\(--tz-button-overlay-border\)/);
  assert.match(feed, /\.imageCount\{[^}]*border:1px solid rgba\(255,255,255,\.65\)/);
  const rail = readFileSync(resolve(root, "src/components/member-discovery-rail.tsx"), "utf8");
  const railCss = readFileSync(resolve(root, "src/components/member-discovery-rail.module.css"), "utf8");
  assert.match(rail, /data-control-appearance="icon"/);
  assert.match(railCss, /\.arrow\{[^}]*var\(--tz-button-secondary-bg\)[^}]*var\(--tz-button-icon-text\)/);
});

test("the approved phone Dark Mode More glyph keeps pure black dots", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const dark = variableBlock(buttonCss, 'html[data-theme="dark"]');
  assert.equal(dark["--tz-button-mobile-more-dot"], "#000000");
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout \.tizibane-mobile-more-trigger > \.tizibane-mobile-more-glyph > i \{[\s\S]*?display: block !important;[\s\S]*?width: 4px !important;[\s\S]*?height: 4px !important;[\s\S]*?border-radius: 50% !important;[\s\S]*?background: var\(--tz-button-mobile-more-dot\) !important/);
});
