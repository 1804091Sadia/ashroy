import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang, LatLon } from './engine/types.ts';
import { distance } from './engine/geo.ts';
import { initialLang, makeT } from './i18n.ts';
import type { UIKey } from './i18n.ts';
import { load, save } from './lib/storage.ts';
import { exitApp, onBackButton, setSystemBars } from './lib/native.ts';
import type { UserPlace } from './lib/location.ts';
import { currentPosition, hasLocationPermission, placeName, rememberPlace, savedPlace } from './lib/location.ts';
import { useArea } from './lib/useArea.ts';
import { usePlan } from './lib/plan.ts';
import { stopSiren } from './lib/siren.ts';
import { Icon, Logo } from './components/Icon.tsx';
import type { IconName } from './components/Icon.tsx';
import { NowView } from './components/NowView.tsx';
import { PrepareView } from './components/PrepareView.tsx';
import { HelpView } from './components/HelpView.tsx';
import { PlaceSheet } from './components/PlaceSheet.tsx';
import { SosSheet } from './components/SosSheet.tsx';

const MapView = lazy(() => import('./components/MapView.tsx').then((m) => ({ default: m.MapView })));

export type Tab = 'now' | 'map' | 'prepare' | 'help';
export type ThemePref = 'system' | 'light' | 'dark';

const TABS: { id: Tab; icon: IconName; label: UIKey }[] = [
  { id: 'now', icon: 'sun', label: 'navNow' },
  { id: 'map', icon: 'map', label: 'navMap' },
  { id: 'prepare', icon: 'package', label: 'navPrepare' },
  { id: 'help', icon: 'phone', label: 'navHelp' },
];

