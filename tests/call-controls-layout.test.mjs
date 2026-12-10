import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const controls = readFileSync(new URL("../src/components/call-controls.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/calling.css", import.meta.url), "utf8");

test("conversation call controls are icon-only with exact accessible names and unchanged actions", () => {
  const voiceButton = controls.match(/<button[^>]*aria-label="Voice call"[^>]*>[\s\S]*?<\/button>/)?.[0];
  const videoButton = controls.match(/<button[^>]*aria-label="Video call"[^>]*>[\s\S]*?<\/button>/)?.[0];

  assert.ok(voiceButton, "voice call button is present");
  assert.ok(videoButton, "video call button is present");
  assert.match(voiceButton, /title="Voice call"/);
  assert.match(videoButton, /title="Video call"/);
  assert.match(voiceButton, /onClick=\{\(\) => void startCall\("audio"\)\}/);
  assert.match(videoButton, /onClick=\{\(\) => void startCall\("video"\)\}/);
  assert.match(voiceButton, /<svg[^>]*aria-hidden="true"/);
  assert.match(videoButton, /<svg[^>]*aria-hidden="true"/);
  assert.doesNotMatch(voiceButton, /<span|>\s*(?:Voice|Calling)/);
  assert.doesNotMatch(videoButton, /<span|>\s*(?:Video|Calling)/);
});

test("icon-only call buttons remain centered and preserve their purple dimensions", () => {
  assert.match(styles, /\.message-call-button\s*\{[^}]*display:\s*inline-flex[^}]*align-items:\s*center[^}]*justify-content:\s*center/s);
  assert.match(styles, /\.message-call-button\s*\{[^}]*min-width:\s*112px[^}]*min-height:\s*42px[^}]*padding:\s*9px 14px/s);
  assert.match(styles, /background:\s*linear-gradient\(145deg,#68408b,#40205f\) !important/);
  assert.match(styles, /\.message-call-button svg\s*\{[^}]*display:\s*block[^}]*width:\s*16px[^}]*height:\s*16px/s);
  assert.match(styles, /\.message-call-actions\s*\{[^}]*display:\s*flex[^}]*flex-wrap:\s*nowrap/s);
  assert.match(styles, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(styles, /@media\s*\(max-width:\s*280px\)[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
