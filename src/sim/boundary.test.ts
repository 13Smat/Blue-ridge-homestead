import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { simLayer } from "./index.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const oxlint = join(root, "node_modules", ".bin", process.platform === "win32" ? "oxlint.cmd" : "oxlint");
const config = join(root, ".oxlintrc.json");

function lintOutput(error: unknown): { status: number; output: string } {
  if (typeof error !== "object" || error === null) {
    return { status: 1, output: "" };
  }
  const status = "status" in error && typeof error.status === "number" ? error.status : 1;
  const stdout = "stdout" in error && typeof error.stdout === "string" ? error.stdout : "";
  const stderr = "stderr" in error && typeof error.stderr === "string" ? error.stderr : "";
  return { status, output: `${stdout}${stderr}` };
}

function lintSimFile(name: string, source: string): { status: number; output: string } {
  const dir = mkdtempSync(join(tmpdir(), "sim-boundary-"));
  const file = join(dir, "src", "sim", name);
  mkdirSync(join(dir, "src", "sim"), { recursive: true });
  writeFileSync(file, source);
  try {
    const output = execFileSync(oxlint, ["-c", config, file], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
    return { status: 0, output };
  } catch (error) {
    return lintOutput(error);
  }
}

test("the sim module loads as the pure sim layer", () => {
  expect(simLayer).toBe("sim");
});

test("src/sim accepts a module that stays inside sim", () => {
  const result = lintSimFile(
    "buyer.ts",
    'import { rate } from "./rates.ts";\nexport const cost = rate;\n',
  );
  expect(result.status).toBe(0);
});

test("src/sim rejects a React value import", () => {
  const result = lintSimFile("react.ts", 'import React from "react";\nexport const mark = React;\n');
  expect(result.status).not.toBe(0);
  expect(result.output).toContain("no-restricted-imports");
});

test("src/sim rejects a React type import", () => {
  const result = lintSimFile(
    "react-type.ts",
    'import type { ReactNode } from "react";\nexport type Node = ReactNode;\n',
  );
  expect(result.status).not.toBe(0);
  expect(result.output).toContain("no-restricted-imports");
});

test("src/sim rejects a react-dom import", () => {
  const result = lintSimFile(
    "dom.ts",
    'import { createRoot } from "react-dom/client";\nexport const mount = createRoot;\n',
  );
  expect(result.status).not.toBe(0);
  expect(result.output).toContain("no-restricted-imports");
});

test.each(["ui", "scene", "platform"])("src/sim rejects a %s import", (layer) => {
  const result = lintSimFile(
    `${layer}.ts`,
    `import { marker } from "../${layer}/index.ts";\nexport const value = marker;\n`,
  );
  expect(result.status).not.toBe(0);
  expect(result.output).toContain("no-restricted-imports");
});
