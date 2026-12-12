import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const linuxChrome = "/usr/local/bin/google-chrome";
const windowsChrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const chromeBin = process.env.CHROME_BIN ?? (existsSync(linuxChrome) ? linuxChrome : windowsChrome);
const readmePath = join(repo, "docs/store/README.md");
const port = 4179;
const debugPort = 9444;
const maxBytes = 8_000_000;
const ssimFloor = 0.98;

const covers = [
  {
    src: "docs/store/itch-cover-630x500.png",
    out: "docs/store/itch-cover-630x500-titled.png",
    width: 630,
    height: 500,
    top: 210,
    maxBottom: 430,
  },
  {
    src: "docs/store/crazygames-cover-1920x1080.png",
    out: "docs/store/crazygames-cover-1920x1080-titled.png",
    width: 1920,
    height: 1080,
    top: 430,
    maxBottom: 780,
  },
  {
    src: "docs/store/crazygames-cover-800x1200.png",
    out: "docs/store/crazygames-cover-800x1200-titled.png",
    width: 800,
    height: 1200,
    top: 40,
    maxBottom: 360,
  },
  {
    src: "docs/store/crazygames-cover-800x800.png",
    out: "docs/store/crazygames-cover-800x800-titled.png",
    width: 800,
    height: 800,
    top: 12,
    maxBottom: 170,
  },
];

const videos = [
  {
    file: "docs/store/crazygames-preview-1920x1080.mp4",
    width: 1920,
    height: 1080,
    opener: "docs/store/crazygames-cover-1920x1080-titled.png",
  },
  {
    file: "docs/store/crazygames-preview-1080x1620.mp4",
    width: 1080,
    height: 1620,
    opener: "docs/store/crazygames-cover-800x1200-titled.png",
    scaleOpener: true,
  },
];

const stills = [
  {
    file: "docs/store/screenshot-desktop-stand-rush-1280x720.png",
    width: 1280,
    height: 720,
  },
  {
    file: "docs/store/screenshot-portrait-stand-rush-390x844.png",
    width: 390,
    height: 844,
  },
];

function log(message) {
  console.log(message);
}

function run(command, args, options = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, { cwd: repo, ...options });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolveRun({ stdout, stderr });
      else reject(new Error(`${command} ${args.join(" ")} exited ${code}\n${stderr}`));
    });
  });
}

function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") {
    throw new Error("screenshot is not a PNG");
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function assertPng(buffer, width, height, label) {
  const size = pngSize(buffer);
  if (size.width !== width || size.height !== height) {
    throw new Error(`${label} is ${size.width}x${size.height}, expected ${width}x${height}`);
  }
}

async function launchChrome(userDataDir) {
  const child = spawn(
    chromeBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--allow-file-access-from-files",
      "--force-device-scale-factor=1",
      `--remote-debugging-port=${debugPort}`,
      "--remote-allow-origins=*",
      `--user-data-dir=${userDataDir}`,
      "--window-size=1920,1080",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const version = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    if (!response.ok) throw new Error(`chrome debug ${response.status}`);
    return response.json();
  }, 15_000);
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolveOpen, reject) => {
    ws.addEventListener("open", resolveOpen, { once: true });
    ws.addEventListener("error", () => reject(new Error("chrome websocket failed")), { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    void messageText(event.data).then((text) => {
      const message = JSON.parse(text);
      if (message.id === undefined || !pending.has(message.id)) return;
      pending.get(message.id)(message);
      pending.delete(message.id);
    });
  });
  function send(method, params = {}, sessionId) {
    const id = ++nextId;
    return new Promise((resolveSend, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`timeout ${method}`));
      }, 45_000);
      pending.set(id, (message) => {
        clearTimeout(timer);
        if (message.error) reject(new Error(`${method}: ${message.error.message}`));
        else resolveSend(message.result ?? {});
      });
      const payload = { id, method, params };
      if (sessionId !== undefined) payload.sessionId = sessionId;
      ws.send(JSON.stringify(payload));
    });
  }
  return {
    child,
    send,
    close() {
      ws.close();
      child.kill("SIGTERM");
    },
    async exit() {
      ws.close();
      child.kill("SIGTERM");
      await new Promise((resolveExit) => {
        if (child.exitCode !== null || child.signalCode !== null) resolveExit();
        else child.once("exit", resolveExit);
        setTimeout(resolveExit, 2_000);
      });
    },
  };
}