function useDark(theme: ThemePref): boolean {
  const query = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const [sys, setSys] = useState(query);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const on = () => setSys(query());
    mq?.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);
  return theme === 'dark' || (theme === 'system' && sys);
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<ThemePref>(() => load<ThemePref>('ashroy.theme', 'system'));
  const [tab, setTab] = useState<Tab>('now');
  const [place, setPlace] = useState<UserPlace>(savedPlace);
  const [locating, setLocating] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [prepFocus, setPrepFocus] = useState<'plan' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const t = useMemo(() => makeT(lang), [lang]);
  const dark = useDark(theme);
  const area = useArea(place.point);
  const plan = usePlan();

  useEffect(() => {
    save('ashroy.lang', lang);
    document.documentElement.lang = lang;
    document.title = lang === 'bn' ? 'আশ্রয় · দুর্যোগে আপনার পাশে' : 'Ashroy · Disaster help, near you';
  }, [lang]);

  useEffect(() => {
    save('ashroy.theme', theme);
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
  }, [theme]);

  useEffect(() => setSystemBars(dark), [dark]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const applyPoint = useCallback(
    async (point: LatLon, accuracy: number) => {
      const name = await placeName(point, lang);
      const p: UserPlace = { point, name, source: 'gps', accuracy, at: Date.now() };
      setPlace(p);
      rememberPlace(p);
    },
    [lang],
  );

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const { point, accuracy } = await currentPosition();
      await applyPoint(point, accuracy);
      setPlaceOpen(false);
    } catch (e) {
      showToast(t((e as Error)?.message === 'denied' ? 'locDenied' : 'locFail'));
    } finally {
      setLocating(false);
    }
  }, [applyPoint, showToast, t]);

  // Refresh a GPS place quietly on start when permission is already granted.
  useEffect(() => {
    if (place.source !== 'gps') return;
    let alive = true;
    void hasLocationPermission().then(async (ok) => {
      if (!ok || !alive) return;
      try {
        const { point, accuracy } = await currentPosition();
        if (alive && distance(point, place.point) > 500) await applyPoint(point, accuracy);
      } catch {
        /* keep the saved place */
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickPlace = useCallback((p: UserPlace) => {
    setPlace(p);
    rememberPlace(p);
    setPlaceOpen(false);
  }, []);

  const goTab = useCallback((id: Tab) => {
    setTab(id);
    window.scrollTo({ top: 0 });
  }, []);

  const closeSos = useCallback(() => {
    stopSiren();
    setSosOpen(false);
  }, []);

  const live = useRef({ tab, sosOpen, placeOpen, closeSos });
  live.current = { tab, sosOpen, placeOpen, closeSos };

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const tabParam = p.get('tab') as Tab | null;
    if (tabParam && TABS.some((x) => x.id === tabParam)) setTab(tabParam);
    if (p.get('sos') === '1') setSosOpen(true);
    // ?at=lat,lon opens a shared area (e.g. a link from a relative or a volunteer group).
    const at = (p.get('at') ?? '').split(',').map(Number);
    if (at.length === 2 && at.every(Number.isFinite) && Math.abs(at[0]) <= 90 && Math.abs(at[1]) <= 180) {
      const point = { lat: at[0], lon: at[1] };
      const name = p.get('name')?.slice(0, 60);
      if (name) setPlace({ point, name, source: 'chosen', at: Date.now() });
      else void placeName(point, lang).then((n) => setPlace({ point, name: n, source: 'chosen', at: Date.now() }));
    }
    if (tabParam || p.has('sos') || p.has('at')) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  useEffect(() => {
    let off = () => {};
    void onBackButton(() => {
      const s = live.current;
      if (s.sosOpen) s.closeSos();
      else if (s.placeOpen) setPlaceOpen(false);
      else if (s.tab !== 'now') setTab('now');
      else void exitApp();
    }).then((f) => (off = f));
    return () => off();
  }, []);

  const clearFocus = useCallback(() => setFocusId(null), []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => goTab('now')} aria-label={t('appName')}>
            <Logo size={32} />
            <span className="brand-text">
              <strong>{t('appName')}</strong>
              <small>{t('tagline')}</small>
            </span>
          </button>
          <nav className="tabs-desktop" aria-label="Main">
            {TABS.map((x) => (
              <button key={x.id} className={`tab-pill${tab === x.id ? ' active' : ''}`} onClick={() => goTab(x.id)}>
                <Icon name={x.icon} size={18} />
                {t(x.label)}
              </button>
            ))}
          </nav>
          <div className="top-actions">
            <button className="sos-pill" onClick={() => setSosOpen(true)} aria-label={`${t('sos')}: ${t('sosSub')}`}>
              <Icon name="siren" size={18} /> {t('sos')}
            </button>
            <div className="seg" role="group" aria-label={t('language')}>
              <button className={lang === 'bn' ? 'on' : ''} onClick={() => setLang('bn')} lang="bn">
                বাং
              </button>
              <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} lang="en">
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      {!online && (
        <div className="offline-bar" role="status">
          <Icon name="wifiOff" size={16} /> {t('offline')}
        </div>
      )}

      <main className="main">
        {tab === 'now' && (
          <NowView
            t={t}
            lang={lang}
            place={place}
            area={area}
            locating={locating}
            onGps={() => void locate()}
            onChangePlace={() => setPlaceOpen(true)}
            onShowOnMap={(id) => {
              setFocusId(id ?? null);
              goTab('map');
            }}
            onSos={() => setSosOpen(true)}
          />
        )}
        {tab === 'map' && (
          <Suspense
            fallback={
              <div className="empty">
                <span className="spinner" /> {t('loading')}
              </div>
            }
          >
            <MapView t={t} lang={lang} dark={dark} place={place} area={area} focusId={focusId} clearFocus={clearFocus} toast={showToast} />
          </Suspense>
        )}
        {tab === 'prepare' && <PrepareView t={t} lang={lang} plan={plan} focus={prepFocus} />}
        {tab === 'help' && <HelpView t={t} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />}
      </main>

      <nav className="bottom-nav" aria-label="Main">
        {TABS.map((x) => (
          <button key={x.id} className={tab === x.id ? 'active' : ''} onClick={() => goTab(x.id)} aria-current={tab === x.id ? 'page' : undefined}>
            <span className="nav-ico">
              <Icon name={x.icon} size={22} />
            </span>
            <span>{t(x.label)}</span>
          </button>
        ))}
      </nav>

      {placeOpen && <PlaceSheet t={t} lang={lang} locating={locating} onGps={() => void locate()} onPick={pickPlace} onClose={() => setPlaceOpen(false)} />}
      {sosOpen && (
        <SosSheet
          t={t}
          lang={lang}
          place={place}
          contacts={plan.plan.contacts}
          onFix={(point, accuracy) => {
            if (distance(point, place.point) > 300 || place.source !== 'gps') void applyPoint(point, accuracy);
          }}
          onAddContacts={() => {
            closeSos();
            setPrepFocus('plan');
            setTab('prepare');
            window.setTimeout(() => document.getElementById('family-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
          }}
          onClose={closeSos}
          toast={showToast}
        />
      )}

      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
