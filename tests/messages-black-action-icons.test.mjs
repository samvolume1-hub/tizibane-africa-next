import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
const conversation = readFileSync(resolve(root, "src/components/conversation-live.tsx"), "utf8");
const calls = readFileSync(resolve(root, "src/components/call-controls.tsx"), "utf8");

test("black icon rules target the actual rendered Messages controls", () => {
  const rule = styles.match(/\/\* Messages: preserve the grey glass surfaces[\s\S]*$/)?.[0] ?? "";
  assert.match(conversation, /className="message-live-panel"/);
  assert.match(conversation, /className="message-action-trigger"/);
  assert.match(calls, /className="message-call-button"/);
  assert.match(rule, /\.messages-chat-pane \.message-live-panel \.message-chat-toolbar \.message-call-actions \.message-call-button/);
  assert.match(rule, /\.message-thread \.message-bubble \.message-bubble-meta \.message-action-wrap \.message-action-trigger/);
  assert.match(rule, /stroke:\s*#111111\s*!important/);
  assert.match(rule, /color:\s*#111111\s*!important/);
  assert.doesNotMatch(rule, /background\s*:/i);
});
