import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const exec = promisify(execFile);
const script = join(dirname(fileURLToPath(import.meta.url)), "../../scripts/check-dev-capture.mjs");

test("the production check rejects a bundle that contains the capture marker", async () => {
  const dir = await mkdtemp(join(tmpdir(), "brh-guard-"));
  try {
    await writeFile(join(dir, "app.js"), "globalThis.marker = 'brh-store-capture';");
    await expect(exec("node", [script, dir])).rejects.toThrow(/brh-store-capture/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the production check accepts a bundle without the capture marker", async () => {
  const dir = await mkdtemp(join(tmpdir(), "brh-guard-"));
  try {
    await writeFile(join(dir, "app.js"), "console.log('homestead');");
    const result = await exec("node", [script, dir]);
    expect(result.stdout).toContain("No capture markers");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
