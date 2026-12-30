import type { FloodSummary, Lang, Place, Risk, WeatherSummary } from '../engine/types.ts';
import { ALERT_LEVEL_TEXT, ALERT_TYPE_TEXT } from '../engine/alerts.ts';
import type { DisasterAlert } from '../engine/alerts.ts';
import { RISK_TEXT, weatherText } from '../engine/weather.ts';
import { bearing, direction, distance, formatDistance } from '../engine/geo.ts';
import { directionsUrl } from '../engine/places.ts';
import type { T, UIKey } from '../i18n.ts';
import { agoText, digits, pick } from '../i18n.ts';
import type { UserPlace } from '../lib/location.ts';
import type { Area } from '../lib/useArea.ts';
import { alertRisk, overallRisk } from '../lib/useArea.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './Icon.tsx';

interface Props {
  t: T;
  lang: Lang;
  place: UserPlace;
  area: Area;
  locating: boolean;
  onGps: () => void;
  onChangePlace: () => void;
  onShowOnMap: (placeId?: string) => void;
  onSos: () => void;
}

const RISK_KEYS: Record<Risk, { title: UIKey; sub: UIKey; icon: IconName }> = {
  calm: { title: 'riskCalm', sub: 'riskCalmSub', icon: 'checkCircle' },
  watch: { title: 'riskWatch', sub: 'riskWatchSub', icon: 'info' },
  warning: { title: 'riskWarning', sub: 'riskWarningSub', icon: 'alert' },
  danger: { title: 'riskDanger', sub: 'riskDangerSub', icon: 'octagon' },
};

export function weatherIcon(code: number): IconName {
  if (code >= 95) return 'zap';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code === 45 || code === 48) return 'layers';
  if (code <= 1) return 'sun';
  return 'cloud';
}

export function placeLabel(p: UserPlace, lang: Lang): string {
  return p.source === 'default' ? (lang === 'bn' ? 'ঢাকা' : 'Dhaka') : p.name;
}

const UNNAMED: Record<Place['kind'], { en: string; bn: string }> = {
  shelter: { en: 'Shelter / assembly point', bn: 'আশ্রয়স্থল / জমায়েতের স্থান' },
  hospital: { en: 'Hospital', bn: 'হাসপাতাল' },
  police: { en: 'Police', bn: 'পুলিশ' },
  fire: { en: 'Fire service', bn: 'ফায়ার সার্ভিস' },
};

export function placeTitle(p: Place, lang: Lang): string {
  return (lang === 'bn' && p.nameBn) || p.name || UNNAMED[p.kind][lang];
}

