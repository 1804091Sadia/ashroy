// Shared rules for community reports (used by the app and the API).

import type { L10n, ReportType } from './types.ts';

export const REPORT_TYPES: { id: ReportType; label: L10n; urgent?: boolean }[] = [
  { id: 'rescue', label: { en: 'People need rescue', bn: 'উদ্ধার প্রয়োজন' }, urgent: true },
  { id: 'medical', label: { en: 'Medical help needed', bn: 'চিকিৎসা সহায়তা প্রয়োজন' }, urgent: true },
  { id: 'food', label: { en: 'Food or water needed', bn: 'খাবার বা পানি প্রয়োজন' }, urgent: true },
  { id: 'flooded', label: { en: 'Road flooded', bn: 'রাস্তা পানিতে ডুবে গেছে' } },
  { id: 'blocked', label: { en: 'Road blocked (tree, landslide)', bn: 'রাস্তা বন্ধ (গাছ, পাহাড়ধস)' } },
  { id: 'shelterOpen', label: { en: 'Shelter open — space available', bn: 'আশ্রয়কেন্দ্র খোলা — জায়গা আছে' } },
  { id: 'shelterFull', label: { en: 'Shelter full', bn: 'আশ্রয়কেন্দ্র পূর্ণ' } },
  { id: 'power', label: { en: 'Power outage', bn: 'বিদ্যুৎ নেই' } },
];

export const REPORT_IDS = REPORT_TYPES.map((r) => r.id);

/** Reports disappear after 48 hours. */
export const REPORT_TTL_MS = 48 * 3600 * 1000;

/**
 * Notes are public: strip phone numbers, links and e-mails so the map can't be
 * used to spread scam numbers, and keep them short.
 */
export function sanitizeNote(note: string): string {
  return note
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '')
    .replace(/[+০-৯\d][০-৯\d\s-]{6,}[০-৯\d]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export function validPoint(lat: unknown, lon: unknown): lat is number {
  return typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** ~11 m precision is enough to find a road or house and avoids fake accuracy. */
export const roundCoord = (v: number) => Math.round(v * 1e4) / 1e4;
