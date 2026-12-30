import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang, LatLon } from '../engine/types.ts';
import { mapsUrl } from '../engine/places.ts';
import type { T } from '../i18n.ts';
import type { UserPlace } from '../lib/location.ts';
import { currentPosition } from '../lib/location.ts';
import type { Contact } from '../lib/plan.ts';
import { shareText, writeClipboard } from '../lib/native.ts';
import { sirenOn, startSiren, stopSiren } from '../lib/siren.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  t: T;
  lang: Lang;
  place: UserPlace;
  contacts: Contact[];
  onFix: (point: LatLon, accuracy: number) => void;
  onAddContacts: () => void;
  onClose: () => void;
  toast: (msg: string) => void;
}

type Fix = { point: LatLon; accuracy: number; at: number; live: boolean };

export function SosSheet({ t, lang, place, contacts, onFix, onAddContacts, onClose, toast }: Props) {
  const [fix, setFix] = useState<Fix>(() => ({ point: place.point, accuracy: place.accuracy ?? 0, at: place.at, live: false }));
  const [finding, setFinding] = useState(true);
  const [siren, setSiren] = useState(sirenOn());
  const alive = useRef(true);

  const find = useCallback(() => {
    setFinding(true);
    currentPosition()
      .then(({ point, accuracy }) => {
        if (!alive.current) return;
        setFix({ point, accuracy, at: Date.now(), live: true });
        onFix(point, accuracy);
      })
      .catch(() => {})
      .finally(() => alive.current && setFinding(false));
  }, [onFix]);

  useEffect(() => {
    alive.current = true;
    find();
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The Dhaka placeholder is not a location: never send it to anyone.
  const known = fix.live || place.source !== 'default';
  const url = mapsUrl(fix.point);
  const time = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(fix.at || Date.now()));
  const msg = !known ? t('sosMsgNoLoc') : fix.live || fix.accuracy ? t('sosMsg', { url, a: Math.max(1, Math.round(fix.accuracy)), t: time }) : t('sosMsgNoGps', { url });
  const coords = `${fix.point.lat.toFixed(5)}, ${fix.point.lon.toFixed(5)}`;

  const toggleSiren = async () => {
    if (sirenOn()) {
      stopSiren();
      setSiren(false);
      return;
    }
    try {
      await startSiren();
      setSiren(true);
    } catch {
      toast(t('sirenFail'));
    }
  };

  const share = async () => {
    const r = await shareText(t('sosTitle'), msg);
    if (r === 'copied') toast(t('copied'));
  };

  return (
    <Sheet title={t('sosTitle')} onClose={onClose} closeLabel={t('close')}>
      <div className="stack sos">
        <a className="sos-call" href="tel:999">
          <Icon name="phone" size={28} />
          <span>
            <strong>{t('sosCall')}</strong>
            <small>{t('sosCallSub')}</small>
          </span>
        </a>

        {known ? (
          <section className="card sos-loc">
            <small className="muted">{fix.live ? t('sosHere') : t('sosLast')}</small>
            <p className="coords" lang="en">
              {coords}
            </p>
            <p className="muted small">
              {finding ? (
                <>
                  <span className="spinner" /> {t('locating')}
                </>
              ) : fix.live ? (
                t('sosAccuracy', { a: Math.max(1, Math.round(fix.accuracy)) })
              ) : (
                t('sosNoFix')
              )}
            </p>
            <p className="small">{t('sosReadOut')}</p>
            <div className="row">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  void writeClipboard(`${coords}\n${url}`).then(
                    () => toast(t('copied')),
                    () => {},
                  )
                }
              >
                <Icon name="copy" size={16} /> {t('copyLoc')}
              </button>
              {!fix.live && !finding && (
                <button className="btn btn-ghost btn-sm" onClick={find}>
                  <Icon name="navigation" size={16} /> {t('retry')}
                </button>
              )}
            </div>
          </section>
        ) : (
          <section className="card sos-loc sos-unknown">
            <small className="muted">{t('sosHere')}</small>
            {finding ? (
              <p className="muted">
                <span className="spinner" /> {t('locating')}
              </p>
            ) : (
              <>
                <p>
                  <strong>{t('sosNoLoc')}</strong>
                </p>
                <button className="btn btn-secondary btn-sm" onClick={find}>
                  <Icon name="navigation" size={16} /> {t('retry')}
                </button>
              </>
            )}
          </section>
        )}

        <button className="btn btn-primary btn-lg btn-block" onClick={() => void share()}>
          <Icon name="share" size={20} /> {t('sosShare')}
          <small className="btn-sub">{t('sosShareSub')}</small>
        </button>

        <section className="card">
          <h2 className="card-title">
            <Icon name="message" size={18} /> {t('sosSms')}
            <small className="muted">{t('sosSmsSub')}</small>
          </h2>
          {contacts.length === 0 ? (
            <>
              <p className="muted small">{t('sosNoContacts')}</p>
              <button className="btn btn-secondary btn-sm" onClick={onAddContacts}>
                <Icon name="plus" size={16} /> {t('addContact')}
              </button>
            </>
          ) : (
            <ul className="contacts">
              {contacts.map((c) => (
                <li key={c.id}>
                  <span className="avatar" aria-hidden="true">
                    {c.name.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <span className="grow">
                    <strong>{c.name}</strong>
                    <span className="muted small">{c.phone}</span>
                  </span>
                  <a className="btn btn-secondary btn-sm" href={`sms:${c.phone}?body=${encodeURIComponent(msg)}`}>
                    <Icon name="message" size={16} /> SMS
                  </a>
                  <a className="icon-btn plain" href={`tel:${c.phone}`} aria-label={`${t('call')} ${c.name}`}>
                    <Icon name="phone" size={18} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button className={`btn btn-block btn-lg ${siren ? 'btn-danger' : 'btn-secondary'}`} onClick={() => void toggleSiren()} aria-pressed={siren}>
          <Icon name={siren ? 'stop' : 'siren'} size={20} /> {siren ? t('sosSirenStop') : t('sosSiren')}
        </button>
        <p className="fine">{t('sirenHint')}</p>
        <p className="fine">
          {t('sosPreview')}: “{msg}”
        </p>
      </div>
    </Sheet>
  );
}
