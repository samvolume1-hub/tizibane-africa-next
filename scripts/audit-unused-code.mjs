import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const extensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css", ".json"]);
const sourceRoots = ["src", "scripts", "tests", "supabase/functions"];
const codeExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

async function walk(directory) {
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
      if (["node_modules", ".next", ".git", "coverage"].includes(entry.name)) continue;
      files.push(...await walk(absolute));
    } else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(absolute);
    }
  }
  return files;
}

const absoluteFiles = (await Promise.all(sourceRoots.map((folder) => walk(path.join(root, folder))))).flat();
for (const file of ["middleware.ts", "next.config.ts"]) {
  const absolute = path.join(root, file);
  try {
    await readFile(absolute, "utf8");
    absoluteFiles.push(absolute);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}
const fileSet = new Set(absoluteFiles);
const sources = await Promise.all(absoluteFiles.map(async (file) => ({
  absolute: file,
  path: path.relative(root, file).replaceAll(path.sep, "/"),
  content: await readFile(file, "utf8"),
})));

function resolveImport(fromFile, specifier) {
  let base;
  if (specifier.startsWith("@/")) {
    base = path.join(root, "src", specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }
  const candidates = [
    base,
    ...[".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css", ".json"].map((ext) => base + ext),
    ...["index.ts", "index.tsx", "index.js", "index.jsx", "index.css"].map((name) => path.join(base, name)),
  ];
  const found = candidates.find((candidate) => fileSet.has(candidate));
  return found ? path.relative(root, found).replaceAll(path.sep, "/") : null;
}

const importedTargets = new Set();
for (const source of sources) {
  const specifiers = new Set();
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
    /@import\s+(?:url\(\s*)?["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.content.matchAll(pattern)) specifiers.add(match[1]);
  }
  for (const specifier of specifiers) {
    const resolved = resolveImport(source.absolute, specifier);
    if (resolved && resolved !== source.path) importedTargets.add(resolved);
  }
}

const stylesheets = sources.filter((source) => source.path.startsWith("src/") && source.path.endsWith(".css"));
const components = sources.filter((source) =>
  source.path.startsWith("src/components/") && source.path.endsWith(".tsx")
);
const libraries = sources.filter((source) =>
  source.path.startsWith("src/lib/") && source.path.endsWith(".ts")
);
const unreferencedStylesheets = stylesheets.filter((source) => !importedTargets.has(source.path)).map((source) => source.path);
const unreferencedComponents = components.filter((source) => !importedTargets.has(source.path)).map((source) => source.path);
const unreferencedLibraries = libraries.filter((source) => !importedTargets.has(source.path)).map((source) => source.path);

const cssMetrics = stylesheets.map((source) => {
  const content = source.content;
  const selectors = [...content.matchAll(/(?:^|})\s*([^{}]+)\s*\{/g)]
    .map((match) => match[1].trim().replace(/\s+/g, " "));
  const counts = new Map();
  for (const selector of selectors) counts.set(selector, (counts.get(selector) ?? 0) + 1);
  return {
    file: source.path,
    bytes: Buffer.byteLength(content),
    lines: content.split("\n").length,
    importantDeclarations: (content.match(/!important/gi) ?? []).length,
    mediaQueries: (content.match(/@media\b/gi) ?? []).length,
    pseudoElementOccurrences: (content.match(/::?(?:before|after)\b/gi) ?? []).length,
    repeatedSelectorGroups: [...counts.values()].filter((count) => count > 1).length,
    repeatedSelectorOccurrences: [...counts.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0),
  };
});

console.log("[unused-code-audit] Import-graph candidates require manual review; no code is deleted by this report.");
const cssUrlReferences = stylesheets.flatMap((source) =>
  source.content.split("url(").slice(1).map((segment) => ({
    file: source.path,
    url: segment.split(")")[0].trim().replace(/^['"]|['"]$/g, ""),
  }))
);
console.log(JSON.stringify({
  scannedSourceFiles: sources.length,
  importedModuleTargets: importedTargets.size,
  unreferencedStylesheets,
  unreferencedComponentCandidates: unreferencedComponents,
  unreferencedLibraryCandidates: unreferencedLibraries,
  cssUrlReferences,
  cssSummary: {
    stylesheetCount: cssMetrics.length,
    totalBytes: cssMetrics.reduce((sum, item) => sum + item.bytes, 0),
    totalImportantDeclarations: cssMetrics.reduce((sum, item) => sum + item.importantDeclarations, 0),
    totalMediaQueries: cssMetrics.reduce((sum, item) => sum + item.mediaQueries, 0),
    totalPseudoElementOccurrences: cssMetrics.reduce((sum, item) => sum + item.pseudoElementOccurrences, 0),
    largestStylesheets: cssMetrics.slice().sort((a, b) => b.bytes - a.bytes).slice(0, 10),
    mostRepeatedSelectors: cssMetrics.slice().sort((a, b) => b.repeatedSelectorOccurrences - a.repeatedSelectorOccurrences).slice(0, 10),
  },
}, null, 2));

if (unreferencedStylesheets.length || unreferencedComponents.length || unreferencedLibraries.length) {
  console.error("[unused-code-audit] Unreferenced source modules remain; review and remove or explicitly account for them.");
  process.exitCode = 1;
}
