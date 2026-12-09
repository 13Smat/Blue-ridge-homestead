import { expect, test } from "vitest";
import {
  ANON_STORAGE_KEY,
  OPT_OUT_STORAGE_KEY,
  calendarDaysBetween,
  createAnalytics,
  track,
} from "./analytics.ts";
import type { Analytics, AnalyticsClient, AnalyticsClientConfig, AnalyticsPage, EventProps, KeyValueStore } from "./analytics.ts";

test("track accepts an offline return without throwing", () => {
  expect(() =>
    track("brh_offline_return", { away_seconds: 11_100, credited_seconds: 720, payout: 1_200 }),
  ).not.toThrow();
});

test("calendar day count uses local civil dates", () => {
  const sameMorning = new Date(2026, 5, 1, 1, 0).getTime();
  const sameEvening = new Date(2026, 5, 1, 23, 0).getTime();
  const nextHour = new Date(2026, 5, 2, 0, 30).getTime();
  const twentyThreeHours = new Date(2026, 5, 2, 21, 0).getTime();
  const twoMidnights = new Date(2026, 5, 3, 0, 30).getTime();
  expect(calendarDaysBetween(sameMorning, sameEvening)).toBe(0);
  expect(calendarDaysBetween(new Date(2026, 5, 1, 23, 30).getTime(), nextHour)).toBe(1);
  expect(calendarDaysBetween(new Date(2026, 5, 1, 22, 0).getTime(), twentyThreeHours)).toBe(1);
  expect(calendarDaysBetween(new Date(2026, 5, 1, 23, 30).getTime(), twoMidnights)).toBe(2);
  expect(calendarDaysBetween(nextHour, sameMorning)).toBeLessThan(0);
});

test("a missing key does not load the client or store an id", () => {
  const sink = fakeClient();
  let loads = 0;
  const store = memory();
  const analytics = createAnalytics({
    ...baseDeps(store),
    key: "  ",
    client: sink.client,
    loadClient: () => {
      loads += 1;
      return Promise.resolve(sink.client);
    },
  });
  analytics.track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 });
  analytics.start(fakePage().page);
  expect(loads).toBe(0);
  expect(sink.captures).toEqual([]);
  expect(sink.inits).toEqual([]);
  expect(store.getItem(ANON_STORAGE_KEY)).toBeNull();
});

test("opting out before any send stays silent across instances", () => {
  const store = memory();
  let loads = 0;
  const first = createAnalytics({
    ...baseDeps(store),
    loadClient: () => {
      loads += 1;
      return Promise.resolve(fakeClient().client);
    },
  });
  first.setOptOut(true);
  first.track("brh_session_start", { days_since_first_seen: 0, is_returning_next_day: false, session_index: 1, local_hour: 8 });
  expect(loads).toBe(0);
  expect(store.getItem(OPT_OUT_STORAGE_KEY)).toBe("1");
  expect(store.getItem(ANON_STORAGE_KEY)).toBeNull();
  const sink = fakeClient();
  const second = createAnalytics({ ...baseDeps(store), client: sink.client });
  second.track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 });
  expect(sink.captures).toEqual([]);
  expect(sink.inits).toEqual([]);
});

test("opting out stops later sends and opting back in keeps the same anon id", () => {
  const harness = build();
  harness.analytics.track("brh_offline_return", { away_seconds: 3, credited_seconds: 2, payout: 4 });
  const anonId = readAnon(harness.store).anonId;
  harness.analytics.setOptOut(true);
  harness.analytics.track("brh_offline_return", { away_seconds: 9, credited_seconds: 9, payout: 9 });
  expect(harness.sink.calls.optOut).toBe(1);
  expect(harness.sink.captures).toHaveLength(1);
  harness.analytics.setOptOut(false);
  harness.analytics.track("brh_offline_return", { away_seconds: 5, credited_seconds: 5, payout: 5 });
  expect(harness.sink.calls.optIn).toBe(1);
  expect(harness.sink.captures).toHaveLength(2);
  expect(readAnon(harness.store).anonId).toBe(anonId);
  expect(harness.uuids).toBe(1);
});

