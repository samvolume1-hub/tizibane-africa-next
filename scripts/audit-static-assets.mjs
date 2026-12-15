import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const imageRoot = path.join(root, "public", "images");
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg", ".gif", ".avif"]);
const textExtensions = new Set([
  ".css", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json",
  ".md", ".yml", ".yaml", ".html", ".webmanifest", ".sql",
]);

async function walk(directory, { skipImages = false, includeAllFiles = false } = {}) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (skipImages && absolute === imageRoot) continue;
      if (["node_modules", ".next", ".git", "coverage"].includes(entry.name)) continue;
      files.push(...await walk(absolute, { skipImages, includeAllFiles }));
    } else if (entry.isFile() && (includeAllFiles || textExtensions.has(path.extname(entry.name).toLowerCase()))) {
      files.push(absolute);
    }
  }
  return files;
}

async function readSources(paths) {
  return Promise.all(paths.map(async (file) => ({
    path: path.relative(root, file).replaceAll(path.sep, "/"),
    content: await readFile(file, "utf8"),
  })));
}

const runtimePaths = [
  ...await walk(path.join(root, "src"), { skipImages: true }),
  ...await walk(path.join(root, "public"), { skipImages: true }),
  ...await walk(path.join(root, "android"), { skipImages: true }),
  ...await walk(path.join(root, "supabase"), { skipImages: true }),
  ...["package.json", "next.config.ts", "middleware.ts"]
    .map((file) => path.join(root, file)),
];
const buildPaths = await walk(path.join(root, "scripts"));
const testPaths = await walk(path.join(root, "tests"));
const documentationPaths = [
  ...await walk(path.join(root, "docs")),
  ...["README.md", "AI-HANDOVER.md", "AI-INSPECTION-REPORT.md", "PRODUCT-AND-ARCHITECTURE.md"]
    .map((file) => path.join(root, file)),
];
const [runtime, build, tests, documentation] = await Promise.all([
  readSources(runtimePaths),
  readSources(buildPaths),
  readSources(testPaths),
  readSources(documentationPaths),
]);
const imageFiles = (await walk(imageRoot, { includeAllFiles: true }))
  .filter((file) => imageExtensions.has(path.extname(file).toLowerCase()));

function references(asset, sources) {
  const basename = path.basename(asset);
  const variants = new Set([
    basename.toLowerCase(),
    encodeURIComponent(basename).toLowerCase(),
    basename.replaceAll(" ", "%20").toLowerCase(),
  ]);
  return sources
    .filter((source) => [...variants].some((variant) => source.content.toLowerCase().includes(variant)))
    .map((source) => source.path);
}

const inventory = [];
for (const file of imageFiles) {
  const asset = path.relative(root, file).replaceAll(path.sep, "/");
  const runtimeRefs = references(file, runtime);
  const buildRefs = references(file, build);
  const testRefs = references(file, tests);
  const docRefs = references(file, documentation);
  let classification = "REFERENCED";
  if (!runtimeRefs.length && !buildRefs.length && !testRefs.length) {
    classification = docRefs.length ? "DOCUMENTATION_ONLY_REVIEW" : "ORPHAN_CANDIDATE";
  } else if (!runtimeRefs.length && buildRefs.length) {
    classification = "BUILD_ONLY_REVIEW";
  } else if (!runtimeRefs.length && testRefs.length) {
    classification = "TEST_ONLY_REVIEW";
  }
  inventory.push({
    asset,
    bytes: (await readFile(file)).byteLength,
    classification,
    runtimeRefs,
    buildRefs,
    testRefs,
    documentationRefs: docRefs,
  });
}

if (imageFiles.length === 0) {
  throw new Error("Static asset audit found no public image files; refusing to report an empty inventory.");
}

