import type { Profile } from '../types/commerce';

const PROFILE_STORAGE_PREFIX = 'aria-carpet-profile-v1:';

/**
 * Customer profile service layer.
 * Uses authenticated Firebase Auth identity when signed in, and persists editable profile drafts
 * locally until the Firestore `profiles` collection rules & backend sync are enabled.
 */
export const customersService = {
  loadProfile(uid: string | null): Profile | null {
    if (typeof window === 'undefined') return null;
    const key = `${PROFILE_STORAGE_PREFIX}${uid ?? 'guest'}`;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as Profile;
    } catch {
      return null;
    }
  },

  saveProfile(profile: Profile, uid: string | null): Profile {
    const next: Profile = {
      ...profile,
      id: uid ?? 'guest',
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          `${PROFILE_STORAGE_PREFIX}${uid ?? 'guest'}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore quota errors
      }
    }
    return next;
  },
};
