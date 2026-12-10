import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const controls = readFileSync(new URL("../src/components/call-controls.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/calling.css", import.meta.url), "utf8");

test("conversation call controls use short, accessible Voice and Video labels", () => {
  assert.match(controls, /aria-label="Start a voice call"[\s\S]*?startCall\("audio"\)[\s\S]*?<span>\{busy === "audio" \? "Calling…" : "Voice"\}<\/span>/);
  assert.match(controls, /aria-label="Start a video call"[\s\S]*?startCall\("video"\)[\s\S]*?<span>\{busy === "video" \? "Calling…" : "Video"\}<\/span>/);
});

test("call buttons keep labels unbroken and adapt cleanly on narrow screens", () => {
  assert.match(styles, /\.message-call-button\s*\{[^}]*white-space:\s*nowrap/s);
  assert.match(styles, /\.message-call-button span\s*\{\s*white-space:\s*nowrap/s);
  assert.match(styles, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(styles, /@media\s*\(max-width:\s*280px\)[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(styles, /background:\s*linear-gradient\(145deg,#68408b,#40205f\) !important/);
});
