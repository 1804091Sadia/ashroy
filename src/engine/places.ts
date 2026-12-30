// Shelters and help points from OpenStreetMap (Overpass API).

import { distance } from './geo.ts';
import type { LatLon, Place, PlaceKind } from './types.ts';

export const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const at = (p: LatLon, r: number) => `around:${r},${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;

/** Main query: exact tags only, which Overpass answers quickly. One output per category, so dense city clinics never crowd out shelters. */
export function placesQuery(p: LatLon, shelterRadius = 25000, helpRadius = 8000): string {
  return `[out:json][timeout:25];
(
nwr(${at(p, shelterRadius)})["amenity"="shelter"]["shelter_type"!~"public_transport|picnic_shelter|gazebo|weather_shelter|lean_to"];
nwr(${at(p, shelterRadius)})["emergency"="assembly_point"];
);out center 250;
(
nwr(${at(p, helpRadius)})["amenity"~"^(hospital|clinic)$"];
nwr(${at(p, helpRadius)})["healthcare"="hospital"];
);out center 250;
(
nwr(${at(p, helpRadius)})["amenity"~"^(police|fire_station)$"];
);out center 120;`;
}

const SHELTER_NAME_RE = '[Cc]yclone|CYCLONE|[Ss]helter|SHELTER|আশ্রয়কেন্দ্র|আশ্রয় কেন্দ্র|সাইক্লোন';

/**
 * Many cyclone shelters are mapped only as schools or buildings named "... Cyclone Shelter".
 * A name search over every object times out, so it is limited to buildings and amenities.
 */
export function namedSheltersQuery(p: LatLon, radius = 25000): string {
  return `[out:json][timeout:25];
(
way(${at(p, radius)})["building"]["name"~"${SHELTER_NAME_RE}"];
way(${at(p, radius)})["amenity"]["name"~"${SHELTER_NAME_RE}"];
node(${at(p, radius)})["amenity"]["name"~"${SHELTER_NAME_RE}"];
);out center 150;`;
}

/** Overpass reports overload and timeouts inside a 200 response. */
export function overpassFailed(json: { remark?: string }): boolean {
  return typeof json.remark === 'string' && /runtime error|timed out|out of memory/i.test(json.remark);
}

/** Most pins of each kind kept (nearest first), so the map stays readable in big cities. */
export const KIND_LIMIT: Record<PlaceKind, number> = { shelter: 120, hospital: 60, police: 25, fire: 15 };

interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const STRONG_SHELTER = /cyclone|flood shelter|আশ্রয়কেন্দ্র|আশ্রয় কেন্দ্র|সাইক্লোন|মুজিব কিল্লা|killa/i;
const WEAK_SHELTER = /shelter|আশ্রয়/i;
/** "Shelter" alone is also a housing-company or shop name; trust it only on public buildings. */
const PUBLIC_AMENITY = /^(school|college|community_centre|social_facility|shelter|townhall|place_of_worship)?$/;
const PRIVATE_BUILDING = /^(apartments|residential|house|commercial|retail|office|hotel|industrial)$/;

export function kindOf(tags: Record<string, string>): PlaceKind | null {
  const a = tags.amenity ?? '';
  const name = `${tags.name ?? ''} ${tags['name:bn'] ?? ''} ${tags['name:en'] ?? ''}`;
  if (a === 'police') return 'police';
  if (a === 'fire_station') return 'fire';
  if (a === 'hospital' || a === 'clinic' || tags.healthcare === 'hospital') return 'hospital';
  if (tags.emergency === 'assembly_point' || STRONG_SHELTER.test(name)) return 'shelter';
  if (WEAK_SHELTER.test(name) && PUBLIC_AMENITY.test(a) && !PRIVATE_BUILDING.test(tags.building ?? '')) return 'shelter';
  if (a === 'shelter') {
    const st = tags.shelter_type ?? '';
    return /public_transport|picnic|gazebo|weather|lean_to/.test(st) ? null : 'shelter';
  }
  return null;
}

export interface OsmJson {
  elements?: OsmElement[];
  remark?: string;
}

export function parsePlaces(json: OsmJson, from: LatLon): Place[] {
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const e of json.elements ?? []) {
    const tags = e.tags ?? {};
    const kind = kindOf(tags);
    if (!kind) continue;
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (lat === undefined || lon === undefined) continue;
    const name = (tags['name:en'] || tags.name || tags['name:bn'] || '').trim();
    // An unnamed clinic or police box is hard to find; unnamed shelters/assembly points are kept.
    if (!name && kind !== 'shelter') continue;
    const key = `${kind}:${name.toLowerCase()}:${lat.toFixed(3)}:${lon.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `${e.type}/${e.id}`,
      kind,
      name: name || '',
      nameBn: tags['name:bn'] || (/[ঀ-৿]/.test(tags.name ?? '') ? tags.name : undefined),
      lat,
      lon,
      phone: tags.phone || tags['contact:phone'] || undefined,
      distance: distance(from, { lat, lon }),
    });
  }
  const count: Record<string, number> = {};
  return out.sort((a, b) => a.distance - b.distance).filter((p) => (count[p.kind] = (count[p.kind] ?? 0) + 1) <= KIND_LIMIT[p.kind]);
}

export function directionsUrl(p: LatLon): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
}

export function mapsUrl(p: LatLon): string {
  return `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
}