test("anon id is created once and firstSeenAt does not change", () => {
  const store = memory();
  let uuids = 0;
  const deps = {
    ...baseDeps(store),
    randomUUID: () => {
      uuids += 1;
      return "anon-kept";
    },
  };
  const clock = deps.now;
  createAnalytics(deps).track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 });
  const first = readAnon(store);
  createAnalytics({ ...deps, now: () => clock() + 86_400_000 }).track("brh_upgrade_purchased", {
    upgrade_id: "bed",
    level: 1,
    cost: 1_000,
  });
  const second = readAnon(store);
  expect(uuids).toBe(1);
  expect(second).toEqual(first);
  expect(first.anonId).toBe("anon-kept");
});

test("session start reports local calendar days and super properties", () => {
  const harness = build();
  const firstSeen = new Date(2026, 5, 1, 22, 0).getTime();
  harness.store.setItem(
    ANON_STORAGE_KEY,
    JSON.stringify({ anonId: "anon-1", firstSeenAt: firstSeen, sessions: 2 }),
  );
  harness.clock.set(new Date(2026, 5, 2, 21, 0).getTime());
  harness.analytics.start(harness.page.page);
  const start = harness.sink.captures.find((capture) => capture.event === "brh_session_start");
  expect(start?.properties).toEqual({
    days_since_first_seen: 1,
    is_returning_next_day: true,
    session_index: 3,
    local_hour: 21,
    portal: "itch",
    build: "abc123",
    hook: "B",
  });
  expect(harness.sink.inits).toEqual([expectedConfig("anon-1")]);
  expect(readAnon(harness.store).sessions).toBe(3);
  expect(readAnon(harness.store).firstSeenAt).toBe(firstSeen);
});

test("the same civil day is not a next-day return", () => {
  const harness = build();
  harness.clock.set(new Date(2026, 5, 1, 8, 15).getTime());
  harness.analytics.start(harness.page.page);
  const start = harness.sink.captures.find((capture) => capture.event === "brh_session_start");
  expect(start?.properties.days_since_first_seen).toBe(0);
  expect(start?.properties.is_returning_next_day).toBe(false);
  expect(start?.properties.session_index).toBe(1);
  expect(start?.properties.hook).toBe("B");
});

test("a heartbeat fires after 30 visible seconds and pauses while hidden", () => {
  const harness = build();
  harness.analytics.start(harness.page.page);
  harness.clock.advance(10_000);
  harness.page.hide();
  harness.clock.advance(20_000);
  expect(harness.sink.captures.filter((capture) => capture.event === "brh_heartbeat")).toEqual([]);
  harness.page.show();
  harness.clock.advance(20_000);
  expect(harness.sink.captures.filter((capture) => capture.event === "brh_heartbeat")).toEqual([
    {
      event: "brh_heartbeat",
      properties: {
        visible_seconds: 30,
        portal: "itch",
        build: "abc123",
        hook: "B",
      },
    },
  ]);
});

test("hidden time past 60 seconds ends the session once", () => {
  const harness = build();
  harness.analytics.start(harness.page.page);
  harness.clock.advance(5_000);
  harness.page.hide();
  harness.clock.advance(59_000);
  expect(events(harness, "brh_session_end")).toEqual([]);
  harness.clock.advance(1_000);
  expect(events(harness, "brh_session_end")).toEqual([
    expect.objectContaining({
      properties: expect.objectContaining({ visible_seconds: 5, hook: "B" }),
    }),
  ]);
  harness.page.pageHide();
  expect(events(harness, "brh_session_end")).toHaveLength(1);
});

test("pagehide ends the visible session once", () => {
  const harness = build();
  harness.analytics.start(harness.page.page);
  harness.clock.advance(5_000);
  harness.page.pageHide();
  harness.page.pageHide();
  expect(events(harness, "brh_session_end")).toHaveLength(1);
  const end = events(harness, "brh_session_end")[0];
  expect(end?.properties.visible_seconds).toBe(5);
});

test("returning to a visible page after the session ended starts a new one", () => {
  const harness = build();
  harness.analytics.start(harness.page.page);
  harness.page.pageHide();
  harness.page.show();
  expect(events(harness, "brh_session_start").map((capture) => capture.properties.session_index)).toEqual([1, 2]);
  expect(harness.uuids).toBe(1);
});

test("subscribing again while the session is open does not start a second session", () => {
  const harness = build();
  const stop = harness.analytics.start(harness.page.page);
  stop();
  harness.analytics.start(harness.page.page);
  harness.analytics.start(harness.page.page);
  expect(events(harness, "brh_session_start")).toHaveLength(1);
});

