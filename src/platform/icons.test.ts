import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));

const iconHrefs = [
  'href="./favicon.svg"',
  'href="./favicon-32.png"',
  'href="./apple-touch-icon.png"',
] as const;

test("index.html head links the homestead icons with relative hrefs", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const head = section(html, "<head>", "</head>");
  const body = section(html, "<body>", "</body>");
  for (const href of iconHrefs) {
    expect(head).toContain(href);
  }
  expect(body).not.toContain("<link");
});

test("public icon files exist, stay under 15360 bytes, and declare png pixel sizes", () => {
  const svg = readFileSync(join(root, "public", "favicon.svg"));
  const png32 = readFileSync(join(root, "public", "favicon-32.png"));
  const apple = readFileSync(join(root, "public", "apple-touch-icon.png"));
  expect(svg.length + png32.length + apple.length).toBeLessThan(15360);
  expect(pngSize(png32)).toEqual({ width: 32, height: 32 });
  expect(pngSize(apple)).toEqual({ width: 180, height: 180 });
});

function section(html: string, open: string, close: string): string {
  const start = html.indexOf(open);
  const end = html.indexOf(close);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function pngSize(png: Buffer): { width: number; height: number } {
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(png.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
