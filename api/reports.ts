// Ashroy community map: flooded roads, rescue needs, shelter status (Vercel function).
//
//   GET  /api/reports?lat=..&lon=..           -> { reports: [...] }  (3×3 geohash-4 cells ≈ 120 × 60 km)
//   POST /api/reports { action: 'add', type, lat, lon, note }
//   POST /api/reports { action: 'confirm' | 'resolve', id, cell }
//
// Storage: one private Vercel Blob JSON file per cell, updated with ETag
// conditional writes. Reports expire after 48 hours. No IPs or names are stored;
// notes are stripped of phone numbers and links.

import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

interface Req {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}
interface Res {
  status(code: number): Res;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
  end(): void;
}

const TYPES = ['flooded', 'blocked', 'rescue', 'food', 'medical', 'shelterOpen', 'shelterFull', 'power'];
const TTL = 48 * 3600 * 1000;
const PER_CELL = 300;

interface Report {
  id: string;
  type: string;
  lat: number;
  lon: number;
  note: string;
  at: number;
  confirms: number;
  resolved: number;
  cell: string;
}

const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
function geohash(lat: number, lon: number, precision = 4): string {
  let la = [-90, 90];
  let lo = [-180, 180];
  let even = true;
  let bit = 0;
  let ch = 0;
  let out = '';
  while (out.length < precision) {
    const r = even ? lo : la;
    const v = even ? lon : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) {
      ch = (ch << 1) | 1;
      r[0] = mid;
    } else {
      ch <<= 1;
      r[1] = mid;
    }
    if (even) lo = r;
    else la = r;
    even = !even;
    if (++bit === 5) {
      out += B32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return out;
}

function cellsAround(lat: number, lon: number): string[] {
  const dLat = 180 / 2 ** 10;
  const dLon = 360 / 2 ** 10;
  const s = new Set<string>();
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) s.add(geohash(lat + dy * dLat, lon + dx * dLon));
  return [...s];
}

function sanitizeNote(note: string): string {
  return note
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '')
    .replace(/[+০-৯\d][০-৯\d\s-]{6,}[০-৯\d]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

const path = (cell: string) => `cells/${cell}.json`;

// The Blob CDN serves compressed files with a weak ETag (W/"…"), but conditional writes
// (ifMatch) only accept the strong form. Same hash, so strip the prefix.
const strongEtag = (e: string | undefined) => (e ? e.replace(/^W\//, '') : e);

async function readCell(cell: string): Promise<{ reports: Report[]; etag?: string }> {
  const res = await get(path(cell), { access: 'private', useCache: false });
  if (!res) return { reports: [] };
  try {
    const data = JSON.parse(await new Response(res.stream).text()) as { reports?: Report[] };
    return { reports: data.reports ?? [], etag: strongEtag(res.blob.etag) };
  } catch {
    return { reports: [], etag: strongEtag(res.blob.etag) };
  }
}

async function updateCell(cell: string, fn: (rs: Report[]) => Report[]): Promise<Report[]> {
  for (let i = 0; i < 5; i++) {
    const { reports, etag } = await readCell(cell);
    const now = Date.now();
    const next = fn(reports.filter((r) => now - r.at < TTL)).slice(-PER_CELL);
    try {
      await put(path(cell), JSON.stringify({ reports: next }), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return next;
    } catch (e) {
      if (!(e instanceof BlobPreconditionFailedError) && !/exist|precondition/i.test(String((e as Error)?.message))) throw e;
    }
  }
  throw new Error('busy, try again');
}

const limits = new Map<string, { add: number; vote: number; reset: number; voted: Set<string> }>();
function bucket(ip: string) {
  const now = Date.now();
  let b = limits.get(ip);
  if (!b || b.reset < now) {
    b = { add: 0, vote: 0, reset: now + 3600_000, voted: new Set() };
    limits.set(ip, b);
  }
  return b;
}

function header(req: Req, name: string): string {
  const v = req.headers[name];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

const ORIGINS = new Set(['https://localhost', 'capacitor://localhost', 'http://localhost', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:4176']);
function cors(req: Req, res: Res): boolean {
  const origin = header(req, 'origin');
  if (!origin) return true;
  let ok = ORIGINS.has(origin);
  try {
    const u = new URL(origin);
    if (u.host === header(req, 'host') || (u.hostname.startsWith('ashroy') && u.hostname.endsWith('.vercel.app'))) ok = true;
  } catch {
    ok = false;
  }
  if (ok) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
  }
  return ok;
}

const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function handler(req: Req, res: Res): Promise<void> {
  const allowed = cors(req, res);
  if (req.method === 'OPTIONS') return void res.status(allowed ? 204 : 403).end();
  if (!allowed) return void res.status(403).json({ error: 'origin not allowed' });
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return void res.status(503).json({ enabled: false, error: 'storage not configured' });

  try {
    if (req.method === 'GET') {
      const lat = num(one(req.query?.lat));
      const lon = num(one(req.query?.lon));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return void res.status(400).json({ error: 'lat and lon are required' });
      const now = Date.now();
      const all = (await Promise.all(cellsAround(lat, lon).map((c) => readCell(c).then((x) => x.reports)))).flat();
      const reports = all.filter((r) => now - r.at < TTL && !(r.resolved >= 2 && r.resolved > r.confirms)).sort((a, b) => b.at - a.at).slice(0, 400);
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
      return void res.status(200).json({ enabled: true, reports });
    }
    if (req.method !== 'POST') return void res.status(405).json({ error: 'method not allowed' });
    res.setHeader('Cache-Control', 'no-store');
    const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {}) as Record<string, unknown>;
    const ip = header(req, 'x-forwarded-for').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
    const b = bucket(ip);

    if (body.action === 'add') {
      const lat = num(body.lat);
      const lon = num(body.lon);
      const type = String(body.type ?? '');
      if (!TYPES.includes(type) || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return void res.status(400).json({ error: 'type, lat and lon are required' });
      if (++b.add > 6) return void res.status(429).json({ error: 'too many reports from this connection — try later' });
      const cell = geohash(lat, lon);
      const report: Report = {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        type,
        lat: Math.round(lat * 1e4) / 1e4,
        lon: Math.round(lon * 1e4) / 1e4,
        note: sanitizeNote(String(body.note ?? '')),
        at: Date.now(),
        confirms: 0,
        resolved: 0,
        cell,
      };
      await updateCell(cell, (rs) => [...rs, report]);
      return void res.status(200).json({ ok: true, report });
    }

    if (body.action === 'confirm' || body.action === 'resolve') {
      const id = String(body.id ?? '');
      const cell = String(body.cell ?? '');
      if (!/^[a-z0-9]{6,20}$/.test(id) || !/^[0-9b-hjkmnp-z]{4}$/.test(cell)) return void res.status(400).json({ error: 'id and cell are required' });
      if (b.voted.has(id) || ++b.vote > 40) return void res.status(429).json({ error: 'already counted' });
      b.voted.add(id);
      let found: Report | undefined;
      await updateCell(cell, (rs) =>
        rs.map((r) => {
          if (r.id !== id) return r;
          found = { ...r, confirms: r.confirms + (body.action === 'confirm' ? 1 : 0), resolved: r.resolved + (body.action === 'resolve' ? 1 : 0) };
          return found;
        }),
      );
      return void res.status(found ? 200 : 404).json(found ? { ok: true, report: found } : { error: 'report not found (it may have expired)' });
    }
    return void res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    console.error('reports failed:', e instanceof Error ? e.message : e);
    return void res.status(502).json({ error: 'reports are unavailable right now' });
  }
}