async function waitFor(task, timeoutMs) {
  const started = Date.now();
  let lastError = new Error("timeout");
  while (Date.now() - started < timeoutMs) {
    try {
      return await task();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      await delay(100);
    }
  }
  throw lastError;
}

function messageText(data) {
  if (typeof data === "string") return Promise.resolve(data);
  if (data instanceof ArrayBuffer) return Promise.resolve(Buffer.from(data).toString("utf8"));
  if (typeof data?.text === "function") return data.text();
  return Promise.resolve(String(data));
}

function delay(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

async function openPage(chrome, width, height, url) {
  const created = await chrome.send("Target.createTarget", { url: "about:blank" });
  const attached = await chrome.send("Target.attachToTarget", {
    targetId: created.targetId,
    flatten: true,
  });
  const sessionId = attached.sessionId;
  await chrome.send("Page.enable", {}, sessionId);
  await chrome.send("Runtime.enable", {}, sessionId);
  await chrome.send(
    "Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  await chrome.send("Page.navigate", { url }, sessionId);
  await waitFor(async () => {
    const state = await evaluate(chrome, sessionId, "document.readyState");
    if (state !== "complete") throw new Error(`readyState ${state}`);
    return state;
  }, 15_000);
  return {
    sessionId,
    async close() {
      await chrome.send("Target.closeTarget", { targetId: created.targetId }).catch(() => {});
    },
  };
}

async function evaluate(chrome, sessionId, expression) {
  const result = await chrome.send(
    "Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  );
  if (result.exceptionDetails) {
    const details = result.exceptionDetails;
    throw new Error(details.exception?.description ?? details.text ?? "page evaluate failed");
  }
  return result.result?.value;
}

async function screenshot(chrome, sessionId, width, height) {
  const shot = await chrome.send(
    "Page.captureScreenshot",
    {
      format: "png",
      captureBeyondViewport: false,
      clip: { x: 0, y: 0, width, height, scale: 1 },
    },
    sessionId,
  );
  const buffer = Buffer.from(shot.data, "base64");
  assertPng(buffer, width, height, "screenshot");
  return buffer;
}

function stampHtml(cover, pngPath) {
  const font = Math.max(48, Math.round(cover.height * 0.09));
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; position: relative; width: ${cover.width}px; height: ${cover.height}px; overflow: hidden; background: #5c3a22; }
  img { position: absolute; inset: 0; width: ${cover.width}px; height: ${cover.height}px; }
  .stamp {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    box-sizing: border-box;
    padding: 8px 18px 10px;
    font-family: Palatino, "Palatino Linotype", Georgia, "Liberation Serif", serif;
    font-size: ${font}px;
    line-height: 1.1;
    text-align: center;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    white-space: nowrap;
    color: #2a1c12;
    background: #f4ead4;
    border: 3px double #6b3a2a;
  }
</style>
</head>
<body>
  <img src="file://${pngPath}" alt="">
  <div class="stamp"><span>Blue Ridge</span><span>Homestead</span></div>
</body>
</html>`;
}

function placeStampExpression(cover) {
  return `(() => {
    const stamp = document.querySelector(".stamp");
    const width = ${cover.width};
    const top = ${cover.top};
    const maxBottom = ${cover.maxBottom};
    let size = Math.max(48, Math.round(${cover.height} * 0.09));
    const measure = () => {
      stamp.style.fontSize = size + "px";
      stamp.style.left = "50%";
      stamp.style.top = top + "px";
      stamp.style.transform = "translateX(-50%)";
      return stamp.getBoundingClientRect();
    };
    let box = measure();
    while ((box.width > width - 16 || box.bottom > maxBottom) && size > 36) {
      size -= 2;
      box = measure();
    }
    if (box.width > width - 16 || box.bottom > maxBottom || box.top < 0) {
      throw new Error("stamp does not fit " + width + " at " + size + "px " + JSON.stringify({ top: box.top, bottom: box.bottom, width: box.width }));
    }
    return { size, top: box.top, bottom: box.bottom };
  })()`;
}

async function paintCovers(chrome, work) {
  for (const cover of covers) {
    const src = join(repo, cover.src);
    const htmlPath = join(work, `title-${cover.width}x${cover.height}.html`);
    await writeFile(htmlPath, stampHtml(cover, src));
    const page = await openPage(chrome, cover.width, cover.height, `file://${htmlPath}`);
    try {
      await waitFor(async () => {
        const loaded = await evaluate(chrome, page.sessionId, "document.images[0] && document.images[0].complete && document.images[0].naturalWidth > 0");
        if (loaded !== true) throw new Error("cover image not loaded");
        return loaded;
      }, 10_000);
      await evaluate(chrome, page.sessionId, "document.fonts.ready");
      const fitted = await evaluate(chrome, page.sessionId, placeStampExpression(cover));
      log(`title ${cover.out} font ${fitted.size}px at ${Math.round(fitted.top)}..${Math.round(fitted.bottom)}`);
      const buffer = await screenshot(chrome, page.sessionId, cover.width, cover.height);
      await writeFile(join(repo, cover.out), buffer);
    } finally {
      await page.close();
    }
  }
}

async function startVite() {
  const configPath = join(repo, "vite.capture.config.mjs");
  await writeFile(
    configPath,
    `import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { watch: { ignored: ["**"] } },
});
`,
  );
  const child = spawn(
    process.execPath,
    [join(repo, "node_modules/vite/bin/vite.js"), "--config", configPath, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: repo, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, BROWSER: "none" } },
  );
  let logText = "";
  child.stdout.on("data", (chunk) => {
    logText += chunk;
  });
  child.stderr.on("data", (chunk) => {
    logText += chunk;
  });
  return {
    child,
    logText: () => logText,
    async ready() {
      const started = Date.now();
      while (Date.now() - started < 30_000) {
        if (child.exitCode !== null) {
          throw new Error(`vite exited ${child.exitCode}\n${logText}`);
        }
        try {
          const response = await fetch(`http://127.0.0.1:${port}/`);
          if (response.ok) return;
        } catch {
          // The server is still booting.
        }
        await delay(100);
      }
      throw new Error(`vite did not start\n${logText}`);
    },
    stop() {
      child.kill("SIGTERM");
    },
  };
}

async function waitForCapture(chrome, sessionId) {
  await waitFor(async () => {
    const ready = await evaluate(chrome, sessionId, "typeof window.__brhCaptureFrame === 'function'");
    if (ready !== true) throw new Error("capture frame is not installed");
    return ready;
  }, 15_000);
  const cursor = await evaluate(chrome, sessionId, "getComputedStyle(document.body).cursor");
  if (cursor !== "none") throw new Error(`cursor is ${cursor}`);
  return evaluate(chrome, sessionId, "window.__brhCaptureSpec");
}

async function recordVideo(chrome, work, video) {
  const openerPath = video.scaleOpener
    ? join(work, `opener-${video.width}x${video.height}.png`)
    : join(repo, video.opener);
  if (video.scaleOpener) {
    await run("ffmpeg", [
      "-y",
      "-i",
      join(repo, video.opener),
      "-vf",
      `scale=${video.width}:${video.height}:flags=lanczos`,
      openerPath,
    ]);
  }
  const opener = await readFile(openerPath);
  assertPng(opener, video.width, video.height, video.opener);
  const page = await openPage(chrome, video.width, video.height, `http://127.0.0.1:${port}/?capture=1`);
  const framesDir = join(work, `frames-${video.width}x${video.height}`);
  await rm(framesDir, { recursive: true, force: true });
  await mkdir(framesDir);
  try {
    const spec = await waitForCapture(chrome, page.sessionId);
    const coverFrames = Math.round((spec.coverHoldMs / 1000) * spec.fps);
    const gameFrames = Math.round((spec.gameMs / 1000) * spec.fps);
    for (let i = 0; i < coverFrames; i += 1) {
      await writeFile(join(framesDir, `f-${String(i).padStart(4, "0")}.png`), opener);
    }
    for (let i = 0; i < gameFrames; i += 1) {
      const elapsed = (i * 1000) / spec.fps;
      await evaluate(chrome, page.sessionId, `window.__brhCaptureFrame(${elapsed})`);
      if (i === 0) await expectCount(chrome, page.sessionId, "[data-piece=bed]", 2);
      if (i === 0) await expectCount(chrome, page.sessionId, "[data-piece=hen]", 2);
      if (elapsed >= 3_500 && elapsed < 3_500 + 1000 / spec.fps) {
        await expectCount(chrome, page.sessionId, "[data-piece=car-parked]", 1);
      }
      if (elapsed >= 7_500 && elapsed < 7_500 + 1000 / spec.fps) {
        await expectCount(chrome, page.sessionId, "[aria-label=Upgrades]", 1);
      }
      if (elapsed >= spec.standRushStillMs && elapsed < spec.standRushStillMs + 1000 / spec.fps) {
        await expectCount(chrome, page.sessionId, "[data-stand-rush=field]", 1);
      }
      const buffer = await screenshot(chrome, page.sessionId, video.width, video.height);
      await writeFile(join(framesDir, `f-${String(coverFrames + i).padStart(4, "0")}.png`), buffer);
      if (i % 24 === 0) log(`${video.file} frame ${i + 1}/${gameFrames}`);
    }
    const outPath = join(repo, video.file);
    const measured = await encodeUntilFit(framesDir, outPath, openerPath, spec.fps, video);
    await mkdir("/tmp/brh-samples", { recursive: true });
    const samples = [
      ["cover", 0],
      ["garden", coverFrames + 12],
      ["stand", coverFrames + 60],
      ["upgrade", coverFrames + 96],
      ["rush", coverFrames + 144],
    ];
    for (const [name, index] of samples) {
      const frame = join(framesDir, `f-${String(index).padStart(4, "0")}.png`);
      await copyFile(frame, `/tmp/brh-samples/${video.width}x${video.height}-${name}.png`);
    }
    log(`${video.file} ${measured.width}x${measured.height} ${measured.duration}s ${measured.size} bytes ssim ${measured.ssim}`);
    return measured;
  } finally {
    await page.close();
  }
}

async function expectCount(chrome, sessionId, selector, min) {
  const count = await evaluate(
    chrome,
    sessionId,
    `document.querySelectorAll(${JSON.stringify(selector)}).length`,
  );
  if (typeof count !== "number" || count < min) {
    const detail = await evaluate(
      chrome,
      sessionId,
      `({
        expanded: document.querySelector("[data-hud=upgrades]")?.getAttribute("aria-expanded"),
        dialogs: document.querySelectorAll("[role=dialog]").length,
        field: document.querySelectorAll("[data-stand-rush=field]").length
      })`,
    );
    throw new Error(`${selector} count ${count}, expected at least ${min} ${JSON.stringify(detail)}`);
  }
}

async function encodeUntilFit(framesDir, outPath, openerPath, fps, video) {
  let crf = 20;
  let measured;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await run("ffmpeg", [
      "-y",
      "-framerate",
      String(fps),
      "-i",
      join(framesDir, "f-%04d.png"),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-an",
      "-movflags",
      "+faststart",
      "-crf",
      String(crf),
      outPath,
    ]);
    measured = await probe(outPath, openerPath, video);
    log(`${video.file} crf ${crf} size ${measured.size} ssim ${measured.ssim} duration ${measured.duration}`);
    if (measured.size < maxBytes && measured.ssim >= ssimFloor && measured.ok) return measured;
    if (measured.size >= maxBytes) crf += 4;
    else crf -= 4;
  }
  throw new Error(`${video.file} missed the size or SSIM bar at crf ${crf}: ${JSON.stringify(measured)}`);
}

