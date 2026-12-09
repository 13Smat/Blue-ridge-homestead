export const ANON_STORAGE_KEY = "brh.anon";
export const OPT_OUT_STORAGE_KEY = "brh.analyticsOptOut";

const HEARTBEAT_MS = 30_000;
const HIDDEN_END_MS = 60_000;
const HOOK = "B";
const DEFAULT_HOST = "https://us.i.posthog.com";

export type EventProps = Record<string, string | number | boolean>;

export type AnalyticsClientConfig = {
  readonly api_host: string;
  readonly persistence: "localStorage";
  readonly person_profiles: "identified_only";
  readonly autocapture: false;
  readonly capture_pageview: false;
  readonly capture_pageleave: false;
  readonly disable_session_recording: true;
  readonly capture_exceptions: false;
  readonly cross_subdomain_cookie: false;
  readonly opt_out_capturing_persistence_type: "localStorage";
  readonly advanced_disable_flags: true;
  readonly advanced_disable_decide: true;
  readonly bootstrap: { readonly distinctID: string };
};

export type AnalyticsClient = {
  init(key: string, config: AnalyticsClientConfig): void;
  capture(event: string, properties: EventProps): void;
  optOut(): void;
  optIn(): void;
};

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type AnalyticsPage = {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};

export type AnalyticsDeps = {
  readonly key: string;
  readonly host?: string;
  readonly portal?: string;
  readonly build?: string;
  readonly storage: KeyValueStore;
  readonly now: () => number;
  readonly randomUUID: () => string;
  readonly client?: AnalyticsClient;
  readonly loadClient?: () => Promise<AnalyticsClient>;
  readonly schedule?: (ms: number, fn: () => void) => () => void;
};

export type Analytics = {
  track(event: string, props?: EventProps): void;
  setOptOut(optedOut: boolean): void;
  optedOut(): boolean;
  start(page: AnalyticsPage, now?: () => number): () => void;
  secondsSinceSessionStart(at: number): number;
};

type AnonRecord = {
  readonly anonId: string;
  readonly firstSeenAt: number;
  readonly sessions: number;
};

type Phase = "closed" | "visible" | "hidden" | "ended";

type PendingCapture = {
  readonly event: string;
  readonly properties: EventProps;
  readonly anonId: string;
};

export function calendarDaysBetween(earlierMs: number, laterMs: number): number {
  return civilDay(laterMs) - civilDay(earlierMs);
}

