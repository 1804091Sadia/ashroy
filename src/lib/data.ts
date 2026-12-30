// Open data fetching with offline caches.

import type { CommunityReport, FloodSummary, LatLon, Place, ReportType, WeatherSummary } from '../engine/types.ts';
import { floodUrl, forecastUrl, summarizeFlood, summarizeWeather } from '../engine/weather.ts';
import { OVERPASS, namedSheltersQuery, overpassFailed, parsePlaces, placesQuery } from '../engine/places.ts';
import type { OsmJson } from '../engine/places.ts';
import { GDACS_URL, parseGdacs } from '../engine/alerts.ts';
import type { DisasterAlert } from '../engine/alerts.ts';
import { load, save } from './storage.ts';

const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

interface Cached<T> {
  key: string;
  at: number;
  data: T;
  /** Shorter lifetime for partial results. */
  ttl?: number;
}

const keyOf = (p: LatLon, digits = 2) => `${p.lat.toFixed(digits)},${p.lon.toFixed(digits)}`;

function cached<T>(name: string, key: string, maxAgeMs: number): Cached<T> | null {
  const c = load<Cached<T> | null>(`ashroy.cache.${name}`, null);
  return c && c.key === key && Date.now() - c.at < (c.ttl ?? maxAgeMs) ? c : null;
}

function lastKnown<T>(name: string): Cached<T> | null {
  return load<Cached<T> | null>(`ashroy.cache.${name}`, null);
}

function remember<T>(name: string, key: string, data: T, ttl?: number): void {
  save(`ashroy.cache.${name}`, { key, at: Date.now(), data, ttl });
}

export interface Fetched<T> {
  data: T | null;
  at: number;
  stale: boolean;
}

async function withCache<T>(name: string, key: string, maxAgeMs: number, load_: () => Promise<T | null>, ttl?: () => number | undefined): Promise<Fetched<T>> {
  const fresh = cached<T>(name, key, maxAgeMs);
  if (fresh) return { data: fresh.data, at: fresh.at, stale: false };
  try {
    const data = await load_();
    if (data !== null) remember(name, key, data, ttl?.());
    return { data, at: Date.now(), stale: false };
  } catch {
    const old = lastKnown<T>(name);
    return { data: old?.data ?? null, at: old?.at ?? 0, stale: true };
  }
}

export function getWeather(p: LatLon, fresh = false): Promise<Fetched<WeatherSummary>> {
  return withCache('weather', keyOf(p), fresh ? 0 : 20 * 60_000, async () => {
    const r = await fetch(forecastUrl(p.lat, p.lon));
    if (!r.ok) throw new Error('weather');
    return summarizeWeather(await r.json());
  });
}

export function getFlood(p: LatLon, fresh = false): Promise<Fetched<FloodSummary>> {
  return withCache('flood', keyOf(p, 1), fresh ? 0 : 3 * 3600_000, async () => {
    const r = await fetch(floodUrl(p.lat, p.lon));
    if (!r.ok) throw new Error('flood');
    const today = new Date().toISOString().slice(0, 10);
    return summarizeFlood(await r.json(), today);
  });
}

/**
 * Public Overpass servers are often slow or overloaded, and which one works changes by the hour.
 * Start with one, add the next after a few seconds (or at once if one fails), keep the first
 * good answer and cancel the rest.
 */
function overpass(query: string, deadlineMs: number): Promise<OsmJson> {
  return new Promise((resolve, reject) => {
    const controllers: AbortController[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    let next = 0;
    let failed = 0;
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
      fn();
    };
    const startNext = () => {
      if (done || next >= OVERPASS.length) return;
      const ep = OVERPASS[next++];
      const c = new AbortController();
      controllers.push(c);
      fetch(ep, { method: 'POST', body: new URLSearchParams({ data: query }), signal: c.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error(`overpass ${r.status}`);
          const j = (await r.json()) as OsmJson;
          if (overpassFailed(j)) throw new Error(j.remark);
          finish(() => resolve(j));
        })
        .catch(() => {
          if (++failed >= OVERPASS.length) finish(() => reject(new Error('overpass unavailable')));
          else startNext();
        });
    };
    startNext();
    for (let i = 1; i < OVERPASS.length; i++) timers.push(setTimeout(startNext, i * 7000));
    timers.push(setTimeout(() => finish(() => reject(new Error('overpass timeout'))), deadlineMs));
  });
}

export function getPlaces(p: LatLon): Promise<Fetched<Place[]>> {
  let partial = false;
  return withCache(
    'places',
    keyOf(p, 2),
    7 * 24 * 3600_000,
    async () => {
      // The optional shelter-name search has its own short deadline so it never holds up the main results.
      const [main, named] = await Promise.allSettled([overpass(placesQuery(p), 75_000), overpass(namedSheltersQuery(p), 25_000)]);
      if (main.status === 'rejected') throw main.reason;
      partial = named.status === 'rejected';
      const elements = [...(main.value.elements ?? []), ...(named.status === 'fulfilled' ? (named.value.elements ?? []) : [])];
      return parsePlaces({ elements }, p);
    },
    // If the shelter-name search failed, try again in an hour instead of a week.
    () => (partial ? 3600_000 : undefined),
  );
}

export function getAlerts(p: LatLon, fresh = false): Promise<Fetched<DisasterAlert[]>> {
  return withCache('alerts', keyOf(p, 1), fresh ? 0 : 30 * 60_000, async () => {
    const r = await fetch(GDACS_URL);
    if (!r.ok) throw new Error('gdacs');
    return parseGdacs(await r.json(), p);
  });
}

// ---------------------------------------------------------------------------
// Community reports
// ---------------------------------------------------------------------------
export async function getReports(p: LatLon): Promise<{ enabled: boolean; reports: CommunityReport[] }> {
  try {
    const r = await fetch(`${API_BASE}/api/reports?lat=${p.lat.toFixed(4)}&lon=${p.lon.toFixed(4)}`);
    if (!r.ok) return { enabled: false, reports: [] };
    const j = (await r.json()) as { reports?: CommunityReport[] };
    return { enabled: true, reports: j.reports ?? [] };
  } catch {
    return { enabled: false, reports: [] };
  }
}

export async function addReport(type: ReportType, p: LatLon, note: string): Promise<CommunityReport | 'limit' | 'fail'> {
  try {
    const r = await fetch(`${API_BASE}/api/reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'add', type, lat: p.lat, lon: p.lon, note }),
    });
    if (r.status === 429) return 'limit';
    if (!r.ok) return 'fail';
    return ((await r.json()) as { report: CommunityReport }).report;
  } catch {
    return 'fail';
  }
}

export async function voteReport(rep: CommunityReport, action: 'confirm' | 'resolve'): Promise<boolean> {
  try {
    const r = await fetch(`${API_BASE}/api/reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, id: rep.id, cell: rep.cell }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
