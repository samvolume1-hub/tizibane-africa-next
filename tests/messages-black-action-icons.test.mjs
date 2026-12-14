import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");

test("Messages call and message-action icons use black while retaining their grey glass controls", () => {
  const rule = styles.match(/\/\* Messages: keep the soft grey glass controls, with crisp black iconography\. \*\/([\s\S]*)$/)?.[1] ?? "";
  assert.match(rule, /\.message-call-button[\s\S]*?\.message-action-trigger/);
  assert.match(rule, /color:\s*#17151b\s*!important/);
  assert.match(rule, /\.message-call-button svg[\s\S]*?stroke:\s*#17151b\s*!important/);
  assert.match(rule, /\.message-action-trigger span[\s\S]*?color:\s*#17151b\s*!important/);
  assert.doesNotMatch(rule, /background\s*:/i);
});