const optimizerPath = path.join(root, "scripts", "optimize-static-images.mjs");
let generatedOutputs = [];
try {
  const optimizer = await readFile(optimizerPath, "utf8");
  const names = [...optimizer.matchAll(/output:\s*"public\/images\/([^"]+)"/g)].map((match) => match[1]);
  generatedOutputs = names.map((name) => ({
    output: `public/images/${name}`,
    consumedByRuntime: runtime.some((source) =>
      source.content.toLowerCase().includes(name.toLowerCase())
    ),
  }));
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

const retiredAssetBasenames = [
  "AFRICA map (1).jpg",
  "AFRICA map (2).jpg",
  "CyRjOE1H6VIkX4mtiuoWOh4PQBRAZBExhEGYt7c5uxc26hSsSnuMDIHGTpmE6kCBgK7QZftdf2nhlnK4kvhEiUaWY2tufs--MECrRWVgMR_6jeRI0ML9Mh3wTiUUEmE9Ar043kC-vkhT915xe39ztJgAYf5dgT4h2klx8LnRrsY.jpg",
  "ROYALTY MUSIC COMPANY.jpg",
  "TIZIBANE BACKGROUND1.jpg",
  "Tizibane identity image.jpg",
  "UX3qJLoPoecV_Bcf8c1mP2s0XKeBhRGqPx6Aq1ZHHHbcDf-Jx1pOYFaqa88CmjN6fls5VBIANPS5psGwGCT5FhJHWWNo0uDP-nxnUe1XGvmwYbTxEo17UZIAgj6PEmZaHBCgc0vEMmUQE_rFgy-W5pfzK7Uv6iKt33aaPv_LzhbS3KohZKaj4LzF-Rn35Lee.jpg",
  "Zambian Map.jpg",
  "black history background image.jpg",
  "call-to-action-using-social-networks.jpg",
  "iLKBOv3oRiCcm0MzhA3MpvgFrKdo0ZEHwlYgnTeitT91e0Lky2O82RYBFigBR8TNCAHq8xGqqsXuWGYoJy4Etr4Vr-ZEFxhlm7OGI_FxtghzUkjNeZKFqmSrnEwj1P2SLdAUvEk37FQLDSUcDPJo4Pkb5WJJu6JofqEuilE9vbYyhafX17Iyt3u9YiH_yYUS.jpg",
  "main TIZIBANE BACKGROUND.jpg",
  "royalty-emblem-icon.svg",
  "sharing-sharing-on-social-media-modern-communications269936.jpg",
  "social-media-networks-projecting174833.jpg",
  "stockvault-everybody-likes-to-like-on-the-social-networks-like-concept178104.jpg",
];
const supabaseSources = runtime.filter((source) => source.path.startsWith("supabase/"));
const retiredAssetReferences = retiredAssetBasenames.flatMap((name) =>
  supabaseSources
    .filter((source) => source.content.toLowerCase().includes(name.toLowerCase()))
    .map((source) => ({ asset: name, source: source.path }))
);

const summary = {
  imageCount: inventory.length,
  totalImageBytes: inventory.reduce((sum, item) => sum + item.bytes, 0),
  classifications: Object.fromEntries(
    [...new Set(inventory.map((item) => item.classification))]
      .map((classification) => [
        classification,
        inventory.filter((item) => item.classification === classification).length,
      ]),
  ),
  generatedOutputsNotReferencedAtRuntime: generatedOutputs.filter((item) => !item.consumedByRuntime),
  candidates: inventory.filter((item) => item.classification !== "REFERENCED"),
  retiredAssetReferences,
};
console.log("[static-asset-audit] Conservative inventory; candidates are not automatically safe to delete.");
console.log(JSON.stringify(summary, null, 2));
if (summary.candidates.length > 0 || summary.generatedOutputsNotReferencedAtRuntime.length > 0 || retiredAssetReferences.length > 0) {
  console.error("[static-asset-audit] Unreferenced public assets, unused generated image outputs, or Supabase migration references to retired images remain.");
  process.exitCode = 1;
}
