import { useState } from 'react';
import type { Lang } from '../engine/types.ts';
import { GUIDES, KIT, RIVER_SIGNALS, SEA_SIGNALS } from '../data/guides.ts';
import type { Guide, Signal } from '../data/guides.ts';
import type { T } from '../i18n.ts';
import { digits, pick } from '../i18n.ts';
import type { PlanApi } from '../lib/plan.ts';
import { validPhone } from '../lib/plan.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: T;
  lang: Lang;
  plan: PlanApi;
  focus: 'plan' | null;
}

export function PrepareView({ t, lang, plan, focus }: Props) {
  const done = plan.plan.kit.filter((id) => KIT.some((k) => k.id === id)).length;
  return (
    <div className="stack">
      <section className="section-head">
        <h1>{t('prepTitle')}</h1>
        <p className="muted">{t('prepSub')}</p>
      </section>

      <section className="card">
        <h2 className="card-title">
          <Icon name="package" size={18} /> {t('kitTitle')}
          <span className="badge">{t('kitDone', { d: done, t: KIT.length })}</span>
        </h2>
        <div className="progress" aria-hidden="true">
          <i style={{ width: `${(done / KIT.length) * 100}%` }} />
        </div>
        <ul className="checklist">
          {KIT.map((k) => {
            const on = plan.plan.kit.includes(k.id);
            return (
              <li key={k.id}>
                <label className={`check${on ? ' on' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => plan.toggleKit(k.id)} />
                  <span className="check-box" aria-hidden="true">
                    {on && <Icon name="check" size={14} />}
                  </span>
                  <span>{pick(k.label, lang)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <FamilyPlan t={t} plan={plan} autoFocus={focus === 'plan'} />

      <section className="card">
        <h2 className="card-title">
          <Icon name="book" size={18} /> {t('guidesTitle')}
        </h2>
        <div className="guides">
          {GUIDES.map((g) => (
            <GuideItem key={g.id} g={g} t={t} lang={lang} />
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">
          <Icon name="flag" size={18} /> {t('signalsTitle')}
        </h2>
        <SignalTable title={t('seaPorts')} rows={SEA_SIGNALS} lang={lang} />
        <SignalTable title={t('riverPorts')} rows={RIVER_SIGNALS} lang={lang} />
        <p className="fine">{t('signalsNote')}</p>
      </section>
    </div>
  );
}

function FamilyPlan({ t, plan, autoFocus }: { t: T; plan: PlanApi; autoFocus: boolean }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const ok = name.trim().length > 0 && validPhone(phone);
  const add = () => {
    if (!ok) return;
    plan.addContact(name, phone);
    setName('');
    setPhone('');
  };
  return (
    <section className="card" id="family-plan">
      <h2 className="card-title">
        <Icon name="users" size={18} /> {t('planTitle')}
      </h2>
      <p className="muted small">{t('planSub')}</p>
      {plan.plan.contacts.length > 0 && (
        <ul className="contacts">
          {plan.plan.contacts.map((c) => (
            <li key={c.id}>
              <span className="avatar" aria-hidden="true">
                {c.name.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <span className="grow">
                <strong>{c.name}</strong>
                <span className="muted small">{c.phone}</span>
              </span>
              <a className="icon-btn plain" href={`tel:${c.phone}`} aria-label={`${t('call')} ${c.name}`}>
                <Icon name="phone" size={18} />
              </a>
              <button className="icon-btn plain" onClick={() => plan.removeContact(c.id)} aria-label={`${t('remove')} ${c.name}`}>
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="contact-form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('contactName')} aria-label={t('contactName')} maxLength={40} autoFocus={autoFocus} />
        <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('contactPhone')} aria-label={t('contactPhone')} inputMode="tel" type="tel" maxLength={20} />
        <button className="btn btn-secondary" type="submit" disabled={!ok}>
          <Icon name="plus" size={18} /> {t('addContact')}
        </button>
      </form>
      <label className="field">
        <span>{t('meetPoint')}</span>
        <input className="input" defaultValue={plan.plan.meet} onBlur={(e) => plan.setMeet(e.target.value)} placeholder={t('meetHint')} maxLength={160} />
      </label>
    </section>
  );
}

function GuideItem({ g, t, lang }: { g: Guide; t: T; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<'before' | 'during' | 'after'>('before');
  const items = g[phase];
  return (
    <div className={`guide${open ? ' open' : ''}`}>
      <button className="guide-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="guide-ico">
          <Icon name={g.icon} size={20} />
        </span>
        <strong className="grow">{pick(g.title, lang)}</strong>
        <Icon name="chevronDown" size={18} className="guide-chev" />
      </button>
      {open && (
        <div className="guide-body">
          <div className="seg seg-full" role="tablist">
            {(['before', 'during', 'after'] as const).map((p) => (
              <button key={p} role="tab" aria-selected={phase === p} className={phase === p ? 'on' : ''} onClick={() => setPhase(p)} disabled={g[p].length === 0}>
                {t(p)}
              </button>
            ))}
          </div>
          <ol className="steps">
            {items.map((s, i) => (
              <li key={i}>
                <span className="step-n">{digits(i + 1, lang)}</span>
                <span>{pick(s, lang)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function SignalTable({ title, rows, lang }: { title: string; rows: Signal[]; lang: Lang }) {
  return (
    <div className="signals">
      <h3 className="label">{title}</h3>
      <ul>
        {rows.map((r) => (
          <li key={r.range} className={`signal lvl-${r.level}`}>
            <span className="signal-n">{digits(r.range, lang)}</span>
            <span className="grow">
              <strong>{pick(r.meaning, lang)}</strong>
              <span className="small">{pick(r.action, lang)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
