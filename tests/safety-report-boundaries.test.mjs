import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const actions = readFileSync(new URL("../src/app/home/safety-actions.ts", import.meta.url), "utf8");
const control = readFileSync(new URL("../src/app/home/report-control.tsx", import.meta.url), "utf8");

test("report UI and server actions use the database-supported unsafe reason", () => {
  assert.match(actions, /const REASONS=\["spam","harassment","unsafe","impersonation","other"\];/);
  assert.match(control, /value: "unsafe", label: "Unsafe or inappropriate content"/);
  assert.doesNotMatch(actions, /"inappropriate"/);
  assert.doesNotMatch(control, /value: "inappropriate"/);
});

test("both report actions validate the submitted reason before writing", () => {
  const memberStart = actions.indexOf("export async function reportMember");
  const blockStart = actions.indexOf("export async function blockMember");
  const postStart = actions.indexOf("export async function reportPost");
  assert.ok(memberStart >= 0 && blockStart > memberStart && postStart > blockStart);
  const memberAction = actions.slice(memberStart, blockStart);
  const postAction = actions.slice(postStart);
  assert.match(memberAction, /!REASONS\.includes\(reason\)/);
  assert.match(postAction, /!REASONS\.includes\(reason\)/);
  assert.match(memberAction, /reporter_id:user\.id/);
  assert.match(postAction, /reporter_id:user\.id/);
});
