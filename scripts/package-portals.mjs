import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const portals = ["itch", "crazygames", "standalone"];
const maxFiles = 1000;
const maxUncompressedBytes = 20 * 1024 * 1024;
const sdkHost = "sdk.crazygames.com";
const zipDir = resolve("portal-zips");

mkdirSync(zipDir, { recursive: true });

for (const portal of portals) {
  const built = spawnSync("npm", ["run", `build:${portal}`], { stdio: "inherit" });
  if (built.status !== 0) {
    process.exit(built.status === null ? 1 : built.status);
  }

  const outDir = resolve("portal-build", portal);
  const files = walk(outDir);
  const names = files.map((file) => relative(outDir, file).split(sep).join("/"));
  if (!names.includes("index.html")) {
    fail(`${portal} build is missing index.html at the output root`);
  }
  if (names.length > maxFiles) {
    fail(`${portal} build has ${names.length} files, above the ${maxFiles} file limit`);
  }

  let uncompressed = 0;
  let sdkFiles = 0;
  for (const file of files) {
    const bytes = readFileSync(file);
    uncompressed += bytes.length;
    if (bytes.includes(Buffer.from(sdkHost))) sdkFiles += 1;
  }
  if (uncompressed >= maxUncompressedBytes) {
    fail(
      `${portal} uncompressed size is ${uncompressed} bytes, at or above the ${maxUncompressedBytes} byte limit`,
    );
  }
  if (portal === "crazygames" && sdkFiles === 0) {
    fail("crazygames build does not contain sdk.crazygames.com");
  }
  if (portal !== "crazygames" && sdkFiles !== 0) {
    fail(`${portal} build contains sdk.crazygames.com in ${sdkFiles} file(s)`);
  }

  const zipPath = join(zipDir, `${portal}.zip`);
  rmSync(zipPath, { force: true });
  const zipped = spawnSync("zip", ["-X", "-r", zipPath, "."], { cwd: outDir, stdio: "inherit" });
  if (zipped.status !== 0) {
    process.exit(zipped.status === null ? 1 : zipped.status);
  }

  const listed = listZip(zipPath);
  const listedFiles = listed.filter((name) => !name.endsWith("/"));
  if (!listedFiles.includes("index.html")) {
    fail(`${portal}.zip is missing index.html at the zip root`);
  }
  if (listedFiles.some((name) => name.startsWith("/") || name.startsWith("../") || name.includes("/../"))) {
    fail(`${portal}.zip has a path outside the zip root`);
  }
  for (const name of names) {
    if (!listedFiles.includes(name)) {
      fail(`${portal}.zip is missing ${name}`);
    }
  }
  if (listedFiles.length !== names.length) {
    fail(`${portal}.zip has ${listedFiles.length} files, but the build has ${names.length}`);
  }
  if (listed.length > maxFiles) {
    fail(`${portal}.zip has ${listed.length} entries, above the ${maxFiles} file limit`);
  }
  const icons = ["favicon.svg", "favicon-32.png", "apple-touch-icon.png"];
  for (const name of icons) {
    if (!listedFiles.includes(name)) {
      fail(`${portal}.zip is missing ${name}`);
    }
  }
  const indexHtml = readFileSync(join(outDir, "index.html"), "utf8");
  for (const name of icons) {
    if (!indexHtml.includes(name)) {
      fail(`${portal} build index.html does not reference ${name}`);
    }
    if (indexHtml.includes(`"/${name}"`) || indexHtml.includes(`'/${name}'`)) {
      fail(`${portal} build index.html references /${name}`);
    }
  }

  const zipBytes = statSync(zipPath).size;
  console.log(`${portal}.zip ${zipBytes} bytes, ${listed.length} files, uncompressed ${uncompressed} bytes`);
}

function walk(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...walk(path));
    } else if (entry.isFile()) {
      found.push(path);
    }
  }
  return found;
}

function listZip(zipPath) {
  const listed = spawnSync("unzip", ["-Z1", zipPath], { encoding: "utf8" });
  if (listed.status !== 0) {
    process.stderr.write(listed.stderr);
    process.exit(listed.status === null ? 1 : listed.status);
  }
  return listed.stdout.split("\n").filter((line) => line.length > 0);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