async function probe(outPath, openerPath, video) {
  const frame0 = `${outPath}.frame0.png`;
  await run("ffmpeg", ["-y", "-i", outPath, "-frames:v", "1", frame0]);
  const compared = await run("ffmpeg", ["-i", frame0, "-i", openerPath, "-lavfi", "ssim", "-f", "null", "-"]);
  const match = compared.stderr.match(/All:([0-9.]+)/);
  const ssim = match ? Number(match[1]) : 0;
  const probed = await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", outPath]);
  const parsed = JSON.parse(probed.stdout);
  const streams = parsed.streams ?? [];
  const videoStream = streams.find((stream) => stream.codec_type === "video");
  const audio = streams.some((stream) => stream.codec_type === "audio");
  const file = await stat(outPath);
  const duration = Number(parsed.format?.duration);
  const measured = {
    file: video.file,
    width: videoStream?.width,
    height: videoStream?.height,
    codec: videoStream?.codec_name,
    duration,
    streams: streams.length,
    audio,
    size: file.size,
    bitRate: Number(parsed.format?.bit_rate),
    ssim,
    ok:
      streams.length === 1 &&
      audio === false &&
      videoStream?.codec_name === "h264" &&
      videoStream?.width === video.width &&
      videoStream?.height === video.height &&
      duration >= 15 &&
      duration <= 20,
  };
  if (!measured.ok) {
    throw new Error(`ffprobe rejected ${video.file}: ${JSON.stringify(measured)}`);
  }
  await rm(frame0, { force: true });
  return measured;
}