export function NowView({ t, lang, place, area, locating, onGps, onChangePlace, onShowOnMap, onSos }: Props) {
  const w = area.weather?.data ?? null;
  const f = area.flood?.data ?? null;
  const alerts = area.alerts?.data ?? [];
  const risk = overallRisk(area);
  const ready = Boolean(area.weather);
  const stale = Boolean(area.weather?.stale);
  const R = RISK_KEYS[risk];

  const reasons: { icon: IconName; text: string; risk: Risk }[] = [];
  if (w && w.rainRisk !== 'calm') reasons.push({ icon: 'rain', risk: w.rainRisk, text: t('whyRain', { v: Math.round(w.next24.rain), l: pick(RISK_TEXT[w.rainRisk], lang) }) });
  if (w && w.windRisk !== 'calm') reasons.push({ icon: 'wind', risk: w.windRisk, text: t('whyWind', { v: Math.round(w.next24.maxGust), l: pick(RISK_TEXT[w.windRisk], lang) }) });
  if (f && f.risk !== 'calm') reasons.push({ icon: 'droplet', risk: f.risk, text: t('whyRiver', { v: digits(f.ratio.toFixed(1), lang) }) });
  for (const a of alerts) {
    const r = alertRisk(a);
    if (r !== 'calm') reasons.push({ icon: a.type === 'TC' ? 'wind' : a.type === 'FL' ? 'droplet' : 'alert', risk: r, text: `${pick(ALERT_TYPE_TEXT[a.type], lang)}: ${a.name}` });
  }

  return (
    <div className="stack">
      <section className="locbar">
        <button className="locbar-main" onClick={onChangePlace} aria-label={`${t('yourArea')}: ${placeLabel(place, lang)}. ${t('change')}`}>
          <Icon name="mapPin" size={20} />
          <span className="locbar-text">
            <small>{t('yourArea')}</small>
            <strong>{placeLabel(place, lang)}</strong>
          </span>
          <span className="locbar-change">
            {t('change')} <Icon name="chevronDown" size={16} />
          </span>
        </button>
        <button className="icon-btn" onClick={onGps} disabled={locating} aria-label={t('useGps')} title={t('useGps')}>
          {locating ? <span className="spinner" /> : <Icon name="navigation" size={20} />}
        </button>
      </section>

      {place.source === 'default' && (
        <div className="card card-soft hint">
          <p>{t('defaultArea')}</p>
          <button className="btn btn-primary" onClick={onGps} disabled={locating}>
            {locating ? <span className="spinner" /> : <Icon name="navigation" size={18} />} {locating ? t('locating') : t('useGps')}
          </button>
        </div>
      )}

      <section className={`risk-card risk-${ready ? risk : 'loading'}`} aria-live="polite">
        <div className="risk-top">
          <span className="risk-icon">
            <Icon name={ready ? R.icon : 'sun'} size={28} />
          </span>
          <div className="grow">
            <small className="risk-kicker">{t('statusTitle')}</small>
            <h1>{ready ? t(R.title) : t('loading')}</h1>
          </div>
          <button className="icon-btn plain" onClick={area.refresh} disabled={area.loading} aria-label={t('refresh')} title={t('refresh')}>
            {area.loading ? <span className="spinner" /> : <Icon name="rotate" size={20} />}
          </button>
        </div>
        {ready && <p className="risk-sub">{t(R.sub)}</p>}
        {reasons.length > 0 && (
          <ul className="reasons">
            {reasons.map((r, i) => (
              <li key={i} className={`reason reason-${r.risk}`}>
                <Icon name={r.icon} size={16} /> <span>{r.text}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="risk-meta">
          {stale && (
            <span>
              <Icon name="wifiOff" size={14} /> {t('offlineData')}
            </span>
          )}
          {area.weather && area.weather.at > 0 && <span>{t('updated', { t: agoText(t, area.weather.at) })}</span>}
        </div>
      </section>

      <div className="quick">
        <a className="quick-btn quick-danger" href="tel:999">
          <Icon name="phone" size={22} />
          <span>{t('sosCall')}</span>
        </a>
        <button className="quick-btn" onClick={onSos}>
          <Icon name="share" size={22} />
          <span>{t('sosShare')}</span>
        </button>
        <button className="quick-btn" onClick={() => onShowOnMap()}>
          <Icon name="map" size={22} />
          <span>{t('fShelter')}</span>
        </button>
      </div>

      {alerts.length > 0 && <AlertsCard t={t} lang={lang} alerts={alerts} />}

      {ready && !w && (
        <div className="card">
          <p className="muted">{t('loadFail')}</p>
          <button className="btn btn-secondary" onClick={area.refresh}>
            <Icon name="rotate" size={18} /> {t('retry')}
          </button>
        </div>
      )}

      {w && <WeatherCard t={t} lang={lang} w={w} />}
      <RiverCard t={t} lang={lang} f={f} loaded={Boolean(area.flood)} />
      <NearbyCard t={t} lang={lang} place={place} places={area.places?.data ?? null} loaded={Boolean(area.places)} onShowOnMap={onShowOnMap} />

      <p className="fine official">
        <Icon name="info" size={14} /> {t('officialNote')}
      </p>
    </div>
  );
}

function AlertsCard({ t, lang, alerts }: { t: T; lang: Lang; alerts: DisasterAlert[] }) {
  return (
    <section className="card">
      <h2 className="card-title">
        <Icon name="globe" size={18} /> {t('alertsTitle')}
      </h2>
      <p className="muted small">{t('alertsSub')}</p>
      <ul className="alert-list">
        {alerts.map((a) => (
          <li key={a.id} className={`alert-item lvl-${a.level}`}>
            <span className="alert-badge">{pick(ALERT_TYPE_TEXT[a.type], lang)}</span>
            <div className="grow">
              <strong>{a.name}</strong>
              <span className="muted small">
                {pick(ALERT_LEVEL_TEXT[a.level], lang)} · {a.affectsBangladesh ? t('affectsBd') : `${formatDistance(a.distance, lang)} ${t('away')}`}
                {a.severity && !/^magnitude 0/i.test(a.severity) ? ` · ${a.severity}` : ''}
              </span>
            </div>
            <a className="icon-btn plain" href={a.url} target="_blank" rel="noopener noreferrer" aria-label={t('alertDetails')} title={t('alertDetails')}>
              <Icon name="external" size={18} />
            </a>
          </li>
        ))}
      </ul>
      <p className="fine">{t('gdacsCredit')}</p>
    </section>
  );
}

function dayLabel(iso: string, i: number, t: T, lang: Lang): string {
  if (i === 0) return t('today');
  if (i === 1) return t('tomorrow');
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(`${iso}T12:00:00+06:00`));
}

function WeatherCard({ t, lang, w }: { t: T; lang: Lang; w: WeatherSummary }) {
  return (
    <section className="card">
      <div className="stat-grid">
        <div className="stat">
          <Icon name={weatherIcon(w.current.code)} size={22} />
          <strong>{digits(Math.round(w.current.temp), lang)}°</strong>
          <span>{pick(weatherText(w.current.code), lang)}</span>
        </div>
        <div className={`stat stat-${w.rainRisk}`}>
          <Icon name="rain" size={22} />
          <strong>
            {digits(Math.round(w.next24.rain), lang)} <small>{lang === 'bn' ? 'মিমি' : 'mm'}</small>
          </strong>
          <span>{t('rainNext24')}</span>
        </div>
        <div className={`stat stat-${w.windRisk}`}>
          <Icon name="wind" size={22} />
          <strong>
            {digits(Math.round(w.next24.maxGust), lang)} <small>{lang === 'bn' ? 'কিমি/ঘ' : 'km/h'}</small>
          </strong>
          <span>{t('maxGust')}</span>
        </div>
      </div>
      <h3 className="label">{t('next3')}</h3>
      <div className="days">
        {w.days.slice(0, 3).map((d, i) => (
          <div className="day" key={d.date}>
            <span className="day-name">{dayLabel(d.date, i, t, lang)}</span>
            <Icon name={weatherIcon(d.code)} size={22} />
            <span className="day-rain">
              <Icon name="droplet" size={12} /> {digits(Math.round(d.rain), lang)} {lang === 'bn' ? 'মিমি' : 'mm'}
            </span>
            <span className="day-wind">
              <Icon name="wind" size={12} /> {digits(Math.round(d.gust), lang)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RiverCard({ t, lang, f, loaded }: { t: T; lang: Lang; f: FloodSummary | null; loaded: boolean }) {
  if (!loaded) return null;
  if (!f || f.series.length < 3) {
    return (
      <section className="card">
        <h2 className="card-title">
          <Icon name="droplet" size={18} /> {t('riverTitle')}
        </h2>
        <p className="muted small">{t('riverNone')}</p>
      </section>
    );
  }
  const W = 320;
  const H = 72;
  const qs = f.series.map((s) => s.q);
  const min = Math.min(...qs);
  const max = Math.max(...qs);
  const span = max - min || 1;
  const x = (i: number) => (i / (f.series.length - 1)) * W;
  const y = (q: number) => H - 6 - ((q - min) / span) * (H - 14);
  const firstF = f.series.findIndex((s) => s.forecast);
  const pts = f.series.map((s, i) => `${x(i).toFixed(1)},${y(s.q).toFixed(1)}`);
  const past = firstF > 0 ? pts.slice(0, firstF + 1) : pts;
  const fut = firstF >= 0 ? pts.slice(Math.max(0, firstF)) : [];
  return (
    <section className="card">
      <h2 className="card-title">
        <Icon name="droplet" size={18} /> {t('riverTitle')}
        <span className={`badge badge-${f.risk}`}>{pick(RISK_TEXT[f.risk], lang)}</span>
      </h2>
      <p className="muted small">
        {t('riverSub')} <strong>{digits(f.ratio.toFixed(1), lang)}×</strong>
      </p>
      <svg className={`spark spark-${f.risk}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('riverTitle')} preserveAspectRatio="none">
        <polyline className="spark-past" points={past.join(' ')} />
        {fut.length > 1 && <polyline className="spark-future" points={fut.join(' ')} />}
        {firstF > 0 && <line className="spark-today" x1={x(firstF)} x2={x(firstF)} y1={0} y2={H} />}
      </svg>
      <div className="spark-legend">
        <span>{t('lastWeek')}</span>
        <span>{t('today')}</span>
        <span>{t('forecast')}</span>
      </div>
    </section>
  );
}

function NearbyCard({ t, lang, place, places, loaded, onShowOnMap }: { t: T; lang: Lang; place: UserPlace; places: Place[] | null; loaded: boolean; onShowOnMap: (id?: string) => void }) {
  const shelter = places?.find((p) => p.kind === 'shelter');
  const hospital = places?.find((p) => p.kind === 'hospital');
  const row = (p: Place, label: UIKey, icon: IconName) => {
    const d = distance(place.point, p);
    return (
      <div className="near-row" key={p.id}>
        <span className={`near-ico kind-${p.kind}`}>
          <Icon name={icon} size={20} />
        </span>
        <div className="grow">
          <small className="muted">{t(label)}</small>
          <strong>{placeTitle(p, lang)}</strong>
          <span className="muted small">
            {formatDistance(d, lang)} {pick(direction(bearing(place.point, p)), lang)}
          </span>
        </div>
        <div className="near-actions">
          <a className="btn btn-primary btn-sm" href={directionsUrl(p)} target="_blank" rel="noopener noreferrer">
            <Icon name="navigation" size={16} /> {t('directions')}
          </a>
          <button className="btn btn-ghost btn-sm" onClick={() => onShowOnMap(p.id)}>
            <Icon name="map" size={16} /> {t('navMap')}
          </button>
        </div>
      </div>
    );
  };
  return (
    <section className="card">
      <h2 className="card-title">
        <Icon name="home" size={18} /> {t('nearestShelter')}
      </h2>
      {!loaded && (
        <p className="muted small">
          <span className="spinner" /> {t('loadingPlaces')}
        </p>
      )}
      {loaded && !shelter && <p className="muted small">{t('noShelter')}</p>}
      {shelter && row(shelter, 'placeKindShelter', 'home')}
      {hospital && row(hospital, 'placeKindHospital', 'heart')}
    </section>
  );
}
