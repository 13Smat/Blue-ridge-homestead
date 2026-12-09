import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const htmlPath = resolve(process.argv[2] ?? "dist/index.html");
const html = readFileSync(htmlPath, "utf8");
const refs = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(
  (match) => match[1],
);

if (refs.length === 0) {
  console.error(`${htmlPath} has no src or href references`);
  process.exit(1);
}

const nonRelative = refs.filter((ref) => {
  if (ref.startsWith("#") || ref.startsWith("data:") || ref.startsWith("blob:")) {
    return false;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) {
    return true;
  }
  return ref.startsWith("/") || ref.startsWith("\\");
});

if (nonRelative.length > 0) {
  console.error("Built index.html references non-relative assets:");
  for (const ref of nonRelative) {
    console.error(`  ${ref}`);
  }
  process.exit(1);
}

console.log(`Relative assets in ${htmlPath}:`);
for (const ref of refs) {
  console.log(`  ${ref}`);
}
