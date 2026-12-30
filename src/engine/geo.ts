import type { L10n, LatLon } from './types.ts';

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distance(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing in degrees (0 = north). */
export function bearing(a: LatLon, b: LatLon): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const DIRS: L10n[] = [
  { en: 'north', bn: 'উত্তরে' },
  { en: 'north-east', bn: 'উত্তর-পূর্বে' },
  { en: 'east', bn: 'পূর্বে' },
  { en: 'south-east', bn: 'দক্ষিণ-পূর্বে' },
  { en: 'south', bn: 'দক্ষিণে' },
  { en: 'south-west', bn: 'দক্ষিণ-পশ্চিমে' },
  { en: 'west', bn: 'পশ্চিমে' },
  { en: 'north-west', bn: 'উত্তর-পশ্চিমে' },
];

export function direction(deg: number): L10n {
  return DIRS[Math.round(deg / 45) % 8];
}

const BN = '০১২৩৪৫৬৭৮৯';
const bnNum = (s: string) => s.replace(/\d/g, (d) => BN[Number(d)]);

export function formatDistance(m: number, lang: 'en' | 'bn'): string {
  const s = m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
  return lang === 'bn' ? bnNum(s.replace(' km', ' কিমি').replace(' m', ' মিটার')) : s;
}

// ---------------------------------------------------------------------------
// Geohash (for grouping community reports into map cells)
// ---------------------------------------------------------------------------
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function geohash(lat: number, lon: number, precision = 4): string {
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let even = true;
  let bit = 0;
  let ch = 0;
  let out = '';
  while (out.length < precision) {
    if (even) {
      const mid = (lonMin + lonMax) / 2;
      if (lon >= mid) {
        ch = (ch << 1) | 1;
        lonMin = mid;
      } else {
        ch <<= 1;
        lonMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latMin = mid;
      } else {
        ch <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    if (++bit === 5) {
      out += B32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return out;
}

/** Cell size in degrees for a geohash precision. */
export function cellSize(precision: number): { dLat: number; dLon: number } {
  const bits = precision * 5;
  const lonBits = Math.ceil(bits / 2);
  const latBits = Math.floor(bits / 2);
  return { dLat: 180 / 2 ** latBits, dLon: 360 / 2 ** lonBits };
}

/** The cell containing the point plus its 8 neighbours. */
export function cellsAround(lat: number, lon: number, precision = 4): string[] {
  const { dLat, dLon } = cellSize(precision);
  const out = new Set<string>();
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) out.add(geohash(Math.max(-89.9, Math.min(89.9, lat + dy * dLat)), lon + dx * dLon, precision));
  return [...out];
}

/** Rough check that a point is in or near Bangladesh (for defaults and sanity checks). */
export function nearBangladesh(p: LatLon): boolean {
  return p.lat > 19.5 && p.lat < 27.5 && p.lon > 87 && p.lon < 93.5;
}

export const DHAKA: LatLon = { lat: 23.8103, lon: 90.4125 };
