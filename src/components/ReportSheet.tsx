import { useState } from 'react';
import type { Lang, LatLon, ReportType } from '../engine/types.ts';
import { REPORT_TYPES } from '../engine/reports.ts';
import type { T } from '../i18n.ts';
import { digits, pick } from '../i18n.ts';
import { Icon } from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

const TYPE_ICON: Record<ReportType, IconName> = {
  rescue: 'alert',
  medical: 'heart',
  food: 'utensils',
  flooded: 'droplet',
  blocked: 'octagon',
  shelterOpen: 'home',
  shelterFull: 'users',
  power: 'zap',
};

interface Props {
  t: T;
  lang: Lang;
  at: LatLon;
  onPost: (type: ReportType, note: string) => Promise<boolean>;
  onClose: () => void;
}

export function ReportSheet({ t, lang, at, onPost, onClose }: Props) {
  const [type, setType] = useState<ReportType | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!type || busy) return;
    setBusy(true);
    const ok = await onPost(type, note);
    if (!ok) setBusy(false);
  };

  const urgent = REPORT_TYPES.find((r) => r.id === type)?.urgent;

  return (
    <Sheet title={t('reportTitle')} onClose={onClose} closeLabel={t('close')}>
      <div className="stack">
        <h3 className="label">{t('reportType')}</h3>
        <div className="type-grid" role="radiogroup" aria-label={t('reportType')}>
          {REPORT_TYPES.map((r) => (
            <button key={r.id} role="radio" aria-checked={type === r.id} className={`type-btn${type === r.id ? ' on' : ''}${r.urgent ? ' urgent' : ''}`} onClick={() => setType(r.id)}>
              <Icon name={TYPE_ICON[r.id]} size={22} />
              <span>{pick(r.label, lang)}</span>
            </button>
          ))}
        </div>
        {urgent && (
          <a className="btn btn-danger btn-block" href="tel:999">
            <Icon name="phone" size={18} /> {t('sosCall')}
          </a>
        )}
        <label className="field">
          <span>{t('reportNote')}</span>
          <input className="input" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={t('reportNoteHint')} />
        </label>
        <p className="muted small">
          <Icon name="mapPin" size={14} /> {t('reportPoint')} ({digits(at.lat.toFixed(4), lang)}, {digits(at.lon.toFixed(4), lang)})
        </p>
        <button className="btn btn-primary btn-lg btn-block" disabled={!type || busy} onClick={() => void submit()}>
          {busy ? <span className="spinner" /> : <Icon name="flag" size={18} />} {t('reportSend')}
        </button>
        <p className="fine">{t('reportPublic')}</p>
      </div>
    </Sheet>
  );
}
