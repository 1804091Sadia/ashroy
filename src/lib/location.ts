// Where the user is: GPS (Capacitor on Android, browser on web) or a saved/chosen place.

import type { LatLon } from '../engine/types.ts';
import { DHAKA } from '../engine/geo.ts';
import { isNative } from './native.ts';
import { load, save } from './storage.ts';

export interface UserPlace {
  point: LatLon;
  name: string;
  source: 'gps' | 'chosen' | 'default';
  accuracy?: number;
  at: number;
}

const KEY = 'ashroy.place';

export function savedPlace(): UserPlace {
  return load<UserPlace>(KEY, { point: DHAKA, name: 'Dhaka', source: 'default', at: 0 });
}

export function rememberPlace(p: UserPlace): void {
  save(KEY, p);
}

export async function currentPosition(): Promise<{ point: LatLon; accuracy: number }> {
  if (isNative) {
    const { Geolocation } = await import('@capacitor/geolocation');
    let perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted') perm = await Geolocation.requestPermissions();
    if (perm.location !== 'granted') throw new Error('denied');
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
    return { point: { lat: pos.coords.latitude, lon: pos.coords.longitude }, accuracy: pos.coords.accuracy };
  }
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ point: { lat: pos.coords.latitude, lon: pos.coords.longitude }, accuracy: pos.coords.accuracy }),
      (err) => reject(new Error(err.code === 1 ? 'denied' : 'unavailable')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  });
}

/** True when location is already allowed, so the app can refresh it without asking. */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    if (isNative) {
      const { Geolocation } = await import('@capacitor/geolocation');
      return (await Geolocation.checkPermissions()).location === 'granted';
    }
    const s = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return s?.state === 'granted';
  } catch {
    return false;
  }
}

/** Place name from OpenStreetMap Nominatim (light use, cached by caller). */
export async function placeName(p: LatLon, lang: 'en' | 'bn'): Promise<string> {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${p.lat.toFixed(5)}&lon=${p.lon.toFixed(5)}&accept-language=${lang === 'bn' ? 'bn,en' : 'en'}`);
    if (!r.ok) throw new Error('http');
    const j = (await r.json()) as { address?: Record<string, string>; display_name?: string };
    const a = j.address ?? {};
    const local = a.suburb || a.village || a.town || a.city_district || a.neighbourhood || a.city || a.county;
    const region = a.state_district || a.county || a.state;
    return [local, region].filter((x, i, arr) => x && arr.indexOf(x) === i).join(', ') || j.display_name?.split(',').slice(0, 2).join(',') || `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`;
  } catch {
    return `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`;
  }
}

export interface SearchHit {
  name: string;
  point: LatLon;
}

/** Search a place by name (district, upazila, union…), limited to Bangladesh. */
export async function searchPlace(q: string, lang: 'en' | 'bn'): Promise<SearchHit[]> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=bd&limit=6&q=${encodeURIComponent(q)}&accept-language=${lang === 'bn' ? 'bn,en' : 'en'}`);
  if (!r.ok) return [];
  const j = (await r.json()) as { display_name: string; lat: string; lon: string }[];
  return j.map((x) => ({ name: x.display_name.split(',').slice(0, 3).join(','), point: { lat: Number(x.lat), lon: Number(x.lon) } }));
}
