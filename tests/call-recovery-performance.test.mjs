import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const listener = readFileSync(new URL("../src/components/notification-sound-listener.tsx", import.meta.url), "utf8");
const controls = readFileSync(new URL("../src/components/call-controls.tsx", import.meta.url), "utf8");

test("global incoming-call recovery is single-flight and refreshes on foreground return", () => {
  assert.match(listener, /let recoveryInFlight: Promise<void> \| null = null/);
  assert.match(listener, /if \(stopped \|\| recoveryInFlight\) return/);
  assert.match(listener, /document\.addEventListener\("visibilitychange", handleVisibilityChange\)/);
  assert.match(listener, /document\.visibilityState === "visible"\) void recoverPendingCalls\(\)/);
  assert.match(listener, /document\.removeEventListener\("visibilitychange", handleVisibilityChange\)/);
  assert.match(listener, /window\.setInterval\(\(\) => \{ void recoverPendingCalls\(\); \}, 12_000\)/);
  assert.match(listener, /pending-invite recovery threw/);
  assert.match(listener, /finally \{\s*recoveryInFlight = null/);
});

test("conversation call controls do not run a competing 10-second recovery poll", () => {
  assert.match(controls, /void recoverPendingCalls\(\);/);
  assert.doesNotMatch(controls, /setInterval\(\(\) => \{ void recoverPendingCalls\(\); \}, 10_000\)/);
  assert.match(controls, /conversation-scoped lookup for initial route entry/);
  assert.match(controls, /void supabase\.removeChannel\(channel\)/);
});
