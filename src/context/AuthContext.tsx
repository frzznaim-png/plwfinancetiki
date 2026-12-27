import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { ensureDefaultMenusForAdmin } from '../lib/firestoreService';
import type { UserProfile, UserRole } from '../types/finance';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  role: UserRole;
  isAdmin: boolean;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const provisionUserAccount = async (user: User) => {
    const isBootstrap =
      Boolean(user.emailVerified) &&
      (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    if (!user.emailVerified) {
      setAuthError('Email akun Google Anda belum terverifikasi.');
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    // 1. Check/create admin marker for bootstrap admin
    let adminFlag = isBootstrap;
    if (isBootstrap) {
      try {
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            grantedBy: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        adminFlag = true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admins/${user.uid}`);
      }
    } else {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        adminFlag = adminSnap.exists();
      } catch {
        adminFlag = false;
      }
    }

    // 2. Check/create user profile (no PII)
    const userRef = doc(db, 'users', user.uid);
    let resolvedProfile: UserProfile;
    try {
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        const newProfile: Record<string, unknown> = {
          uid: user.uid,
          displayName: (user.displayName || user.email?.split('@')[0] || 'Pegawai TIKI').slice(0, 100),
          role: adminFlag ? 'admin' : 'karyawan',
          branch: 'Cabang Utama Kota Palu',
          department: adminFlag ? 'Keuangan & Akuntansi' : 'Operasional Cabang',
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (user.photoURL && user.photoURL.length <= 500) {
          newProfile.avatarUrl = user.photoURL;
        }
        await setDoc(userRef, newProfile);
        resolvedProfile = {
          uid: user.uid,
          displayName: String(newProfile.displayName),
          role: adminFlag ? 'admin' : 'karyawan',
          branch: String(newProfile.branch),
          department: String(newProfile.department),
          avatarUrl: user.photoURL || undefined,
          isActive: true,
        };
      } else {
        const data = userSnap.data() as UserProfile;
        resolvedProfile = {
          ...data,
          role: adminFlag ? 'admin' : data.role,
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }

    // 3. Check/create isolated private PII doc
    const privRef = doc(db, 'users', user.uid, 'private', 'info');
    try {
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists() && user.email) {
        await setDoc(privRef, {
          uid: user.uid,
          email: user.email.slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if already exists
    }

    // 4. Bootstrap default editable TIKI menus once if admin logs in
    if (adminFlag) {
      await ensureDefaultMenusForAdmin(user.uid);
    }

    setIsAdmin(adminFlag);
    setProfile(resolvedProfile);
  };

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await provisionUserAccount(user);
        } catch (err) {
          console.error('Failed provisioning user:', err);
          setAuthError('Gagal memuat profil akun dari database. Silakan coba lagi.');
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Jendela login ditutup sebelum proses selesai.');
      } else if (message.includes('popup-blocked')) {
        setAuthError('Browser memblokir jendela login. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else {
        setAuthError('Gagal masuk menggunakan akun Google. Silakan periksa koneksi Anda.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (!firebaseUser) return;
    await provisionUserAccount(firebaseUser);
  };

  const role: UserRole = isAdmin ? 'admin' : 'karyawan';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        role,
        isAdmin,
        authReady,
        authLoading,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
