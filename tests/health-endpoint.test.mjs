import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../src/app/api/health/route.ts", import.meta.url), "utf8");

test("health endpoint exposes a lightweight liveness check without depending on Supabase", () => {
  assert.match(route, /mode === "live"/);
  assert.match(route, /healthResponse\("ok", "not_checked", 200\)/);
  assert.ok(route.indexOf('if (mode === "live")') < route.indexOf("getSupabaseConfig()"));
});

test("readiness check probes Supabase with a bounded timeout and reports dependency failure", () => {
  assert.match(route, /SUPABASE_HEALTH_TIMEOUT_MS = 3_000/);
  assert.match(route, /AbortController/);
  assert.match(route, /controller\.abort\(\)/);
  assert.match(route, /\/auth\/v1\/health/);
  assert.match(route, /healthResponse\("degraded", "unavailable", 503\)/);
  assert.match(route, /finally\s*\{\s*clearTimeout\(timeout\)/);
});

test("health responses do not expose credentials, host details or provider error bodies", () => {
  assert.match(route, /Cache-Control/);
  assert.match(route, /X-Content-Type-Options/);
  assert.doesNotMatch(route, /service.role|secret.key|process\.env|console\.(log|error)/i);
  assert.doesNotMatch(route, /response\.text\(|response\.json\(/);
});
