import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const component = readFileSync(resolve(root, "src/components/conversation-live.tsx"), "utf8");

test("Messages composer has no idle spelling or personal-safety helper paragraph", () => {
  assert.doesNotMatch(component, /Spelling suggestions are available from your browser/);
  assert.doesNotMatch(component, /Keep personal information safe and report anything concerning/);
});

test("Messages composer hides the empty character count until 3500 characters", () => {
  assert.match(component, /draft\.length >= 3500 && \([\s\S]*?\{draft\.length\}\/4000/);
  assert.doesNotMatch(component, /<span className="field-help">\{draft\.length\}\/4000<\/span>/);
});

test("message sending retains the 4000-character limit and submit behaviour", () => {
  assert.match(component, /maxLength=\{4000\}/);
  assert.match(component, /setDraft\(event\.target\.value\.slice\(0, 4000\)\)/);
  assert.match(component, /const body = draft\.trim\(\);[\s\S]*?if \(!body \|\| sending\) return;/);
  assert.match(component, /<form onSubmit=\{sendMessage\}>/);
  assert.match(component, /\{sending \? "Sending…" : "Send message"\}/);
});

test("message editing retains the 4000-character limit", () => {
  assert.match(component, /setEditDraft\(event\.target\.value\.slice\(0, 4000\)\)/);
  assert.match(component, /if \(!body \|\| body\.length > 4000 \|\| savingEdit\) return;/);
});