test("caller properties cannot replace portal, build, or hook", () => {
  const harness = build();
  harness.analytics.track("brh_offline_return", {
    away_seconds: 1,
    credited_seconds: 1,
    payout: 1,
    portal: "nope",
    build: "nope",
    hook: "Z",
  });
  expect(harness.sink.captures[0]?.properties).toMatchObject({
    away_seconds: 1,
    portal: "itch",
    build: "abc123",
    hook: "B",
  });
});

test("a capture queued before the client loads is flushed, and opt-out drops it", async () => {
  const store = memory();
  const resolvers: Array<(client: AnalyticsClient) => void> = [];
  const analytics = createAnalytics({
    ...baseDeps(store),
    loadClient: () =>
      new Promise((resolve) => {
        resolvers.push(resolve);
      }),
  });
  const dropped = fakeClient();
  analytics.track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 });
  analytics.setOptOut(true);
  resolvers[0]?.(dropped.client);
  await settled();
  expect(dropped.inits).toEqual([]);
  expect(dropped.captures).toEqual([]);

  analytics.setOptOut(false);
  const delivered = fakeClient();
  analytics.track("brh_offline_return", { away_seconds: 4, credited_seconds: 4, payout: 4 });
  resolvers[1]?.(delivered.client);
  await settled();
  expect(delivered.captures.map((capture) => capture.event)).toEqual(["brh_offline_return"]);
  expect(delivered.inits[0]?.bootstrap.distinctID).toBe(readAnon(store).anonId);
  expect(delivered.inits[0]?.persistence).toBe("localStorage");
});

test("an opted-out start does not subscribe, and opting in starts one session", () => {
  const harness = build();
  harness.analytics.setOptOut(true);
  let listeners = 0;
  const page: AnalyticsPage = {
    visibilityState: "visible",
    addEventListener() {
      listeners += 1;
    },
    removeEventListener() {
      listeners -= 1;
    },
  };
  const stop = harness.analytics.start(page);
  expect(listeners).toBe(0);
  expect(events(harness, "brh_session_start")).toEqual([]);
  harness.analytics.setOptOut(false);
  expect(listeners).toBe(2);
  expect(events(harness, "brh_session_start")).toHaveLength(1);
  stop();
  expect(listeners).toBe(0);
  expect(events(harness, "brh_session_end")).toEqual([]);
});

test("a hidden page waits until it is visible to start", () => {
  const harness = build();
  harness.page.hide();
  harness.analytics.start(harness.page.page);
  expect(events(harness, "brh_session_start")).toEqual([]);
  harness.page.show();
  expect(events(harness, "brh_session_start")).toHaveLength(1);
});

test("the clock passed to start is the session clock", () => {
  const harness = build();
  const at = new Date(2026, 5, 4, 15, 30).getTime();
  harness.analytics.start(harness.page.page, () => at);
  const start = events(harness, "brh_session_start")[0];
  expect(start?.properties.local_hour).toBe(15);
  expect(start?.properties.days_since_first_seen).toBe(0);
  expect(readAnon(harness.store).firstSeenAt).toBe(at);
});

test("corrupt anon json is replaced and the send still happens", () => {
  const harness = build();
  harness.store.setItem(ANON_STORAGE_KEY, "{");
  harness.analytics.track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 });
  expect(harness.sink.captures).toHaveLength(1);
  expect(readAnon(harness.store).anonId).toBe("anon-1");
  expect(harness.uuids).toBe(1);
});

test("a throwing id generator skips the send", () => {
  const store = memory();
  const sink = fakeClient();
  const analytics = createAnalytics({
    ...baseDeps(store),
    client: sink.client,
    randomUUID() {
      throw new Error("unavailable");
    },
  });
  expect(() =>
    analytics.track("brh_offline_return", { away_seconds: 1, credited_seconds: 1, payout: 1 }),
  ).not.toThrow();
  expect(sink.captures).toEqual([]);
  expect(store.getItem(ANON_STORAGE_KEY)).toBeNull();
});

test("a missing session count starts at one", () => {
  const harness = build();
  const seen = new Date(2026, 5, 1, 8, 0).getTime();
  harness.store.setItem(ANON_STORAGE_KEY, JSON.stringify({ anonId: "anon-1", firstSeenAt: seen }));
  harness.clock.set(seen);
  harness.analytics.start(harness.page.page);
  expect(events(harness, "brh_session_start")[0]?.properties.session_index).toBe(1);
  expect(readAnon(harness.store).sessions).toBe(1);
  expect(readAnon(harness.store).firstSeenAt).toBe(seen);
  expect(harness.uuids).toBe(0);
});

