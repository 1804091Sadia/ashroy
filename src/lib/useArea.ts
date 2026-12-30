// Everything the app knows about the user's area, loaded in parallel and cached for offline use.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CommunityReport, FloodSummary, LatLon, Place, Risk, WeatherSummary } from '../engine/types.ts';
import type { DisasterAlert } from '../engine/alerts.ts';
import { worst } from '../engine/weather.ts';
import type { Fetched } from './data.ts';
import { getAlerts, getFlood, getPlaces, getReports, getWeather } from './data.ts';

export interface AreaState {
  weather: Fetched<WeatherSummary> | null;
  flood: Fetched<FloodSummary> | null;
  places: Fetched<Place[]> | null;
  alerts: Fetched<DisasterAlert[]> | null;
  reports: { enabled: boolean; reports: CommunityReport[] } | null;
}

export function alertRisk(a: DisasterAlert): Risk {
  if (a.type === 'EQ' || a.type === 'WF' || a.type === 'VO') return a.level === 'red' ? 'warning' : 'calm';
  return a.level === 'red' ? 'danger' : a.level === 'orange' ? 'warning' : 'watch';
}

export function overallRisk(s: AreaState): Risk {
  return worst(s.weather?.data?.rainRisk ?? 'calm', s.weather?.data?.windRisk ?? 'calm', s.flood?.data?.risk ?? 'calm', ...(s.alerts?.data ?? []).map(alertRisk));
}

export function useArea(point: LatLon) {
  const [state, setState] = useState<AreaState>({ weather: null, flood: null, places: null, alerts: null, reports: null });
  const [nonce, setNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const gen = useRef(0);
  const lastKey = useRef('');
  const force = useRef(false);

  const { lat, lon } = point;
  useEffect(() => {
    const my = ++gen.current;
    const p = { lat, lon };
    const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    const fresh = force.current;
    force.current = false;
    setLoading(true);
    // A new place starts empty; a refresh keeps the old numbers on screen until new ones arrive.
    if (key !== lastKey.current) setState({ weather: null, flood: null, places: null, alerts: null, reports: null });
    lastKey.current = key;
    const set = <K extends keyof AreaState>(k: K) => (v: AreaState[K]) => {
      if (gen.current === my) setState((s) => ({ ...s, [k]: v }));
    };
    void Promise.allSettled([
      getWeather(p, fresh).then(set('weather')),
      getFlood(p, fresh).then(set('flood')),
      getAlerts(p, fresh).then(set('alerts')),
      getReports(p).then(set('reports')),
      getPlaces(p).then(set('places')),
    ]).then(() => {
      if (gen.current === my) setLoading(false);
    });
  }, [lat, lon, nonce]);

  const refresh = useCallback(() => {
    force.current = true;
    setNonce((n) => n + 1);
  }, []);

  const upsertReport = useCallback((r: CommunityReport) => {
    setState((s) => {
      const list = s.reports?.reports ?? [];
      const i = list.findIndex((x) => x.id === r.id);
      const next = i >= 0 ? list.map((x) => (x.id === r.id ? r : x)) : [r, ...list];
      return { ...s, reports: { enabled: true, reports: next } };
    });
  }, []);

  return { ...state, loading, refresh, upsertReport };
}

export type Area = ReturnType<typeof useArea>;