export function createAnalytics(deps: AnalyticsDeps): Analytics {
  const key = deps.key.trim();
  const host = present(deps.host, DEFAULT_HOST);
  const portal = present(deps.portal, "standalone");
  const build = present(deps.build, "dev");
  const schedule = deps.schedule ?? timeoutSchedule;
  const storage = deps.storage;

  let phase: Phase = "closed";
  let visibleMs = 0;
  let heartbeatLeft = HEARTBEAT_MS;
  let mark = 0;
  let sessionStartedAt: number | undefined;
  let attached = false;
  let boundPage: AnalyticsPage | undefined;
  let wanted: AnalyticsPage | undefined;
  let cancelTimer = () => {};
  let unlisten = () => {};
  let clock = deps.now;
  let active: AnalyticsClient | undefined;
  let initialized = false;
  let loadGeneration = 0;
  let loading: Promise<AnalyticsClient | undefined> | undefined;
  let queue: PendingCapture[] = [];

  function canSend(): boolean {
    return key !== "" && !readOptOut();
  }

  function readOptOut(): boolean {
    try {
      return storage.getItem(OPT_OUT_STORAGE_KEY) === "1";
    } catch {
      return true;
    }
  }

  function setOptOut(optedOut: boolean): void {
    try {
      storage.setItem(OPT_OUT_STORAGE_KEY, optedOut ? "1" : "0");
    } catch {
      return;
    }
    if (optedOut) {
      loadGeneration += 1;
      loading = undefined;
      queue = [];
      active?.optOut();
      clearTimer();
      return;
    }
    active?.optIn();
    if (wanted !== undefined && !attached) connect(wanted);
    else if (attached) resume(clock());
  }

  function track(event: string, props?: EventProps): void {
    if (!canSend()) return;
    const record = ensureAnon(clock());
    if (record === undefined) return;
    deliver(event, props, record.anonId);
  }

  function start(page: AnalyticsPage, now?: () => number): () => void {
    if (key === "") return () => {};
    if (now !== undefined) clock = now;
    wanted = page;
    const stop = () => {
      if (wanted === page) wanted = undefined;
      if (boundPage === page) detach();
    };
    if (readOptOut()) return stop;
    connect(page);
    return stop;
  }

  function connect(page: AnalyticsPage): void {
    if (attached && boundPage === page) {
      resume(clock());
      return;
    }
    detach();
    attached = true;
    boundPage = page;
    const onVisibility = () => {
      if (page.visibilityState === "hidden") hide(clock());
      else show(clock());
    };
    const onPageHide = () => endFromPageHide(clock());
    page.addEventListener("visibilitychange", onVisibility);
    page.addEventListener("pagehide", onPageHide);
    unlisten = () => {
      page.removeEventListener("visibilitychange", onVisibility);
      page.removeEventListener("pagehide", onPageHide);
    };
    resume(clock());
  }

  function detach(): void {
    attached = false;
    boundPage = undefined;
    clearTimer();
    unlisten();
    unlisten = () => {};
  }

  function secondsSinceSessionStart(at: number): number {
    if (sessionStartedAt === undefined) return 0;
    return Math.max(0, Math.floor((at - sessionStartedAt) / 1000));
  }

  function resume(at: number): void {
    if (boundPage === undefined || !canSend()) return;
    if (boundPage.visibilityState === "hidden") {
      if (phase === "visible") hide(at);
      else if (phase === "hidden") arm(HIDDEN_END_MS - Math.max(0, at - mark));
      return;
    }
    if (phase === "visible") {
      accountVisible(at);
      return;
    }
    show(at);
  }

  function show(at: number): void {
    if (!canSend()) return;
    if (phase === "closed" || phase === "ended") {
      if (!beginSession(at)) return;
      visibleMs = 0;
      heartbeatLeft = HEARTBEAT_MS;
      phase = "visible";
      mark = at;
      arm(heartbeatLeft);
      return;
    }
    if (phase === "hidden") {
      phase = "visible";
      mark = at;
      arm(heartbeatLeft);
    }
  }

  function hide(at: number): void {
    if (phase !== "visible") return;
    const elapsed = Math.max(0, at - mark);
    visibleMs += elapsed;
    heartbeatLeft -= elapsed;
    phase = "hidden";
    mark = at;
    arm(HIDDEN_END_MS);
  }

  function endFromPageHide(at: number): void {
    if (phase === "visible") {
      const elapsed = Math.max(0, at - mark);
      visibleMs += elapsed;
      heartbeatLeft -= elapsed;
    }
    if (phase !== "visible" && phase !== "hidden") return;
    phase = "ended";
    clearTimer();
    emitEnd();
  }

  function onTimer(): void {
    if (!canSend()) return;
    const at = clock();
    if (phase === "visible") {
      accountVisible(at);
      return;
    }
    if (phase !== "hidden") return;
    const hiddenFor = at - mark;
    if (hiddenFor < HIDDEN_END_MS) {
      arm(HIDDEN_END_MS - hiddenFor);
      return;
    }
    phase = "ended";
    clearTimer();
    emitEnd();
  }

  function accountVisible(at: number): void {
    const elapsed = Math.max(0, at - mark);
    visibleMs += elapsed;
    heartbeatLeft -= elapsed;
    mark = at;
    if (heartbeatLeft <= 0) {
      emitHeartbeat();
      while (heartbeatLeft <= 0) heartbeatLeft += HEARTBEAT_MS;
    }
    arm(heartbeatLeft);
  }

  function beginSession(at: number): boolean {
    const record = ensureAnon(at);
    if (record === undefined) return false;
    const next = { anonId: record.anonId, firstSeenAt: record.firstSeenAt, sessions: record.sessions + 1 };
    if (!writeAnon(next)) return false;
    sessionStartedAt = at;
    const days = calendarDaysBetween(next.firstSeenAt, at);
    deliver(
      "brh_session_start",
      {
        days_since_first_seen: Math.max(0, days),
        is_returning_next_day: days === 1,
        session_index: next.sessions,
        local_hour: new Date(at).getHours(),
      },
      next.anonId,
    );
    return true;
  }

  function emitHeartbeat(): void {
    const record = readAnon();
    if (record === undefined) return;
    deliver("brh_heartbeat", { visible_seconds: Math.floor(visibleMs / 1000) }, record.anonId);
  }

  function emitEnd(): void {
    const record = readAnon();
    if (record === undefined) return;
    deliver("brh_session_end", { visible_seconds: Math.floor(visibleMs / 1000) }, record.anonId);
  }

  function ensureAnon(at: number): AnonRecord | undefined {
    const existing = readAnon();
    if (existing) return existing;
    let anonId = "";
    try {
      anonId = deps.randomUUID();
    } catch {
      return undefined;
    }
    if (anonId === "") return undefined;
    const created = { anonId, firstSeenAt: at, sessions: 0 };
    if (!writeAnon(created)) return undefined;
    return created;
  }

  function readAnon(): AnonRecord | undefined {
    let raw: string | null;
    try {
      raw = storage.getItem(ANON_STORAGE_KEY);
    } catch {
      return undefined;
    }
    if (raw === null) return undefined;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }
    if (!isRecord(parsed)) return undefined;
    const anonId = parsed.anonId;
    const firstSeenAt = parsed.firstSeenAt;
    if (typeof anonId !== "string" || anonId === "") return undefined;
    if (typeof firstSeenAt !== "number" || !Number.isFinite(firstSeenAt)) return undefined;
    const sessionsValue = parsed.sessions;
    const sessions =
      typeof sessionsValue === "number" && Number.isFinite(sessionsValue)
        ? Math.max(0, Math.floor(sessionsValue))
        : 0;
    return { anonId, firstSeenAt, sessions };
  }

  function writeAnon(record: AnonRecord): boolean {
    try {
      storage.setItem(ANON_STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }

  function deliver(event: string, props: EventProps | undefined, anonId: string): void {
    if (!canSend()) return;
    const properties: EventProps = { ...(props ?? {}), portal, build, hook: HOOK };
    const sync = deps.client;
    if (sync) {
      ensureInit(sync, anonId);
      if (!canSend() || active === undefined) return;
      active.capture(event, properties);
      return;
    }
    queue.push({ event, properties, anonId });
    pump();
  }

  function ensureInit(next: AnalyticsClient, anonId: string): void {
    if (initialized) return;
    next.init(key, clientConfig(host, anonId));
    initialized = true;
    active = next;
  }

  function pump(): void {
    const loadClient = deps.loadClient;
    if (loadClient === undefined) return;
    const generation = loadGeneration;
    if (loading === undefined) {
      loading = loadClient()
        .then((next) => {
          if (generation !== loadGeneration || !canSend()) return undefined;
          const record = readAnon();
          if (record === undefined) return undefined;
          ensureInit(next, record.anonId);
          return active;
        })
        .catch(() => undefined);
    }
    const pending = loading;
    void pending.then((ready) => {
      if (generation !== loadGeneration) return;
      if (ready === undefined || !canSend()) {
        queue = [];
        if (!initialized) loading = undefined;
        return;
      }
      while (queue.length > 0 && canSend()) {
        const item = queue.shift();
        if (item === undefined) return;
        ready.capture(item.event, item.properties);
      }
      if (!canSend()) queue = [];
    });
  }

  function clearTimer(): void {
    cancelTimer();
    cancelTimer = () => {};
  }

  function arm(ms: number): void {
    clearTimer();
    cancelTimer = schedule(Math.max(0, ms), () => {
      onTimer();
    });
  }

  return { track, setOptOut, optedOut: readOptOut, start, secondsSinceSessionStart };
}

export function track(event: string, props?: EventProps): void {
  sharedAnalytics().track(event, props);
}

export function startAnalytics(input?: {
  readonly document?: AnalyticsPage;
  readonly now?: () => number;
}): () => void {
  const page = input?.document ?? globalPage();
  if (page === undefined) return () => {};
  return sharedAnalytics().start(page, input?.now);
}

export function setAnalyticsOptOut(optedOut: boolean): void {
  sharedAnalytics().setOptOut(optedOut);
}

export function readAnalyticsOptOut(): boolean {
  return sharedAnalytics().optedOut();
}

export function secondsSinceSessionStart(at: number): number {
  return sharedAnalytics().secondsSinceSessionStart(at);
}

function sharedAnalytics(): Analytics {
  shared ??= createAnalytics(browserDeps());
  return shared;
}

let shared: Analytics | undefined;

function browserDeps(): AnalyticsDeps {
  return {
    key: envText(import.meta.env.VITE_POSTHOG_KEY),
    host: envText(import.meta.env.VITE_POSTHOG_HOST),
    portal: envText(import.meta.env.VITE_PORTAL),
    build: envText(import.meta.env.VITE_BUILD),
    storage: liveStorage,
    now: () => Date.now(),
    randomUUID: () => crypto.randomUUID(),
    loadClient: loadPostHog,
    schedule: timeoutSchedule,
  };
}

function loadPostHog(): Promise<AnalyticsClient> {
  return import("posthog-js").then((mod) => ({
    init(token, config) {
      mod.posthog.init(token, {
        api_host: config.api_host,
        persistence: config.persistence,
        person_profiles: config.person_profiles,
        autocapture: config.autocapture,
        capture_pageview: config.capture_pageview,
        capture_pageleave: config.capture_pageleave,
        disable_session_recording: config.disable_session_recording,
        capture_exceptions: config.capture_exceptions,
        cross_subdomain_cookie: config.cross_subdomain_cookie,
        opt_out_capturing_persistence_type: config.opt_out_capturing_persistence_type,
        advanced_disable_flags: config.advanced_disable_flags,
        advanced_disable_decide: config.advanced_disable_decide,
        bootstrap: { distinctID: config.bootstrap.distinctID },
      });
    },
    capture(event, properties) {
      mod.posthog.capture(event, properties);
    },
    optOut() {
      mod.posthog.opt_out_capturing();
    },
    optIn() {
      mod.posthog.opt_in_capturing();
    },
  }));
}

function clientConfig(host: string, anonId: string): AnalyticsClientConfig {
  return {
    api_host: host,
    persistence: "localStorage",
    person_profiles: "identified_only",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    capture_exceptions: false,
    cross_subdomain_cookie: false,
    opt_out_capturing_persistence_type: "localStorage",
    advanced_disable_flags: true,
    advanced_disable_decide: true,
    bootstrap: { distinctID: anonId },
  };
}

function civilDay(ms: number): number {
  const date = new Date(ms);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

function present(value: string | undefined, fallback: string): string {
  if (value === undefined) return fallback;
  const trimmed = value.trim();
  return trimmed === "" ? fallback : trimmed;
}

function envText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function timeoutSchedule(ms: number, fn: () => void): () => void {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
}

function globalPage(): AnalyticsPage | undefined {
  if (typeof document === "undefined") return undefined;
  return document;
}

const memoryFallback = memoryStore();

const liveStorage: KeyValueStore = {
  getItem(key) {
    return resolveStore().getItem(key);
  },
  setItem(key, value) {
    resolveStore().setItem(key, value);
  },
};

function resolveStore(): KeyValueStore {
  try {
    if (typeof localStorage === "undefined") return memoryFallback;
    return localStorage;
  } catch {
    return memoryFallback;
  }
}

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
