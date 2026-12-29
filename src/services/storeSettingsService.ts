import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { StoreContactSettings } from '../types/commerce';

const SETTINGS_DOC_PATH = 'settings/storeContact';

export const EMPTY_STORE_CONTACT: StoreContactSettings = {
  phone: '',
  whatsapp: '',
  telegram: '',
  email: '',
  instagram: '',
  workingHours: { fa: '', en: '', ar: '' },
  updatedAt: '',
};

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return '';
}

export const storeSettingsService = {
  async getContact(): Promise<StoreContactSettings> {
    try {
      const snap = await getDoc(doc(db, 'settings', 'storeContact'));
      if (!snap.exists()) return EMPTY_STORE_CONTACT;
      const data = snap.data() as Record<string, unknown>;
      const wh = (data.workingHours ?? {}) as Record<string, unknown>;
      return {
        phone: typeof data.phone === 'string' ? data.phone : '',
        whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp : '',
        telegram: typeof data.telegram === 'string' ? data.telegram : '',
        email: typeof data.email === 'string' ? data.email : '',
        instagram: typeof data.instagram === 'string' ? data.instagram : '',
        workingHours: {
          fa: typeof wh.fa === 'string' ? wh.fa : '',
          en: typeof wh.en === 'string' ? wh.en : '',
          ar: typeof wh.ar === 'string' ? wh.ar : '',
        },
        updatedAt: toIso(data.updatedAt),
      };
    } catch {
      return EMPTY_STORE_CONTACT;
    }
  },

  async saveContact(input: Omit<StoreContactSettings, 'updatedAt'>): Promise<StoreContactSettings> {
    const payload = {
      phone: input.phone.trim().slice(0, 60),
      whatsapp: input.whatsapp.trim().slice(0, 80),
      telegram: input.telegram.trim().slice(0, 80),
      email: input.email.trim().slice(0, 200),
      instagram: input.instagram.trim().slice(0, 100),
      workingHours: {
        fa: input.workingHours.fa.trim().slice(0, 240),
        en: input.workingHours.en.trim().slice(0, 240),
        ar: input.workingHours.ar.trim().slice(0, 240),
      },
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'settings', 'storeContact'), payload);
      return { ...payload, updatedAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, SETTINGS_DOC_PATH);
    }
  },
};