async function shootStill(chrome, still, elapsedMs) {
  const page = await openPage(
    chrome,
    still.width,
    still.height,
    `http://127.0.0.1:${port}/?capture=1`,
  );
  try {
    await waitForCapture(chrome, page.sessionId);
    await evaluate(chrome, page.sessionId, `window.__brhCaptureFrame(${elapsedMs})`);
    await expectCount(chrome, page.sessionId, "[data-stand-rush=field]", 1);
    const buffer = await screenshot(chrome, page.sessionId, still.width, still.height);
    await writeFile(join(repo, still.file), buffer);
    log(`wrote ${still.file}`);
  } finally {
    await page.close();
  }
}

function specsTable(rows) {
  const header = [
    "| File | Pixels | Codec | Duration | Streams | Audio | Size | Bit rate | Frame 0 SSIM |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  const lines = rows.map((row) => {
    const mb = (row.size / 1_000_000).toFixed(2);
    const kbps = Math.round(row.bitRate / 1000);
    return `| \`${row.file.replace("docs/store/", "")}\` | ${row.width}×${row.height} | ${row.codec} | ${row.duration.toFixed(3)} s | ${row.streams} | none | ${row.size} bytes (${mb} MB) | ${kbps} kb/s | ${row.ssim.toFixed(4)} |`;
  });
  return [...header, ...lines].join("\n");
}

