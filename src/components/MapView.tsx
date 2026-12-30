import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CommunityReport, Lang, LatLon, Place, PlaceKind, ReportType } from '../engine/types.ts';
import { REPORT_TYPES } from '../engine/reports.ts';
import { bearing, direction, distance, formatDistance } from '../engine/geo.ts';
import { directionsUrl } from '../engine/places.ts';
import type { T, UIKey } from '../i18n.ts';
import { agoText, digits, pick } from '../i18n.ts';
import type { UserPlace } from '../lib/location.ts';
import type { Area } from '../lib/useArea.ts';
import { addReport, getPlaces, getReports, voteReport } from '../lib/data.ts';
import { load, save } from '../lib/storage.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import { placeTitle } from './NowView.tsx';
import { ReportSheet } from './ReportSheet.tsx';

type Filter = 'shelter' | 'hospital' | 'safety' | 'reports';
type Selected = { kind: 'place'; place: Place } | { kind: 'report'; report: CommunityReport } | null;

interface Props {
  t: T;
  lang: Lang;
  dark: boolean;
  place: UserPlace;
  area: Area;
  focusId: string | null;
  clearFocus: () => void;
  toast: (msg: string) => void;
}

const FILTERS: { id: Filter; label: UIKey; icon: IconName }[] = [
  { id: 'reports', label: 'fReports', icon: 'flag' },
  { id: 'shelter', label: 'fShelter', icon: 'home' },
  { id: 'hospital', label: 'fHospital', icon: 'heart' },
  { id: 'safety', label: 'fSafety', icon: 'shield' },
];

const KIND_FILTER: Record<PlaceKind, Filter> = { shelter: 'shelter', hospital: 'hospital', police: 'safety', fire: 'safety' };
const KIND_LABEL: Record<PlaceKind, UIKey> = { shelter: 'placeKindShelter', hospital: 'placeKindHospital', police: 'placeKindPolice', fire: 'placeKindFire' };
const KIND_ICON: Record<PlaceKind, IconName> = { shelter: 'home', hospital: 'heart', police: 'shield', fire: 'flame' };

// Small inline glyphs for map pins (Leaflet needs HTML strings, not React).
const GLYPH: Record<string, string> = {
  shelter: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  hospital: '<path d="M12 6v12M6 12h12" stroke-width="3"/>',
  police: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3z"/>',
  fire: '<path d="M12 3c1 3.6 5 5.6 5 10.2a5 5 0 0 1-10 0c0-2.5 1.3-3.8 2.5-5C10.7 7 12 6 12 3z"/>',
  report: '<path d="M12 7v6"/><path d="M12 17h.01" stroke-width="3"/>',
};
const svg = (g: string) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g}</svg>`;

function placeIcon(kind: PlaceKind, active: boolean): L.DivIcon {
  return L.divIcon({ className: '', html: `<div class="pin pin-${kind}${active ? ' pin-active' : ''}"><span>${svg(GLYPH[kind])}</span></div>`, iconSize: [32, 32], iconAnchor: [16, 30] });
}

export function reportTone(type: ReportType): 'urgent' | 'good' | 'info' {
  if (REPORT_TYPES.find((r) => r.id === type)?.urgent) return 'urgent';
  return type === 'shelterOpen' ? 'good' : 'info';
}

function reportIcon(r: CommunityReport, active: boolean): L.DivIcon {
  return L.divIcon({ className: '', html: `<div class="rpin rpin-${reportTone(r.type)}${active ? ' pin-active' : ''}">${svg(GLYPH.report)}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
}

// Humanitarian OpenStreetMap style (made for disaster response), with the standard OSM tiles as a fallback.
const TILE_SOURCES = [
  {
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    subdomains: 'abc',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, style <a href="https://www.hotosm.org/" target="_blank" rel="noopener">HOT</a>, hosted by <a href="https://openstreetmap.fr/" target="_blank" rel="noopener">OSM France</a>',
  },
  {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: 'abc',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  },
];

