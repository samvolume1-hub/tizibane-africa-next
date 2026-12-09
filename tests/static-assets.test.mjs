import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const publicRoot = path.join(root, "public");
const imageRoot = path.join(publicRoot, "images");
const sourceRoots = [path.join(root, "src"), publicRoot];
const sourceExtensions = new Set([".css", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".webmanifest"]);
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg", ".gif"]);

async function walk(directory, skipImages = false) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (skipImages && absolute === imageRoot) continue;
      files.push(...await walk(absolute, skipImages));
    } else if (entry.isFile()) {
      files.push(absolute);
    }
  }
  return files;
}

test("all local /images references resolve to committed public assets", async () => {
  const files = (await Promise.all(sourceRoots.map(directory => walk(directory, true)))).flat();
  const sourceFiles = files.filter(file => sourceExtensions.has(path.extname(file).toLowerCase()));
  const missing = [];
  for (const file of sourceFiles) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/\/images\/([^\x22\x27\x60\r\n)]+)/g)) {
      let relative;
      try {
        relative = decodeURIComponent(match[1].trim().split(/[?#]/, 1)[0]);
        if (relative.includes("$" + "{")) continue;
      } catch {
        missing.push({ file: path.relative(root, file), reference: match[0], reason: "invalid URL encoding" });
        continue;
      }
      const target = path.resolve(imageRoot, relative);
      if (!target.startsWith(imageRoot + path.sep)) {
        missing.push({ file: path.relative(root, file), reference: match[0] });
        continue;
      }
      try {
        await access(target);
      } catch {
        missing.push({ file: path.relative(root, file), reference: match[0] });
      }
    }
  }
  assert.deepEqual(missing, [], "Broken local image references were found");
});

test("public image assets do not contain byte-identical duplicate files", async () => {
  const files = (await walk(imageRoot)).filter(file => imageExtensions.has(path.extname(file).toLowerCase()));
  const byHash = new Map();
  for (const file of files) {
    const bytes = await readFile(file);
    const hash = createHash("sha256").update(bytes).digest("hex");
    const names = byHash.get(hash) ?? [];
    names.push(path.relative(publicRoot, file));
    byHash.set(hash, names);
  }
  const duplicates = [...byHash.values()].filter(names => names.length > 1);
  assert.deepEqual(duplicates, [], "Duplicate image files should use one canonical asset path");
});
