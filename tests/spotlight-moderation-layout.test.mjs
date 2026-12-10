import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/premium/admin/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/premium/admin/spotlight-moderation.module.css", import.meta.url), "utf8");
const actions = readFileSync(new URL("../src/app/home/premium/spotlight-actions.ts", import.meta.url), "utf8");

test("Spotlight moderation uses a dedicated responsive dashboard stylesheet", () => {
  assert.ok(page.includes("spotlight-moderation-admin ${styles.moderationSection}"));
  assert.match(styles, /\.moderationSection/);
  assert.match(styles, /\.submissionGrid\s*\{[^}]*grid-template-columns:/);
});

test("submission review presents details, media and decisions as separate readable areas", () => {
  for (const label of ["Submission details", "Media & artwork", "Linked media preview", "Moderation decision"]) {
    assert.ok(page.includes(label), "missing review area: " + label);
  }
  assert.match(page, /<aside className=\{styles\.decisionPanel\}/);
  assert.match(page, /<SpotlightEmbeddedMedia url=\{item\.public_url\}/);
});

test("all existing moderation actions and private artwork safeguards remain wired", () => {
  for (const action of ["moderateSpotlightSubmission", "deleteSpotlightSubmission"]) {
    assert.ok(page.includes("action={" + action + "}"), "missing existing server action " + action);
    assert.ok(actions.includes("export async function " + action), "server action implementation missing " + action);
  }
  for (const status of ["approved", "request_changes", "rejected"]) assert.ok(page.includes(`name="status" value="${status}"`));
  assert.match(page, /disabled=\{missingArtwork\}/);
  assert.match(page, /createSignedUrls\(submissionImagePaths, 60 \* 60\)/);
  assert.match(actions, /requireSpotlightAdmin/);
});

test("desktop, tablet and phone layouts have explicit responsive breakpoints", () => {
  assert.match(styles, /\.submissionGrid\s*\{[^}]*grid-template-columns:minmax\(0,1\.55fr\)/);
  assert.match(styles, /@media\s*\(max-width:\s*980px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*760px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*540px\)/);
  assert.match(styles, /grid-template-columns:minmax\(0,1fr\)/);
  assert.match(styles, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("Light and Dark Mode styling is scoped to the moderation module", () => {
  assert.match(styles, /\.moderationSection\{[^}]*background:/);
  assert.match(styles, /:global\(html\[data-theme="dark"\]\) \.moderationSection/);
  assert.match(styles, /:global\(html\[data-theme="dark"\]\) \.decisionPanel/);
});

test("artwork previews use separate padded canvases and never crop source images", () => {
  assert.match(styles, /\.artworkGrid\{[^}]*grid-template-columns:repeat\(auto-fit/);
  assert.match(styles, /\.artworkLink img\{[^}]*object-fit:contain/);
  assert.match(styles, /\.artworkLink img\{[^}]*aspect-ratio:4\/3/);
  assert.match(styles, /\.artworkLink\{[^}]*overflow:hidden/);
  assert.match(styles, /\.embeddedPreview[^\n]*:global\(iframe\)/);
  assert.match(styles, /:global\(html\[data-theme="dark"\]\) \.artworkLink/);\n  assert.match(styles, /\.artworkGrid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:16px/);\n  assert.match(styles, /\.artworkLink img\{display:block;width:100%;height:clamp\(160px,18vw,230px\)/);\n  assert.match(styles, /height:clamp\(118px,36vw,158px\)/);
});

test("moderation section follows the luminous Spotlight visual language in both themes", () => {
  assert.match(styles, /radial-gradient\(ellipse at 8% 0%/);
  assert.match(styles, /backdrop-filter:blur\(18px\)/);
  assert.match(styles, /linear-gradient\(145deg,rgba\(255,255,255/);
  assert.match(styles, /:global\(html\[data-theme="dark"\]\) \.moderationSection\{background:radial-gradient/);
  assert.match(styles, /\.submissionCard\{[^}]*border-radius:21px/);
});
