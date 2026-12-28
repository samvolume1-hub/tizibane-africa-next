import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const actions = readFileSync(new URL("../src/app/home/safety-actions.ts", import.meta.url), "utf8");
const control = readFileSync(new URL("../src/app/home/report-control.tsx", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261228170000_social_identity_guards.sql", import.meta.url), "utf8");

test("report UI and server actions use the database-supported unsafe reason", () => {
  assert.match(actions, /const REASONS=\["spam","harassment","unsafe","impersonation","other"\];/);
  assert.match(control, /value: "unsafe", label: "Unsafe or inappropriate content"/);
  assert.doesNotMatch(actions, /"inappropriate"/);
  assert.doesNotMatch(control, /value: "inappropriate"/);
});

test("both report actions validate reason and bind reports to the signed-in reporter", () => {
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

test("RLS-owned social and call rows cannot be reassigned across identities or conversations", () => {
  for (const table of ["messages", "friendships", "post_reactions", "call_sessions", "call_participants"]) {
    assert.match(migration, new RegExp("create trigger " + table + "_identity_guard", "i"));
  }
  for (const field of ["conversation_id", "sender_id", "requester_id", "recipient_id", "post_id", "room_name", "started_by", "call_id", "user_id", "invited_by"]) {
    assert.match(migration, new RegExp("new\\." + field + " is distinct from old\\." + field, "i"));
  }
  assert.match(migration, /using errcode = '42501'/);
});
