export type Lang = 'en' | 'bn';

export interface L10n {
  en: string;
  bn: string;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export type Risk = 'calm' | 'watch' | 'warning' | 'danger';

export interface WeatherSummary {
  at: number;
  current: { temp: number; rain: number; wind: number; gust: number; code: number };
  next24: { rain: number; maxGust: number; rainHours: number };
  days: { date: string; rain: number; gust: number; code: number }[];
  rainRisk: Risk;
  windRisk: Risk;
}

export interface FloodSummary {
  at: number;
  /** River discharge (m³/s) for past and forecast days. */
  series: { date: string; q: number; forecast: boolean }[];
  /** Ratio of the forecast peak to the recent (past 7 days) average. */
  ratio: number;
  risk: Risk;
}

export type PlaceKind = 'shelter' | 'hospital' | 'police' | 'fire';

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  nameBn?: string;
  lat: number;
  lon: number;
  phone?: string;
  distance: number;
}

export type ReportType = 'flooded' | 'blocked' | 'rescue' | 'food' | 'medical' | 'shelterOpen' | 'shelterFull' | 'power';

export interface CommunityReport {
  id: string;
  type: ReportType;
  lat: number;
  lon: number;
  note: string;
  at: number;
  confirms: number;
  resolved: number;
  cell: string;
}
