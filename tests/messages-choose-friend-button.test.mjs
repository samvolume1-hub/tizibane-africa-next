import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const messagesPage = readFileSync(new URL("../src/app/home/messages/page.tsx", import.meta.url), "utf8");

test("Messages choose-a-friend action keeps its surface and uses black readable text", () => {
  assert.match(messagesPage, /className="messages-start-link messages-start-primary"/);
  const rule = css.match(/\.app-layout \.messages-new-button,\.app-layout \.messages-start-link \{([\s\S]*?)\n\}/);
  assert.ok(rule, "shared Messages action rule exists");
  assert.match(rule[1], /background:#e5deef/);
  assert.match(rule[1], /color:#111!important/);
  assert.match(rule[1], /-webkit-text-fill-color:#111!important/);
  assert.doesNotMatch(rule[1], /color:#fff!important/);
});
