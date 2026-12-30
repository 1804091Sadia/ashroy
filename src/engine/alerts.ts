// Active disaster alerts from GDACS (Global Disaster Alert and Coordination System, UN + EU JRC).

import type { L10n, LatLon } from './types.ts';
import { distance } from './geo.ts';

export const GDACS_URL = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP';

export type AlertType = 'TC' | 'FL' | 'EQ' | 'DR' | 'VO' | 'WF' | 'TS';
export type AlertLevel = 'green' | 'orange' | 'red';

export interface DisasterAlert {
  id: string;
  type: AlertType;
  level: AlertLevel;
  name: string;
  country: string;
  from: string;
  to: string;
  /** Metres from the user. */
  distance: number;
  affectsBangladesh: boolean;
  severity: string;
  url: string;
}

export const ALERT_TYPE_TEXT: Record<AlertType, L10n> = {
  TC: { en: 'Cyclone', bn: 'ঘূর্ণিঝড়' },
  FL: { en: 'Flood', bn: 'বন্যা' },
  EQ: { en: 'Earthquake', bn: 'ভূমিকম্প' },
  DR: { en: 'Drought', bn: 'খরা' },
  VO: { en: 'Volcano', bn: 'আগ্নেয়গিরি' },
  WF: { en: 'Wildfire', bn: 'দাবানল' },
  TS: { en: 'Tsunami', bn: 'সুনামি' },
};

export const ALERT_LEVEL_TEXT: Record<AlertLevel, L10n> = {
  green: { en: 'Low impact', bn: 'কম প্রভাব' },
  orange: { en: 'Medium impact', bn: 'মাঝারি প্রভাব' },
  red: { en: 'High impact', bn: 'বড় প্রভাব' },
};

/** How far away (km) an event can be and still matter here. Cyclones travel, so their radius is large. */
const RANGE_KM: Record<AlertType, number> = { TC: 1500, TS: 1500, FL: 350, EQ: 400, DR: 300, VO: 300, WF: 80 };
const LEVEL_ORDER: AlertLevel[] = ['green', 'orange', 'red'];

interface GdacsFeature {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: {
    eventtype?: string;
    eventid?: number;
    episodeid?: number;
    name?: string;
    alertlevel?: string;
    iscurrent?: string | boolean;
    country?: string;
    fromdate?: string;
    todate?: string;
    affectedcountries?: { iso3?: string }[];
    severitydata?: { severitytext?: string };
    url?: { report?: string };
  };
}

function pointOf(g: GdacsFeature['geometry']): LatLon | null {
  if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) return null;
  const [lon, lat] = g.coordinates as number[];
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

export function parseGdacs(json: { features?: GdacsFeature[] }, from: LatLon, now = Date.now()): DisasterAlert[] {
  const out: DisasterAlert[] = [];
  const seen = new Set<string>();
  for (const f of json.features ?? []) {
    const p = f.properties ?? {};
    const type = p.eventtype as AlertType;
    if (!(type in RANGE_KM)) continue;
    if (String(p.iscurrent) !== 'true') continue;
    const pt = pointOf(f.geometry);
    if (!pt) continue;
    const level = String(p.alertlevel ?? '').toLowerCase() as AlertLevel;
    if (!LEVEL_ORDER.includes(level)) continue;
    const d = distance(from, pt);
    const affectsBangladesh = (p.affectedcountries ?? []).some((c) => c.iso3 === 'BGD');
    // Bigger events matter from further away.
    const range = RANGE_KM[type] * (level === 'red' ? 2 : level === 'orange' ? 1.5 : 1) * 1000;
    if (d > range && !(affectsBangladesh && type !== 'EQ')) continue;
    // Old earthquakes are history, not alerts.
    if (type === 'EQ' && p.fromdate && now - Date.parse(`${p.fromdate}Z`) > 3 * 86400_000) continue;
    const id = `${type}-${p.eventid ?? ''}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      type,
      level,
      name: (p.name ?? '').trim() || type,
      country: (p.country ?? '').trim(),
      from: p.fromdate ?? '',
      to: p.todate ?? '',
      distance: d,
      affectsBangladesh,
      severity: (p.severitydata?.severitytext ?? '').trim(),
      url: p.url?.report ?? 'https://www.gdacs.org/',
    });
  }
  return out.sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level) || a.distance - b.distance).slice(0, 6);
}