async function writeSpecs(rows) {
  const readme = await readFile(readmePath, "utf8");
  const start = "<!-- preview-specs:start -->";
  const end = "<!-- preview-specs:end -->";
  const startAt = readme.indexOf(start);
  const endAt = readme.indexOf(end);
  if (startAt < 0 || endAt < startAt) throw new Error("README is missing the preview-specs markers");
  const table = specsTable(rows);
  const next = `${readme.slice(0, startAt + start.length)}\n${table}\n${readme.slice(endAt)}`;
  if (next !== readme) await writeFile(readmePath, next);
}

async function main() {
  const work = await mkdtemp(join(tmpdir(), "brh-store-"));
  const chrome = await launchChrome(join(work, "chrome"));
  const vite = await startVite();
  try {
    log("painting titled covers");
    await paintCovers(chrome, work);
    log("waiting for vite");
    await vite.ready();
    const rows = [];
    for (const video of videos) {
      log(`recording ${video.file}`);
      rows.push(await recordVideo(chrome, work, video));
    }
    const specPage = await openPage(chrome, 1280, 720, `http://127.0.0.1:${port}/?capture=1`);
    let stillMs = 11_400;
    try {
      const spec = await waitForCapture(chrome, specPage.sessionId);
      stillMs = spec.standRushStillMs;
    } finally {
      await specPage.close();
    }
    for (const still of stills) {
      log(`shooting ${still.file}`);
      await shootStill(chrome, still, stillMs);
    }
    await writeSpecs(rows);
    log("store capture done");
  } catch (error) {
    console.error(vite.logText());
    console.error(error);
    throw error;
  } finally {
    vite.stop();
    await chrome.exit();
    await rm(join(repo, "vite.capture.config.mjs"), { force: true }).catch(() => {});
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

await main();
