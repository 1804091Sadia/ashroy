import { useState } from 'react';
import type { Lang } from '../engine/types.ts';
import type { T } from '../i18n.ts';
import type { SearchHit, UserPlace } from '../lib/location.ts';
import { searchPlace } from '../lib/location.ts';
import { load, save } from '../lib/storage.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  t: T;
  lang: Lang;
  locating: boolean;
  onGps: () => void;
  onPick: (p: UserPlace) => void;
  onClose: () => void;
}

const RECENT = 'ashroy.recentPlaces';

export function PlaceSheet({ t, lang, locating, onGps, onPick, onClose }: Props) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const recent = load<SearchHit[]>(RECENT, []);

  const search = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setFailed(false);
    try {
      setHits(await searchPlace(q.trim(), lang));
    } catch {
      setFailed(true);
      setHits(null);
    } finally {
      setBusy(false);
    }
  };

  const pick = (h: SearchHit) => {
    save(RECENT, [h, ...recent.filter((r) => r.name !== h.name)].slice(0, 5));
    onPick({ point: h.point, name: h.name, source: 'chosen', at: Date.now() });
  };

  return (
    <Sheet title={t('yourArea')} onClose={onClose} closeLabel={t('close')}>
      <div className="stack">
        <button className="btn btn-primary btn-lg btn-block" onClick={onGps} disabled={locating}>
          {locating ? <span className="spinner" /> : <Icon name="navigation" size={20} />} {locating ? t('locating') : t('useGps')}
        </button>
        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <input className="input" type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchArea')} aria-label={t('searchArea')} />
          <button className="btn btn-secondary" type="submit" disabled={busy || q.trim().length < 2} aria-label={t('search')}>
            {busy ? <span className="spinner" /> : <Icon name="search" size={18} />}
          </button>
        </form>
        {failed && <p className="muted small">{t('searchFail')}</p>}
        {hits && hits.length === 0 && <p className="muted small">{t('noResults')}</p>}
        {hits && hits.length > 0 && (
          <ul className="pick-list">
            {hits.map((h) => (
              <li key={`${h.point.lat},${h.point.lon}`}>
                <button onClick={() => pick(h)}>
                  <Icon name="mapPin" size={18} />
                  <span>{h.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!hits && recent.length > 0 && (
          <>
            <h3 className="label">{t('recent')}</h3>
            <ul className="pick-list">
              {recent.map((h) => (
                <li key={`${h.point.lat},${h.point.lon}`}>
                  <button onClick={() => pick(h)}>
                    <Icon name="history" size={18} />
                    <span>{h.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="fine">{t('searchCredit')}</p>
      </div>
    </Sheet>
  );
}
