import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const controller = readFileSync(new URL("src/components/smart-dormancy-controller.tsx", root), "utf8");
const homeLayout = readFileSync(new URL("src/app/home/layout.tsx", root), "utf8");
const css = readFileSync(new URL("src/app/smart-dormancy.css", root), "utf8");
const spotlight = readFileSync(new URL("src/components/spotlight-vertical-feed.tsx", root), "utf8");
const spotlightHub = readFileSync(new URL("src/components/spotlight-hub.tsx", root), "utf8");
const messages = readFileSync(new URL("src/app/home/messages/page.tsx", root), "utf8");
const appLayout = readFileSync(new URL("src/app/layout.tsx", root), "utf8");

test("Smart Dormancy observes authenticated app sections and emits lifecycle events", () => {
  assert.match(controller, /new IntersectionObserver/);
  assert.match(controller, /\.app-layout \.app-content section/);
  assert.match(controller, /dataset\.tizibaneActivity = state/);
  assert.match(controller, /tizibane:section-active/);
  assert.match(controller, /tizibane:section-dormant/);
  assert.match(controller, /new MutationObserver/);
  assert.match(controller, /visibilitychange/);
});

test("Dormancy never unmounts sections, clears content, or pauses media", () => {
  assert.doesNotMatch(controller, /\.remove\(\)|replaceChildren\(|innerHTML\s*=|audio\.pause\(|video\.pause\(/);
  assert.match(controller, /section\.contains\(document\.activeElement\)/);
  assert.match(controller, /focusin/);
  assert.match(controller, /focusout/);
});

test("calls, messaging workspaces, dialogs and embedded media are excluded", () => {
  assert.match(controller, /tizibane-call-active/);
  assert.match(controller, /setActivity\(section, "active"\)/);
  assert.match(controller, /!document\.body\.classList\.contains\("tizibane-call-active"\)/);
  assert.match(controller, /messages-workspace/);
  assert.match(controller, /messages-chat-pane/);
  assert.match(controller, /audio/);
  assert.match(controller, /video/);
  assert.match(controller, /iframe/);
  assert.match(messages, /ConversationLive/);
});

test("content-visibility starts only after a section has been measured while visible", () => {
  assert.match(controller, /dataset\.tizibaneContentReady = "true"/);
  assert.match(controller, /getBoundingClientRect\(\)\.height/);
  assert.match(controller, /ResizeObserver/);
  assert.match(css, /content-visibility:\s*auto/);
  assert.match(css, /contain-intrinsic-size:\s*auto var\(--tizibane-intrinsic-size/);
  assert.match(css, /body\.tizibane-call-active[\s\S]*?content-visibility:\s*visible/);
});

test("Spotlight feed polling pauses off-screen and resumes only while its page is active", () => {
  assert.match(spotlightHub, /getElementById\("spotlight-vertical-feed"\)/);
  assert.match(spotlightHub, /tizibane:section-active/);
  assert.match(spotlightHub, /tizibane:section-dormant/);
  assert.match(spotlightHub, /if \(!mounted \|\| !sectionActive/);
  assert.match(spotlightHub, /stopPolling\(\)/);
  assert.match(spotlightHub, /startPolling\(\)/);
  assert.match(spotlightHub, /setInterval/);
});

test("the lifecycle controller is mounted only inside authenticated app routes", () => {
  assert.match(homeLayout, /SmartDormancyController/);
  assert.doesNotMatch(appLayout, /SmartDormancyController/);
});

test("Spotlight carousels pause while their containing section is dormant and resume from the saved index", () => {
  assert.match(spotlight, /let sectionActive = root\.dataset\.tizibaneActivity !== "dormant"/);
  assert.match(spotlight, /!sectionActive/);
  assert.match(spotlight, /tizibane:section-active/);
  assert.match(spotlight, /tizibane:section-dormant/);
  assert.match(spotlight, /indices\.get\(frame\)/);
});