async function settled(): Promise<void> {
  for (let step = 0; step < 6; step += 1) await Promise.resolve();
}

function events(harness: Harness, event: string): { event: string; properties: EventProps }[] {
  return harness.sink.captures.filter((capture) => capture.event === event);
}

type Harness = {
  readonly analytics: Analytics;
  readonly sink: ReturnType<typeof fakeClient>;
  readonly store: KeyValueStore & { readonly values: Map<string, string> };
  readonly page: ReturnType<typeof fakePage>;
  readonly clock: ReturnType<typeof manualClock>;
  readonly uuids: number;
};

function build(): Harness {
  const store = memory();
  const clock = manualClock();
  const sink = fakeClient();
  const record = { uuids: 0 };
  const analytics = createAnalytics({
    ...baseDeps(store),
    now: clock.now,
    schedule: clock.schedule,
    client: sink.client,
    randomUUID: () => {
      record.uuids += 1;
      return "anon-1";
    },
  });
  return {
    analytics,
    sink,
    store,
    page: fakePage(),
    clock,
    get uuids() {
      return record.uuids;
    },
  };
}

function baseDeps(storage: KeyValueStore): {
  key: string;
  host: string;
  portal: string;
  build: string;
  storage: KeyValueStore;
  now: () => number;
  randomUUID: () => string;
} {
  return {
    key: "ph_test",
    host: "https://us.i.posthog.com",
    portal: "itch",
    build: "abc123",
    storage,
    now: () => new Date(2026, 5, 1, 8, 0).getTime(),
    randomUUID: () => "anon-1",
  };
}

function expectedConfig(anonId: string): AnalyticsClientConfig {
  return {
    api_host: "https://us.i.posthog.com",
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

function readAnon(storage: KeyValueStore): { anonId: string; firstSeenAt: number; sessions: number } {
  const raw = storage.getItem(ANON_STORAGE_KEY);
  if (raw === null) throw new Error("missing anon record");
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) throw new Error("bad anon record");
  if (!("anonId" in parsed) || !("firstSeenAt" in parsed) || !("sessions" in parsed)) {
    throw new Error("bad anon record");
  }
  const anonId = parsed.anonId;
  const firstSeenAt = parsed.firstSeenAt;
  const sessions = parsed.sessions;
  if (typeof anonId !== "string" || typeof firstSeenAt !== "number" || typeof sessions !== "number") {
    throw new Error("bad anon record");
  }
  return { anonId, firstSeenAt, sessions };
}

function memory(): KeyValueStore & { readonly values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function fakeClient() {
  const inits: AnalyticsClientConfig[] = [];
  const captures: { event: string; properties: EventProps }[] = [];
  const calls = { optOut: 0, optIn: 0 };
  const client: AnalyticsClient = {
    init(_key, config) {
      inits.push(config);
    },
    capture(event, properties) {
      captures.push({ event, properties });
    },
    optOut() {
      calls.optOut += 1;
    },
    optIn() {
      calls.optIn += 1;
    },
  };
  return { client, inits, captures, calls };
}

function fakePage() {
  let visibilityState: DocumentVisibilityState = "visible";
  const listeners = new Map<string, Set<() => void>>();
  const page: AnalyticsPage = {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };
  return {
    page,
    hide() {
      visibilityState = "hidden";
      emit("visibilitychange");
    },
    show() {
      visibilityState = "visible";
      emit("visibilitychange");
    },
    pageHide() {
      emit("pagehide");
    },
  };

  function emit(type: string): void {
    for (const listener of listeners.get(type) ?? []) listener();
  }
}

function manualClock() {
  let now = 0;
  const timers: { at: number; fn: () => void; cancelled: boolean }[] = [];
  return {
    now: () => now,
    set(ms: number) {
      now = ms;
    },
    schedule(ms: number, fn: () => void) {
      const item = { at: now + ms, fn, cancelled: false };
      timers.push(item);
      return () => {
        item.cancelled = true;
      };
    },
    advance(ms: number) {
      const target = now + ms;
      for (;;) {
        const due = timers
          .filter((item) => !item.cancelled && item.at <= target)
          .sort((left, right) => left.at - right.at);
        const next = due[0];
        if (next === undefined) {
          now = target;
          return;
        }
        now = next.at;
        next.cancelled = true;
        next.fn();
      }
    },
  };
}
