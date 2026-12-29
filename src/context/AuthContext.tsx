import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  getFirebaseErrorCode,
  googleProvider,
  PRIMARY_ADMIN_EMAIL,
} from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  adminCheckLoading: boolean;
  adminCheckError: string | null;
  authError: string | null;
  retryAdminCheck: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(error: unknown, fallback: string): string {
  const code = getFirebaseErrorCode(error);
  if (!code) return fallback;
  if (code === 'auth/popup-blocked') {
    return `Pop-up window was blocked by the browser (${code}).`;
  }
  if (code === 'auth/network-request-failed') {
    return `Network error during authentication (${code}). Check your connection and retry.`;
  }
  if (code === 'auth/too-many-requests') {
    return `Too many sign-in attempts (${code}). Please wait and try again.`;
  }
  if (code === 'auth/unauthorized-domain') {
    return `This domain is not authorized for sign-in (${code}).`;
  }
  if (code === 'auth/user-disabled') {
    return `This account has been disabled (${code}).`;
  }
  if (code === 'auth/operation-not-allowed') {
    return `Google sign-in is currently disabled (${code}).`;
  }
  return `${fallback} (${code})`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifyAdminAccess = useCallback(async (nextUser: User | null) => {
    setAdminCheckError(null);

    if (!nextUser) {
      setIsAdmin(false);
      setAdminCheckLoading(false);
      return;
    }

    // UI gating only; actual access control is enforced by firestore.rules and server.ts
    const normalizedEmail = (nextUser.email ?? '').toLowerCase();
    if (nextUser.emailVerified && normalizedEmail === PRIMARY_ADMIN_EMAIL) {
      setIsAdmin(true);
      setAdminCheckLoading(false);
      return;
    }

    if (!nextUser.emailVerified) {
      setIsAdmin(false);
      setAdminCheckLoading(false);
      return;
    }

    setAdminCheckLoading(true);
    try {
      const snap = await getDoc(doc(db, 'admins', nextUser.uid));
      setIsAdmin(snap.exists() && snap.data()?.role === 'admin');
      setAdminCheckError(null);
    } catch (error) {
      // Fail closed on security, but surface error separately from confirmed access denied
      setIsAdmin(false);
      const code = getFirebaseErrorCode(error);
      setAdminCheckError(code ? `ADMIN_CHECK_ERROR:${code}` : 'ADMIN_CHECK_ERROR');
    } finally {
      setAdminCheckLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      void verifyAdminAccess(nextUser);
    });

    return () => unsubscribe();
  }, [verifyAdminAccess]);

  const retryAdminCheck = useCallback(async () => {
    await verifyAdminAccess(auth.currentUser);
  }, [verifyAdminAccess]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = getFirebaseErrorCode(error);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(formatAuthError(error, 'Sign-in failed. Please try again.'));
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      setAuthError(formatAuthError(error, 'Sign-out failed. Please try again.'));
    }
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAdmin,
      adminCheckLoading,
      adminCheckError,
      authError,
      retryAdminCheck,
      signInWithGoogle,
      signOut,
      getIdToken,
    }),
    [
      user,
      loading,
      isAdmin,
      adminCheckLoading,
      adminCheckError,
      authError,
      retryAdminCheck,
      signInWithGoogle,
      signOut,
      getIdToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
