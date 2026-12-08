"use client";

import { useEffect, useRef } from "react";

export const HOUR = 60 * 60 * 1000;
/** How often a visible tab looks for data past its limit. Looking costs no request. */
const CHECK_EVERY = 60 * 1000;

export type FreshnessSource = {
  /** One key per piece of data, so it is re-read once per trigger however many screens register it. */
  key: string;
  /** Last successful read. Null when never read: such data is left alone. */
  loadedAt: () => number | null;
  /** The first read failed, so there is nothing on screen to keep. */
  failed?: () => boolean;
  refresh: () => Promise<unknown>;
};

export type FreshnessRule = {
  /** Age at which a return to the tab re-reads the data. */
  onReturn: number;
  /** Age at which a visible tab re-reads it. */
  whileVisible: number;
  /** A return also retries a failed first read. */
  retryFailed: boolean;
};

/** Customer data (D3, D3b): re-read once an hour old, on return or while the tab stays visible. */
export const HOURLY: FreshnessRule = { onReturn: HOUR, whileVisible: HOUR, retryFailed: false };
/** Data on an admin screen (D2): re-read on every return to the tab. */
export const EVERY_RETURN: FreshnessRule = { onReturn: 0, whileVisible: Infinity, retryFailed: true };

type Entry = { source: FreshnessSource; rule: FreshnessRule };

const entries = new Set<Entry>();
let started = false;
let timer: ReturnType<typeof setInterval> | null = null;

function run(trigger: "onReturn" | "whileVisible") {
  const now = Date.now();
  const byKey = new Map<string, { source: FreshnessSource; limit: number; retryFailed: boolean }>();
  for (const { source, rule } of entries) {
    const seen = byKey.get(source.key);
    byKey.set(source.key, {
      source: seen?.source ?? source,
      limit: Math.min(rule[trigger], seen?.limit ?? Infinity),
      retryFailed: (seen?.retryFailed ?? false) || rule.retryFailed,
    });
  }
  for (const { source, limit, retryFailed } of byKey.values()) {
    const at = source.loadedAt();
    const stale = at !== null && now - at >= limit;
    const retry = at === null && trigger === "onReturn" && retryFailed && !!source.failed?.();
    if (stale || retry) void source.refresh().catch(() => {});
  }
}

function startTimer() {
  timer ??= setInterval(() => run("whileVisible"), CHECK_EVERY);
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function start() {
  if (started || typeof document === "undefined") return;
  started = true;
  // A hidden tab keeps no timer, so it makes no requests.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      run("onReturn");
      startTimer();
    } else {
      stopTimer();
    }
  });
  if (document.visibilityState === "visible") startTimer();
}

/** Keeps `source` fresh under `rule` until the returned function is called. */
export function registerFreshness(source: FreshnessSource, rule: FreshnessRule): () => void {
  start();
  const entry = { source, rule };
  entries.add(entry);
  return () => {
    entries.delete(entry);
  };
}

/**
 * Registers `source` while the calling screen is mounted. With `refreshOnMount`,
 * data an earlier screen already loaded is re-read when this one opens.
 */
export function useFreshness(
  source: FreshnessSource,
  rule: FreshnessRule,
  refreshOnMount = false,
): void {
  const latest = useRef(source);
  useEffect(() => {
    latest.current = source;
  });
  useEffect(() => {
    const stable: FreshnessSource = {
      key: latest.current.key,
      loadedAt: () => latest.current.loadedAt(),
      failed: () => latest.current.failed?.() ?? false,
      refresh: () => latest.current.refresh(),
    };
    if (refreshOnMount && stable.loadedAt() !== null) void stable.refresh().catch(() => {});
    return registerFreshness(stable, rule);
  }, [rule, refreshOnMount]);
}
