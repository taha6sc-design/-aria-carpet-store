import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Profile } from '../types/commerce';

/**
 * Customer profiles are stored in Firestore under the authenticated Firebase UID.
 * Guest profile drafts remain local to the current browser and are never treated as
 * a durable customer account.
 */
export const customersService = {
  async loadProfile(uid: string | null): Promise<Profile | null> {
    if (!uid) return null;
    const snapshot = await getDoc(doc(db, 'profiles', uid));
    if (!snapshot.exists()) return null;
    const data = snapshot.data();
    return {
      id: uid,
      firstName: String(data.firstName ?? ''),
      lastName: String(data.lastName ?? ''),
      phoneNumber: String(data.phoneNumber ?? ''),
      email: String(data.email ?? ''),
      country: String(data.country ?? ''),
      city: String(data.city ?? ''),
      address: String(data.address ?? ''),
      role: 'customer',
      updatedAt: String(data.updatedAt ?? ''),
    };
  },

  async saveProfile(
    profile: Omit<Profile, 'role'>,
    uid: string | null
  ): Promise<Profile> {
    if (!uid) throw new Error('AUTH_REQUIRED');
    const next: Profile = {
      ...profile,
      id: uid,
      role: 'customer',
      updatedAt: new Date().toISOString(),
    };
    const { role: _ignoredRole, ...safeData } = next;
    await setDoc(doc(db, 'profiles', uid), safeData, { merge: true });
    return next;
  },
};
