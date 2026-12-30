// The household's emergency plan: kit checklist, family contacts, meeting point. Stored on the device only.

import { useCallback, useState } from 'react';
import { load, save } from './storage.ts';

export interface Contact {
  id: string;
  name: string;
  phone: string;
}

export interface Plan {
  kit: string[];
  contacts: Contact[];
  meet: string;
}

const KEY = 'ashroy.plan';
const EMPTY: Plan = { kit: [], contacts: [], meet: '' };

/** Keep digits and a leading +, convert Bangla digits. */
export function cleanPhone(s: string): string {
  const ascii = s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const plus = ascii.trim().startsWith('+');
  const digits = ascii.replace(/\D/g, '');
  return (plus ? '+' : '') + digits;
}

export function validPhone(s: string): boolean {
  const p = cleanPhone(s);
  return /^\+?\d{3,15}$/.test(p);
}

export function usePlan() {
  const [plan, setPlan] = useState<Plan>(() => ({ ...EMPTY, ...load<Partial<Plan>>(KEY, {}) }));
  const update = useCallback((fn: (p: Plan) => Plan) => {
    setPlan((prev) => {
      const next = fn(prev);
      save(KEY, next);
      return next;
    });
  }, []);
  const toggleKit = useCallback((id: string) => update((p) => ({ ...p, kit: p.kit.includes(id) ? p.kit.filter((x) => x !== id) : [...p.kit, id] })), [update]);
  const addContact = useCallback(
    (name: string, phone: string) =>
      update((p) => ({ ...p, contacts: [...p.contacts, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: name.trim().slice(0, 40), phone: cleanPhone(phone) }].slice(0, 10) })),
    [update],
  );
  const removeContact = useCallback((id: string) => update((p) => ({ ...p, contacts: p.contacts.filter((c) => c.id !== id) })), [update]);
  const setMeet = useCallback((meet: string) => update((p) => ({ ...p, meet: meet.slice(0, 160) })), [update]);
  return { plan, toggleKit, addContact, removeContact, setMeet };
}

export type PlanApi = ReturnType<typeof usePlan>;
