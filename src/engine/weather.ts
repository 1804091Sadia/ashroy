// Turn Open-Meteo forecast and flood (GloFAS) responses into plain risk levels.

import type { FloodSummary, L10n, Risk, WeatherSummary } from './types.ts';

export function forecastUrl(lat: number, lon: number): string {
  const p = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: 'temperature_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code',
    hourly: 'precipitation,wind_gusts_10m',
    daily: 'precipitation_sum,wind_gusts_10m_max,weather_code',
    forecast_days: '3',
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${p}`;
}

export function floodUrl(lat: number, lon: number): string {
  const p = new URLSearchParams({ latitude: lat.toFixed(4), longitude: lon.toFixed(4), daily: 'river_discharge', past_days: '7', forecast_days: '7' });
  return `https://flood-api.open-meteo.com/v1/flood?${p}`;
}

/**
 * Bangladesh Meteorological Department rainfall categories (mm in 24 h):
 * light 1–10, moderate 11–22, moderately heavy 23–43, heavy 44–88, very heavy ≥ 89.
 */
export function rainRisk(mm24: number): Risk {
  if (mm24 >= 89) return 'danger';
  if (mm24 >= 44) return 'warning';
  if (mm24 >= 23) return 'watch';
  return 'calm';
}

/** Wind gust levels (km/h): ≥ 89 severe storm, ≥ 62 storm/gale, ≥ 45 strong wind. */
export function windRisk(gustKmh: number): Risk {
  if (gustKmh >= 89) return 'danger';
  if (gustKmh >= 62) return 'warning';
  if (gustKmh >= 45) return 'watch';
  return 'calm';
}

interface OpenMeteo {
  current?: { temperature_2m?: number; precipitation?: number; wind_speed_10m?: number; wind_gusts_10m?: number; weather_code?: number; time?: string };
  hourly?: { time?: string[]; precipitation?: (number | null)[]; wind_gusts_10m?: (number | null)[] };
  daily?: { time?: string[]; precipitation_sum?: (number | null)[]; wind_gusts_10m_max?: (number | null)[]; weather_code?: (number | null)[] };
}

export function summarizeWeather(j: OpenMeteo, now = Date.now()): WeatherSummary {
  const c = j.current ?? {};
  const times = j.hourly?.time ?? [];
  const pr = j.hourly?.precipitation ?? [];
  const gu = j.hourly?.wind_gusts_10m ?? [];
  // Next 24 hours from the current hour (times are local, ISO without zone).
  const startIdx = Math.max(0, c.time ? times.findIndex((t) => t >= c.time!.slice(0, 13)) : 0);
  let rain = 0;
  let maxGust = 0;
  let rainHours = 0;
  for (let i = startIdx; i < Math.min(times.length, startIdx + 24); i++) {
    const r = pr[i] ?? 0;
    rain += r;
    if (r >= 0.5) rainHours++;
    maxGust = Math.max(maxGust, gu[i] ?? 0);
  }
  const days = (j.daily?.time ?? []).map((date, i) => ({
    date,
    rain: j.daily?.precipitation_sum?.[i] ?? 0,
    gust: j.daily?.wind_gusts_10m_max?.[i] ?? 0,
    code: j.daily?.weather_code?.[i] ?? 0,
  }));
  const worstDayRain = Math.max(rain, ...days.map((d) => d.rain));
  const worstGust = Math.max(maxGust, c.wind_gusts_10m ?? 0, ...days.map((d) => d.gust));
  return {
    at: now,
    current: { temp: c.temperature_2m ?? 0, rain: c.precipitation ?? 0, wind: c.wind_speed_10m ?? 0, gust: c.wind_gusts_10m ?? 0, code: c.weather_code ?? 0 },
    next24: { rain: Math.round(rain * 10) / 10, maxGust: Math.round(maxGust), rainHours },
    days,
    rainRisk: rainRisk(worstDayRain),
    windRisk: windRisk(worstGust),
  };
}

interface FloodApi {
  daily?: { time?: string[]; river_discharge?: (number | null)[] };
}

export function summarizeFlood(j: FloodApi, today: string, now = Date.now()): FloodSummary | null {
  const t = j.daily?.time ?? [];
  const q = j.daily?.river_discharge ?? [];
  const series = t.map((date, i) => ({ date, q: q[i] ?? NaN, forecast: date > today })).filter((x) => Number.isFinite(x.q));
  if (series.length < 4) return null;
  const past = series.filter((x) => !x.forecast).slice(-7);
  const future = series.filter((x) => x.forecast);
  const base = past.reduce((a, x) => a + x.q, 0) / Math.max(1, past.length);
  const peak = Math.max(...future.map((x) => x.q), ...past.slice(-1).map((x) => x.q));
  if (base < 5) return { at: now, series, ratio: 1, risk: 'calm' };
  const ratio = peak / base;
  const risk: Risk = ratio >= 2 ? 'danger' : ratio >= 1.5 ? 'warning' : ratio >= 1.2 ? 'watch' : 'calm';
  return { at: now, series, ratio: Math.round(ratio * 100) / 100, risk };
}

/** WMO weather codes used by Open-Meteo. */
export function weatherText(code: number): L10n {
  if (code === 0) return { en: 'Clear sky', bn: 'পরিষ্কার আকাশ' };
  if (code <= 3) return { en: 'Partly cloudy', bn: 'আংশিক মেঘলা' };
  if (code === 45 || code === 48) return { en: 'Fog', bn: 'কুয়াশা' };
  if (code >= 51 && code <= 57) return { en: 'Drizzle', bn: 'গুঁড়ি গুঁড়ি বৃষ্টি' };
  if (code >= 61 && code <= 65) return { en: code === 65 ? 'Heavy rain' : 'Rain', bn: code === 65 ? 'ভারী বৃষ্টি' : 'বৃষ্টি' };
  if (code >= 80 && code <= 82) return { en: code === 82 ? 'Violent rain showers' : 'Rain showers', bn: code === 82 ? 'প্রবল বর্ষণ' : 'থেমে থেমে বৃষ্টি' };
  if (code >= 95) return { en: 'Thunderstorm', bn: 'বজ্রঝড়' };
  if (code >= 66 && code <= 77) return { en: 'Cold precipitation', bn: 'ঠান্ডা বৃষ্টি' };
  return { en: 'Cloudy', bn: 'মেঘলা' };
}

export const RISK_TEXT: Record<Risk, L10n> = {
  calm: { en: 'No warning', bn: 'সতর্কতা নেই' },
  watch: { en: 'Stay alert', bn: 'সতর্ক থাকুন' },
  warning: { en: 'Warning', bn: 'সতর্কবার্তা' },
  danger: { en: 'Danger', bn: 'বিপদ' },
};

export function worst(...r: Risk[]): Risk {
  const order: Risk[] = ['calm', 'watch', 'warning', 'danger'];
  return r.reduce((a, b) => (order.indexOf(b) > order.indexOf(a) ? b : a), 'calm');
}
