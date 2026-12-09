import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const forbidden = ["brh-store-capture", "brhCapture", "storeCapture"];

async function javascriptFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await javascriptFiles(path)));
    } else if (entry.name.endsWith(".js")) {
      files.push(path);
    }
  }
  return files;
}

const dir = process.argv[2] ?? "dist";
const files = await javascriptFiles(dir);
if (files.length === 0) {
  console.error(`${dir} has no JavaScript files`);
  process.exit(1);
}

const hits = [];
for (const file of files) {
  const text = await readFile(file, "utf8");
  for (const token of forbidden) {
    if (text.includes(token)) hits.push(`${file} contains ${token}`);
  }
}

if (hits.length > 0) {
  console.error("Production build contains the dev capture module:");
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

console.log(`No capture markers in ${files.length} JavaScript file(s) under ${dir}`);