const VOTED = 'ashroy.voted';

export function MapView({ t, lang, dark, place, area, focusId, clearFocus, toast }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const userLayer = useRef<L.LayerGroup | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const [filters, setFilters] = useState<Set<Filter>>(() => new Set(FILTERS.map((f) => f.id)));
  const [selected, setSelected] = useState<Selected>(null);
  const [picking, setPicking] = useState(false);
  const [reportAt, setReportAt] = useState<LatLon | null>(null);
  const [voted, setVoted] = useState<string[]>(() => load<string[]>(VOTED, []));
  // Data for another area the user panned to ("Search this area").
  const [other, setOther] = useState<{ center: LatLon; places: Place[] | null; reports: CommunityReport[] | null; enabled: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const [moved, setMoved] = useState(false);
  const origin = useRef<LatLon>(place.point);

  const places = other ? other.places : (area.places?.data ?? null);
  const reports = other ? other.reports : (area.reports?.reports ?? null);
  const reportsEnabled = other ? other.enabled : Boolean(area.reports?.enabled);

  // ---- create the map once
  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, center: [place.point.lat, place.point.lon], zoom: place.source === 'default' ? 12 : 14, minZoom: 5, maxZoom: 18 });
    m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    L.control.zoom({ position: 'bottomright', zoomInTitle: '+', zoomOutTitle: '−' }).addTo(m);
    userLayer.current = L.layerGroup().addTo(m);
    markerLayer.current = L.layerGroup().addTo(m);
    m.on('click', () => setSelected(null));
    m.on('moveend', () => {
      const c = m.getCenter();
      setMoved(distance({ lat: c.lat, lon: c.lng }, origin.current) > 8000);
    });
    map.current = m;
    const id = window.setTimeout(() => m.invalidateSize(), 50);
    return () => {
      window.clearTimeout(id);
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- base map, switching to the fallback server if the first one keeps failing
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let source = 0;
    let errors = 0;
    const add = () => {
      const src = TILE_SOURCES[source];
      tiles.current?.remove();
      const layer = L.tileLayer(src.url, { attribution: src.attribution, subdomains: src.subdomains, maxZoom: 19 });
      layer.on('tileerror', () => {
        if (++errors >= 6 && source < TILE_SOURCES.length - 1) {
          source++;
          errors = 0;
          add();
        }
      });
      layer.on('tileload', () => {
        errors = Math.max(0, errors - 1);
      });
      tiles.current = layer.addTo(m);
    };
    add();
    return () => {
      tiles.current?.remove();
      tiles.current = null;
    };
  }, []);

  // ---- the user's position
  useEffect(() => {
    const g = userLayer.current;
    const m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    const ll: L.LatLngExpression = [place.point.lat, place.point.lon];
    if (place.accuracy && place.accuracy > 30 && place.accuracy < 5000) L.circle(ll, { radius: place.accuracy, className: 'acc-circle', interactive: false }).addTo(g);
    L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(g);
    origin.current = place.point;
    setOther(null);
    setMoved(false);
    m.setView(ll, Math.max(m.getZoom(), place.source === 'default' ? 12 : 14));
  }, [place]);

  // ---- markers
  const visiblePlaces = useMemo(() => (places ?? []).filter((p) => filters.has(KIND_FILTER[p.kind])), [places, filters]);
  const visibleReports = useMemo(() => (filters.has('reports') ? (reports ?? []) : []), [reports, filters]);

  useEffect(() => {
    const g = markerLayer.current;
    if (!g) return;
    g.clearLayers();
    for (const p of visiblePlaces) {
      const active = selected?.kind === 'place' && selected.place.id === p.id;
      L.marker([p.lat, p.lon], { icon: placeIcon(p.kind, active), title: placeTitle(p, lang), alt: placeTitle(p, lang), zIndexOffset: active ? 900 : 0, riseOnHover: true })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected({ kind: 'place', place: p });
        })
        .addTo(g);
    }
    for (const r of visibleReports) {
      const active = selected?.kind === 'report' && selected.report.id === r.id;
      L.marker([r.lat, r.lon], { icon: reportIcon(r, active), title: pick(REPORT_TYPES.find((x) => x.id === r.type)!.label, lang), zIndexOffset: active ? 950 : 500 })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelected({ kind: 'report', report: r });
        })
        .addTo(g);
    }
  }, [visiblePlaces, visibleReports, selected, lang]);

  // ---- arrive from "Show on map"
  useEffect(() => {
    if (!focusId || !places) return;
    const p = places.find((x) => x.id === focusId);
    if (p) {
      setSelected({ kind: 'place', place: p });
      map.current?.flyTo([p.lat, p.lon], 15, { duration: 0.6 });
    }
    clearFocus();
  }, [focusId, places, clearFocus]);

  const flyTo = useCallback((ll: LatLon, sel: Selected) => {
    setSelected(sel);
    map.current?.flyTo([ll.lat, ll.lon], Math.max(map.current.getZoom(), 15), { duration: 0.6 });
    el.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const searchHere = async () => {
    const m = map.current;
    if (!m) return;
    const c = m.getCenter();
    const center = { lat: c.lat, lon: c.lng };
    setSearching(true);
    const [pl, rp] = await Promise.all([getPlaces(center), getReports(center)]);
    setOther({ center, places: pl.data, reports: rp.reports, enabled: rp.enabled });
    origin.current = center;
    setMoved(false);
    setSearching(false);
    setSelected(null);
  };

  const toggle = (f: Filter) =>
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const startPick = () => {
    setSelected(null);
    setPicking(true);
    el.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const confirmPick = () => {
    const c = map.current?.getCenter();
    if (!c) return;
    setPicking(false);
    setReportAt({ lat: c.lat, lon: c.lng });
  };

  const post = async (type: ReportType, note: string): Promise<boolean> => {
    if (!reportAt) return false;
    const r = await addReport(type, reportAt, note);
    if (r === 'limit') {
      toast(t('reportLimit'));
      return false;
    }
    if (r === 'fail') {
      toast(t('reportFail'));
      return false;
    }
    if (other) setOther({ ...other, reports: [r, ...(other.reports ?? [])] });
    else area.upsertReport(r);
    setFilters((prev) => new Set(prev).add('reports'));
    setReportAt(null);
    setSelected({ kind: 'report', report: r });
    toast(t('reportThanks'));
    return true;
  };

  const vote = async (r: CommunityReport, action: 'confirm' | 'resolve') => {
    if (voted.includes(r.id)) return;
    const next = [...voted, r.id].slice(-300);
    setVoted(next);
    save(VOTED, next);
    const ok = await voteReport(r, action);
    if (!ok) return toast(t('reportFail'));
    const updated = { ...r, confirms: r.confirms + (action === 'confirm' ? 1 : 0), resolved: r.resolved + (action === 'resolve' ? 1 : 0) };
    if (other) setOther({ ...other, reports: (other.reports ?? []).map((x) => (x.id === r.id ? updated : x)) });
    else area.upsertReport(updated);
    setSelected({ kind: 'report', report: updated });
    toast(t('voted'));
  };

  const listPlaces = visiblePlaces
    .map((p) => ({ p, d: distance(place.point, p) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 40);

  return (
    <div className="stack map-page">
      <section className="section-head">
        <h1>{t('mapTitle')}</h1>
      </section>

      <div className="chips filter-chips" role="group" aria-label={t('mapTitle')}>
        {FILTERS.map((f) => (
          <button key={f.id} className={`chip${filters.has(f.id) ? ' on' : ''}`} aria-pressed={filters.has(f.id)} onClick={() => toggle(f.id)}>
            <Icon name={f.icon} size={15} /> {t(f.label)}
            {f.id === 'reports' && reports && reports.length > 0 && <span className="chip-count">{digits(reports.length, lang)}</span>}
          </button>
        ))}
      </div>

      <div className={`map-wrap${picking ? ' picking' : ''}${dark ? ' map-dark' : ''}`}>
        <div ref={el} className="map" aria-label={t('mapTitle')} role="region" />
        {picking && (
          <>
            <div className="crosshair" aria-hidden="true">
              <div className="pin pin-report-new">
                <span>{<Icon name="flag" size={16} />}</span>
              </div>
            </div>
            <div className="pick-bar">
              <p>{t('pickHint')}</p>
              <div className="row">
                <button className="btn btn-ghost btn-sm" onClick={() => setPicking(false)}>
                  {t('cancel')}
                </button>
                <button className="btn btn-primary btn-sm" onClick={confirmPick}>
                  {t('next')} <Icon name="chevronRight" size={16} />
                </button>
              </div>
            </div>
          </>
        )}
        {!picking && moved && (
          <button className="map-float map-search" onClick={() => void searchHere()} disabled={searching}>
            {searching ? <span className="spinner" /> : <Icon name="search" size={16} />} {t('searchHere')}
          </button>
        )}
        {!picking && (
          <button
            className="map-float map-locate"
            onClick={() => map.current?.flyTo([place.point.lat, place.point.lon], Math.max(map.current.getZoom(), 14), { duration: 0.6 })}
            aria-label={t('myLocation')}
            title={t('myLocation')}
          >
            <Icon name="target" size={20} />
          </button>
        )}
        {!picking && (
          <button className="map-float map-report" onClick={startPick} disabled={!reportsEnabled} title={reportsEnabled ? t('reportHere') : t('reportsOff')}>
            <Icon name="plus" size={18} /> {t('reportHere')}
          </button>
        )}
        {!places && !other && (
          <div className="map-loading" role="status">
            <span className="spinner" /> {t('loadingPlaces')}
          </div>
        )}
      </div>

      {selected?.kind === 'place' && <PlaceCard t={t} lang={lang} p={selected.place} from={place.point} onClose={() => setSelected(null)} />}
      {selected?.kind === 'report' && <ReportCard t={t} lang={lang} r={selected.report} from={place.point} voted={voted.includes(selected.report.id)} onVote={vote} onClose={() => setSelected(null)} />}

      {!reportsEnabled && area.reports && <p className="muted small">{t('reportsOff')}</p>}

      {visibleReports.length > 0 && (
        <section className="card">
          <h2 className="card-title">
            <Icon name="flag" size={18} /> {t('reportsNear')}
          </h2>
          <ul className="list">
            {visibleReports.slice(0, 30).map((r) => {
              const rt = REPORT_TYPES.find((x) => x.id === r.type)!;
              return (
                <li key={r.id}>
                  <button className="list-item" onClick={() => flyTo(r, { kind: 'report', report: r })}>
                    <span className={`rdot rdot-${reportTone(r.type)}`} />
                    <span className="grow">
                      <strong>{pick(rt.label, lang)}</strong>
                      {r.note && <span className="list-note">{r.note}</span>}
                      <span className="muted small">
                        {agoText(t, r.at)} · {formatDistance(distance(place.point, r), lang)}
                        {r.confirms > 0 ? ` · ${t('confirmsN', { n: r.confirms })}` : ''}
                      </span>
                    </span>
                    <Icon name="chevronRight" size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="card-title">
          <Icon name="list" size={18} /> {t('listTitle')}
        </h2>
        {places && listPlaces.length === 0 && <p className="muted small">{t('nothingNear')}</p>}
        <ul className="list">
          {listPlaces.map(({ p, d }) => (
            <li key={p.id}>
              <button className="list-item" onClick={() => flyTo(p, { kind: 'place', place: p })}>
                <span className={`near-ico kind-${p.kind}`}>
                  <Icon name={KIND_ICON[p.kind]} size={18} />
                </span>
                <span className="grow">
                  <strong>{placeTitle(p, lang)}</strong>
                  <span className="muted small">
                    {t(KIND_LABEL[p.kind])} · {formatDistance(d, lang)} {pick(direction(bearing(place.point, p)), lang)}
                  </span>
                </span>
                <Icon name="chevronRight" size={18} />
              </button>
            </li>
          ))}
        </ul>
        <p className="fine">{t('osmCredit')}</p>
      </section>

      {reportAt && <ReportSheet t={t} lang={lang} at={reportAt} onPost={post} onClose={() => setReportAt(null)} />}
    </div>
  );
}

function PlaceCard({ t, lang, p, from, onClose }: { t: T; lang: Lang; p: Place; from: LatLon; onClose: () => void }) {
  const d = distance(from, p);
  return (
    <section className="card sel-card rise">
      <div className="sel-head">
        <span className={`near-ico kind-${p.kind}`}>
          <Icon name={KIND_ICON[p.kind]} size={20} />
        </span>
        <div className="grow">
          <small className="muted">{t(KIND_LABEL[p.kind])}</small>
          <h3>{placeTitle(p, lang)}</h3>
          {lang === 'bn' && p.nameBn && p.nameBn !== p.name && <span className="muted small">{p.name}</span>}
          <span className="muted small">
            {formatDistance(d, lang)} {pick(direction(bearing(from, p)), lang)} {t('away')}
          </span>
        </div>
        <button className="icon-btn plain" onClick={onClose} aria-label={t('close')}>
          <Icon name="x" size={20} />
        </button>
      </div>
      <div className="row">
        <a className="btn btn-primary" href={directionsUrl(p)} target="_blank" rel="noopener noreferrer">
          <Icon name="navigation" size={18} /> {t('directions')}
        </a>
        {p.phone && (
          <a className="btn btn-secondary" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>
            <Icon name="phone" size={18} /> {t('call')}
          </a>
        )}
      </div>
    </section>
  );
}

function ReportCard({ t, lang, r, from, voted, onVote, onClose }: { t: T; lang: Lang; r: CommunityReport; from: LatLon; voted: boolean; onVote: (r: CommunityReport, a: 'confirm' | 'resolve') => void; onClose: () => void }) {
  const rt = REPORT_TYPES.find((x) => x.id === r.type)!;
  return (
    <section className={`card sel-card rise tone-${reportTone(r.type)}`}>
      <div className="sel-head">
        <span className={`rdot rdot-${reportTone(r.type)} rdot-lg`} />
        <div className="grow">
          <small className="muted">{t('communityReport')}</small>
          <h3>{pick(rt.label, lang)}</h3>
          {r.note && <p className="sel-note">“{r.note}”</p>}
          <span className="muted small">
            {agoText(t, r.at)} · {formatDistance(distance(from, r), lang)} {t('away')}
            {r.confirms > 0 ? ` · ${t('confirmsN', { n: r.confirms })}` : ''}
          </span>
        </div>
        <button className="icon-btn plain" onClick={onClose} aria-label={t('close')}>
          <Icon name="x" size={20} />
        </button>
      </div>
      {voted ? (
        <p className="muted small">
          <Icon name="check" size={14} /> {t('voted')}
        </p>
      ) : (
        <div className="row">
          <button className="btn btn-secondary" onClick={() => onVote(r, 'confirm')}>
            <Icon name="thumbsUp" size={18} /> {t('confirm')}
          </button>
          <button className="btn btn-ghost" onClick={() => onVote(r, 'resolve')}>
            <Icon name="checkCircle" size={18} /> {t('resolve')}
          </button>
        </div>
      )}
      <p className="fine">{t('unverified')}</p>
    </section>
  );
}
