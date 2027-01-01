import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  isBootstrapAdminEmail,
  createGoogleProvider,
  db,
  googleProvider,
  testConnection,
} from '../lib/firebase';
import {
  deleteCloudAccountFromFirestore,
  ensureDefaultMenusForAdmin,
  fetchAllCloudAvatarsFromFirestore,
  syncCloudAccountToFirestore,
  updateUserRoleByAdmin,
} from '../lib/firestoreService';
import {
  forgetRememberedAccount,
  maskEmailForLocalCache,
  rememberAccountOnDevice,
} from '../lib/rememberedAccounts';
import type {
  AppSessionUser,
  LockableMenuRoute,
  UserProfile,
  UserRole,
} from '../types/finance';

const LAST_ACTIVE_KEY = 'tiki_plw_last_active_at';
export const SESSION_IDLE_MS = 6 * 60 * 60 * 1000; // 6 hours
const HEARTBEAT_THROTTLE_MS = 60 * 1000; // 1 minute

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

function formatGoogleAuthError(err: unknown): {
  status: 'blocked' | 'cancelled' | 'error';
  message: string;
} {
  const raw = err instanceof Error ? err.message : '';
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const combined = `${code} ${raw}`.toLowerCase();

  if (combined.includes('popup-blocked')) {
    return {
      status: 'blocked',
      message:
        'Browser memblokir jendela Google otomatis. Klik tombol "Hubungkan Akun Google" di kanan (dan izinkan pop-up) untuk menyelesaikan.',
    };
  }
  if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
    return {
      status: 'cancelled',
      message:
        'Koneksi akun Google dibatalkan. Klik tombol di kanan kapan saja untuk mengaktifkan sinkronisasi cloud.',
    };
  }
  if (combined.includes('unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
    return {
      status: 'error',
      message: `Domain "${host}" belum diizinkan di Firebase Authentication (Authorized Domains). Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`,
    };
  }
  if (combined.includes('operation-not-allowed')) {
    return {
      status: 'error',
      message:
        'Metode login Google belum diaktifkan di Firebase Console → Authentication → Sign-in method.',
    };
  }
  if (combined.includes('network-request-failed')) {
    return {
      status: 'error',
      message: 'Koneksi jaringan ke Google terputus. Periksa internet Anda lalu coba lagi.',
    };
  }
  return {
    status: 'error',
    message: code
      ? `Gagal menghubungkan akun Google (${code}). Klik tombol di kanan untuk mencoba lagi.`
      : 'Gagal menghubungkan akun Google secara otomatis. Klik tombol di kanan untuk mencoba lagi.',
  };
}

interface GoogleRegisterState {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  idToken: string;
  existingAccount: AppSessionUser | null;
}

interface AuthContextValue {
  // App username/password session
  sessionUser: AppSessionUser | null;
  profile: UserProfile | null;
  role: UserRole;
  isDirektur: boolean;
  isAdmin: boolean;
  canAccessFullMenu: boolean;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  sessionExpiredNotice: string | null;
  pendingCount: number;

  // Underlying Firebase Google session (for Firestore cloud sync & registration)
  firebaseUser: User | null;
  firebaseReady: boolean;
  firebaseLinked: boolean;
  isFirestoreAdmin: boolean;
  firestoreProfileReady: boolean;
  firestoreProfileError: string | null;
  cloudSyncVersion: number;
  cloudSyncBusy: boolean;
  googleAutoLinkStatus: 'idle' | 'linking' | 'linked' | 'blocked' | 'cancelled' | 'error';
  googleAutoLinkMessage: string | null;
  ensureFirebaseProfileReady: () => Promise<{ ready: boolean; isAdmin: boolean; error?: string }>;

  // Actions
  loginWithCredentials: (
    username: string,
    password: string,
    options?: { skipGlobalError?: boolean }
  ) => Promise<{ ok: boolean; user?: AppSessionUser; error?: string; code?: string }>;
  loginWithGoogle: (options?: {
    expectedUsername?: string;
    loginHint?: string;
    keepCurrentSessionOnFail?: boolean;
  }) => Promise<{ ok: boolean; user?: AppSessionUser; restoredFromCloud?: boolean; error?: string; code?: string }>;
  reconcileAccountsFromCloud: () => Promise<{ ok: boolean; restoredCount: number; updatedCount: number; pushedCount: number; cloudAdminMissing?: boolean; error?: string }>;
  syncAllCloud: (options?: {
    forceSelectAccount?: boolean;
    loginHint?: string;
    autoAttempt?: boolean;
    linkServerEmail?: boolean;
    reconcileAccounts?: boolean;
  }) => Promise<{
    ok: boolean;
    email?: string;
    gmailLinked?: boolean;
    gmailMessage?: string;
    cloudAdminMissing?: boolean;
    reconciled?: { restoredCount: number; updatedCount: number; pushedCount: number };
    error?: string;
  }>;
  syncAccountToCloud: (account: AppSessionUser, options?: { syncAvatar?: boolean; avatarOverride?: string | null }) => Promise<void>;
  deleteAccountFromCloud: (accountId: string) => Promise<void>;
  verifyGoogleForRegister: () => Promise<{ ok: boolean; data?: GoogleRegisterState; error?: string }>;
  checkRegistrationStatus: (idToken?: string) => Promise<{ ok: boolean; account: AppSessionUser | null; error?: string }>;
  registerWithGoogle: (params: {
    idToken: string;
    username: string;
    password: string;
    displayName: string;
  }) => Promise<{ ok: boolean; account?: AppSessionUser; message?: string; error?: string }>;
  linkGoogleForSync: (options?: { loginHint?: string; autoAttempt?: boolean }) => Promise<boolean>;
  refreshPendingCount: () => Promise<void>;
  refreshSessionUser: () => Promise<void>;
  canAccessRoute: (route: string) => boolean;
  requestMenuAccess: (
    route: LockableMenuRoute,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string; alreadyAllowed?: boolean }>;
  cancelMenuRequest: (route: LockableMenuRoute) => Promise<{ ok: boolean; error?: string }>;
  requestFullAccess: (
    reason?: string
  ) => Promise<{ ok: boolean; error?: string; alreadyAllowed?: boolean }>;
  cancelFullAccessRequest: () => Promise<{ ok: boolean; error?: string }>;
  syncFirestoreUserActive: (googleUid: string, isActive: boolean) => Promise<void>;
  syncFirestoreUserRole: (googleUid: string, role: 'admin' | 'karyawan') => Promise<void>;
  updateProfileAvatar: (avatarDataUrl: string | null) => Promise<{ ok: boolean; error?: string }>;
  resolveUserAvatar: (query: {
    uid?: string | null;
    username?: string | null;
    name?: string | null;
  }) => { displayName: string; username: string; avatarUrl?: string } | null;
  refreshAvatars: () => Promise<void>;
  updateSessionUserLocal: (user: AppSessionUser) => void;
  updateProfileInfo: (payload: {
    displayName?: string;
    branch?: string;
    department?: string;
    preferences?: AppSessionUser['preferences'];
  }) => Promise<{ ok: boolean; error?: string }>;
  changeUsername: (newUsername: string, currentPassword: string) => Promise<{ ok: boolean; error?: string }>;
  linkGoogleAccountForVerification: (options?: {
    forceSelectAccount?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordChangeOtp: () => Promise<{ ok: boolean; maskedEmail?: string; smtpConfigured?: boolean; error?: string }>;
  changePassword: (params: {
    newPassword: string;
    currentPassword?: string;
    otpCode?: string;
    useGooglePopup?: boolean;
  }) => Promise<{ ok: boolean; message?: string; error?: string }>;
  deleteOwnAccount: (params: {
    currentPassword?: string;
    useGooglePopup?: boolean;
  }) => Promise<{ ok: boolean; message?: string; error?: string; code?: string }>;
  requestPasswordResetOtp: (identifier: string) => Promise<{ ok: boolean; smtpConfigured?: boolean; message?: string; error?: string }>;
  confirmPasswordResetOtp: (identifier: string, code: string, newPassword: string) => Promise<{ ok: boolean; username?: string; message?: string; error?: string }>;
  resetPasswordWithGoogle: (newPassword: string) => Promise<{ ok: boolean; username?: string; message?: string; error?: string }>;
  signOutUser: (reason?: string) => Promise<void>;
  clearAuthError: () => void;
  clearExpiredNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toCompatProfile(user: AppSessionUser): UserProfile {
  return {
    uid: user.googleUid || user.id,
    displayName: user.displayName,
    role: user.role === 'direktur' ? 'direktur' : user.role === 'admin' ? 'admin' : 'karyawan',
    branch:
      !user.branch || user.branch.trim().toLowerCase() === 'cabang utama kota palu'
        ? 'Agen Utama Kota Palu'
        : user.branch,
    department: user.department || 'Operasional Cabang',
    avatarUrl: user.avatarUrl || user.googleAvatarUrl,
    isActive: user.status === 'approved',
  };
}

function getStoredLastActive(): number {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVE_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function setStoredLastActive(ts: number) {
  try {
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

function clearStoredLastActive() {
  try {
    window.localStorage.removeItem(LAST_ACTIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionUser, setSessionUser] = useState<AppSessionUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [cloudSyncVersion, setCloudSyncVersion] = useState(0);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [googleAutoLinkStatus, setGoogleAutoLinkStatus] = useState<
    'idle' | 'linking' | 'linked' | 'blocked' | 'cancelled' | 'error'
  >('idle');
  const [googleAutoLinkMessage, setGoogleAutoLinkMessage] = useState<string | null>(null);
  const [avatarEntries, setAvatarEntries] = useState<
    Array<{
      id: string;
      googleUid?: string;
      username: string;
      displayName: string;
      avatarUrl?: string;
    }>
  >([]);

  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [firestoreProfileReady, setFirestoreProfileReady] = useState(false);
  const [firestoreProfileError, setFirestoreProfileError] = useState<string | null>(null);
  const lastHeartbeatRef = useRef(0);
  const linkingInFlightRef = useRef(false);
  const provisioningRef = useRef<{
    uid: string;
    promise: Promise<{ ready: boolean; isAdmin: boolean; error?: string }>;
  } | null>(null);
  const sessionUserRef = useRef<AppSessionUser | null>(null);
  sessionUserRef.current = sessionUser;

  // Ensure Firestore user doc exists and detect Firestore admin status when a verified Google user is signed in
  const provisionFirebaseProfile = useCallback(
    async (user: User): Promise<{ ready: boolean; isAdmin: boolean; error?: string }> => {
      if (!user.emailVerified) {
        setIsFirestoreAdmin(false);
        setFirestoreProfileReady(false);
        const msg = 'Email akun Google belum terverifikasi.';
        setFirestoreProfileError(msg);
        return { ready: false, isAdmin: false, error: msg };
      }

      if (provisioningRef.current && provisioningRef.current.uid === user.uid) {
        return provisioningRef.current.promise;
      }

      const task = (async (): Promise<{ ready: boolean; isAdmin: boolean; error?: string }> => {
        const isBootstrap = isBootstrapAdminEmail(user.email);
        let adminGranted = false;
        let lastError: string | undefined;

        try {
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
              adminGranted = true;
              try {
                await ensureDefaultMenusForAdmin(user.uid);
              } catch {
                // Non-fatal: menus may already exist or rules may not be updated yet
              }
            } catch {
              // Live Firestore Rules may not yet include this bootstrap email;
              // check existing admin record and fall back to active staff profile below.
              try {
                const adminSnap = await getDoc(doc(db, 'admins', user.uid));
                adminGranted = adminSnap.exists();
              } catch {
                adminGranted = false;
              }
            }
          } else {
            try {
              const adminSnap = await getDoc(doc(db, 'admins', user.uid));
              adminGranted = adminSnap.exists();
            } catch {
              adminGranted = false;
            }
          }

          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            const buildProfileDoc = (roleName: 'admin' | 'karyawan'): Record<string, unknown> => {
              const docObj: Record<string, unknown> = {
                uid: user.uid,
                displayName: (
                  user.displayName ||
                  user.email?.split('@')[0] ||
                  'Pegawai TIKI'
                ).slice(0, 100),
                role: roleName,
                branch: 'Agen Utama Kota Palu',
                department: roleName === 'admin' ? 'Keuangan & Akuntansi' : 'Operasional Cabang',
                isActive: true,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (user.photoURL && user.photoURL.length <= 500) {
                docObj.avatarUrl = user.photoURL;
              }
              return docObj;
            };
            try {
              await setDoc(userRef, buildProfileDoc(adminGranted ? 'admin' : 'karyawan'));
            } catch (profileErr) {
              // If live rules reject role:'admin' (not yet bootstrap admin in live rules), retry as active staff
              if (adminGranted) {
                await setDoc(userRef, buildProfileDoc('karyawan'));
                adminGranted = false;
              } else {
                throw profileErr;
              }
            }
          } else {
            const data = userSnap.data() as { isActive?: boolean; role?: string };
            if (data.isActive === false && !adminGranted) {
              const msg =
                'Akses Cloud Firestore untuk akun Google ini sedang dinonaktifkan oleh Admin. Hubungi Direktur/Admin.';
              setIsFirestoreAdmin(false);
              setFirestoreProfileReady(false);
              setFirestoreProfileError(msg);
              return { ready: false, isAdmin: false, error: msg };
            }
          }

          try {
            const privRef = doc(db, 'users', user.uid, 'private', 'info');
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
            // Non-fatal PII mirror; does not block transactions
          }

          setIsFirestoreAdmin(adminGranted);
          setFirestoreProfileReady(true);
          setFirestoreProfileError(null);
          return { ready: true, isAdmin: adminGranted };
        } catch (err) {
          const raw = err instanceof Error ? err.message : String(err);
          lastError = raw.toLowerCase().includes('permission')
            ? `Izin Cloud Firestore untuk ${user.email || 'akun Google ini'} belum aktif. Pastikan Firestore Rules terbaru sudah dipublikasikan.`
            : `Gagal menyiapkan profil Cloud Firestore (${raw}).`;
          setIsFirestoreAdmin(adminGranted);
          setFirestoreProfileReady(false);
          setFirestoreProfileError(lastError);
          return { ready: false, isAdmin: adminGranted, error: lastError };
        } finally {
          if (provisioningRef.current?.uid === user.uid) {
            provisioningRef.current = null;
          }
        }
      })();

      provisioningRef.current = { uid: user.uid, promise: task };
      return task;
    },
    []
  );

  const ensureFirebaseProfileReady = useCallback(async () => {
    const activeUser = auth.currentUser;
    if (!activeUser || !activeUser.emailVerified) {
      return {
        ready: false,
        isAdmin: false,
        error: 'Akun Google terverifikasi belum terhubung.',
      };
    }
    return provisionFirebaseProfile(activeUser);
  }, [provisionFirebaseProfile]);

  const signOutUser = useCallback(async (reason?: string) => {
    setAuthError(null);
    clearStoredLastActive();
    setSessionUser(null);
    setPendingCount(0);
    setAvatarEntries([]);
    if (reason) {
      setSessionExpiredNotice(reason);
    }
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
      });
    } catch {
      // ignore network error on logout
    }
  }, []);

  // Listen to Firebase Auth state for Firestore sync
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setFirebaseReady(true);
      if (user && user.emailVerified) {
        setGoogleAutoLinkStatus('linked');
        setGoogleAutoLinkMessage(null);
      } else {
        setIsFirestoreAdmin(false);
        setFirestoreProfileReady(false);
        setFirestoreProfileError(null);
        setGoogleAutoLinkStatus((prev) => (prev === 'linked' ? 'idle' : prev));
      }
    });
    return () => unsub();
  }, []);

  // Provision active Firestore staff profile as soon as a verified Google user is signed in & app session is approved
  useEffect(() => {
    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      sessionUser &&
      sessionUser.status === 'approved'
    ) {
      setFirestoreProfileReady(false);
      setFirestoreProfileError(null);
      void provisionFirebaseProfile(firebaseUser);
    } else if (!firebaseUser || !firebaseUser.emailVerified) {
      setIsFirestoreAdmin(false);
      setFirestoreProfileReady(false);
      setFirestoreProfileError(null);
    }
  }, [firebaseUser, sessionUser?.id, sessionUser?.status, provisionFirebaseProfile]);

  // Remember non-sensitive account metadata on this device for quick switching in "Ganti Akun"
  useEffect(() => {
    if (sessionUser && sessionUser.status === 'approved') {
      rememberAccountOnDevice({
        id: sessionUser.id,
        username: sessionUser.username,
        displayName: sessionUser.displayName,
        role: sessionUser.role,
        branch: sessionUser.branch,
        avatarUrl: sessionUser.avatarUrl,
        googleAvatarUrl: sessionUser.googleAvatarUrl,
        hasGoogleLinked: Boolean(sessionUser.googleUid || sessionUser.googleEmail),
        googleEmailHint: maskEmailForLocalCache(sessionUser.googleEmail),
      });
    }
  }, [
    sessionUser?.id,
    sessionUser?.username,
    sessionUser?.displayName,
    sessionUser?.role,
    sessionUser?.branch,
    sessionUser?.avatarUrl,
    sessionUser?.googleAvatarUrl,
    sessionUser?.googleEmail,
    sessionUser?.googleUid,
    sessionUser?.status,
  ]);

  // Initial server session check (enforces 6-hour post-exit timeout)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const storedLast = getStoredLastActive();
        const localExpired = storedLast > 0 && Date.now() - storedLast > SESSION_IDLE_MS;

        const resp = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
        });
        const data = (await resp.json()) as {
          authenticated?: boolean;
          expired?: boolean;
          user?: AppSessionUser | null;
          lastActiveAt?: number;
          pendingCount?: number;
        };

        if (cancelled) return;

        if (data.authenticated && data.user) {
          if (localExpired) {
            await signOutUser(
              'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
            );
          } else {
            setSessionUser(data.user);
            setPendingCount(data.pendingCount || 0);
            setStoredLastActive(Date.now());
            lastHeartbeatRef.current = Date.now();
          }
        } else if (data.expired || localExpired) {
          clearStoredLastActive();
          setSessionExpiredNotice(
            'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
          );
          setSessionUser(null);
        } else {
          setSessionUser(null);
        }
      } catch {
        if (!cancelled) {
          setSessionUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [signOutUser]);

  // 6-hour idle / away timer + activity heartbeat
  const sessionUserId = sessionUser?.id || '';
  useEffect(() => {
    if (!sessionUserId) return;

    const sendHeartbeat = async () => {
      const now = Date.now();
      if (now - lastHeartbeatRef.current < HEARTBEAT_THROTTLE_MS) return;
      lastHeartbeatRef.current = now;
      setStoredLastActive(now);
      try {
        const resp = await fetch('/api/auth/heartbeat', {
          method: 'POST',
          headers: JSON_HEADERS,
          credentials: 'include',
        });
        if (resp.status === 401) {
          await signOutUser(
            'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
          );
          return;
        }
        const data = (await resp.json()) as {
          pendingCount?: number;
          user?: AppSessionUser;
        };
        if (data.user) {
          setSessionUser((prev) => {
            if (!prev) return data.user || null;
            if (prev.updatedAt === data.user!.updatedAt && prev.status === data.user!.status) {
              return prev;
            }
            return data.user!;
          });
        }
        const roleNow = data.user?.role || sessionUserRef.current?.role;
        if (
          typeof data.pendingCount === 'number' &&
          (roleNow === 'direktur' || roleNow === 'admin')
        ) {
          setPendingCount(data.pendingCount);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const checkTimeoutAndTouch = () => {
      const last = getStoredLastActive();
      if (last > 0 && Date.now() - last > SESSION_IDLE_MS) {
        void signOutUser(
          'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
        );
        return;
      }
      void sendHeartbeat();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setStoredLastActive(Date.now());
      } else {
        checkTimeoutAndTouch();
      }
    };

    const onPageHide = () => {
      setStoredLastActive(Date.now());
    };

    window.addEventListener('pointerdown', checkTimeoutAndTouch, { passive: true });
    window.addEventListener('keydown', checkTimeoutAndTouch, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    const interval = window.setInterval(() => {
      const last = getStoredLastActive();
      if (last > 0 && Date.now() - last > SESSION_IDLE_MS) {
        void signOutUser(
          'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
        );
      }
    }, 30_000);

    return () => {
      window.removeEventListener('pointerdown', checkTimeoutAndTouch);
      window.removeEventListener('keydown', checkTimeoutAndTouch);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(interval);
    };
  }, [sessionUserId, signOutUser]);

  // Periodic notification check for plw.direktur & plw.naim (pending new registrations)
  const refreshPendingCount = useCallback(async () => {
    const roleNow = sessionUserRef.current?.role;
    if (roleNow !== 'direktur' && roleNow !== 'admin') return;
    try {
      const resp = await fetch('/api/accounts', {
        method: 'GET',
        credentials: 'include',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { pendingCount?: number };
      if (typeof data.pendingCount === 'number') {
        setPendingCount(data.pendingCount);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (sessionUser?.role !== 'direktur' && sessionUser?.role !== 'admin') return;
    void refreshPendingCount();
    const timer = window.setInterval(() => {
      void refreshPendingCount();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [sessionUser?.role, refreshPendingCount]);

  // Refresh current logged-in session user (picks up newly approved menus live)
  const refreshSessionUser = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'include',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        authenticated?: boolean;
        expired?: boolean;
        user?: AppSessionUser | null;
        pendingCount?: number;
      };
      if (data.expired) {
        await signOutUser(
          'Sesi Anda telah berakhir karena keluar lebih dari 6 jam. Silakan login kembali.'
        );
        return;
      }
      if (data.authenticated && data.user) {
        setSessionUser((prev) => {
          if (!prev) return data.user || null;
          if (prev.updatedAt === data.user!.updatedAt && prev.status === data.user!.status) {
            return prev;
          }
          return data.user!;
        });
        if (
          typeof data.pendingCount === 'number' &&
          (data.user.role === 'direktur' || data.user.role === 'admin')
        ) {
          setPendingCount(data.pendingCount);
        }
      }
    } catch {
      // ignore transient network error
    }
  }, [signOutUser]);

  useEffect(() => {
    if (!sessionUser || sessionUser.role !== 'karyawan') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshSessionUser();
      }
    }, 20_000);
    const onFocus = () => void refreshSessionUser();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [sessionUser?.id, sessionUser?.role, refreshSessionUser]);

  const loginWithCredentials = async (
    username: string,
    password: string,
    options?: { skipGlobalError?: boolean }
  ) => {
    if (!options?.skipGlobalError) {
      setAuthError(null);
      setSessionExpiredNotice(null);
    }
    setAuthLoading(true);
    try {
      const firebaseIdToken = auth.currentUser?.emailVerified
        ? await auth.currentUser.getIdToken().catch(() => undefined)
        : undefined;
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ username, password, firebaseIdToken }),
      });
      const data = (await resp.json()) as {
        authenticated?: boolean;
        user?: AppSessionUser;
        pendingCount?: number;
        error?: string;
        code?: string;
      };
      if (!resp.ok || !data.authenticated || !data.user) {
        const msg = data.error || 'Gagal login. Periksa username dan password Anda.';
        if (!options?.skipGlobalError) setAuthError(msg);
        return { ok: false, error: msg, code: data.code };
      }
      const now = Date.now();
      setStoredLastActive(now);
      lastHeartbeatRef.current = now;
      setAuthError(null);
      setSessionExpiredNotice(null);
      setSessionUser(data.user);
      setPendingCount(data.pendingCount || 0);

      // Server sync activates automatically after login; Google Cloud Firestore link stays optional via the banner button
      if (auth.currentUser?.emailVerified) {
        setGoogleAutoLinkStatus('linked');
        setGoogleAutoLinkMessage(null);
      } else {
        setGoogleAutoLinkStatus('idle');
        setGoogleAutoLinkMessage(null);
      }

      return { ok: true, user: data.user };
    } catch {
      const msg = 'Tidak dapat terhubung ke server login. Silakan coba lagi.';
      if (!options?.skipGlobalError) setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithGoogle = async (options?: {
    expectedUsername?: string;
    loginHint?: string;
    keepCurrentSessionOnFail?: boolean;
  }) => {
    const keepCurrent = Boolean(options?.keepCurrentSessionOnFail);
    if (!keepCurrent) {
      setAuthError(null);
      setSessionExpiredNotice(null);
    }
    setAuthLoading(true);
    try {
      const provider = createGoogleProvider({
        forceSelectAccount: true,
        loginHint: options?.loginHint,
      });
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      if (!user.emailVerified || !user.email) {
        if (!keepCurrent) await signOut(auth).catch(() => {});
        const msg = 'Email akun Google Anda belum terverifikasi.';
        if (!keepCurrent) setAuthError(msg);
        return { ok: false, error: msg };
      }
      const idToken = await user.getIdToken(true);

      const resp = await fetch('/api/auth/google-login', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ idToken }),
      });
      const data = (await resp.json()) as {
        authenticated?: boolean;
        restoredFromCloud?: boolean;
        user?: AppSessionUser;
        pendingCount?: number;
        error?: string;
        code?: string;
      };
      if (!resp.ok || !data.authenticated || !data.user) {
        if (!keepCurrent) await signOut(auth).catch(() => {});
        const msg = data.error || 'Gagal masuk dengan akun Google.';
        if (!keepCurrent) setAuthError(msg);
        return { ok: false, error: msg, code: data.code };
      }
      if (
        options?.expectedUsername &&
        data.user.username.toLowerCase() !== options.expectedUsername.toLowerCase()
      ) {
        const msg = `Akun Google yang dipilih terhubung ke @${data.user.username}, bukan @${options.expectedUsername}. Silakan pilih akun Google yang sesuai.`;
        if (!keepCurrent) setAuthError(msg);
        return { ok: false, error: msg, code: 'SWITCH_USER_MISMATCH' };
      }
      await provisionFirebaseProfile(user);
      void syncCloudAccountToFirestore(data.user, { syncAvatar: Boolean(data.user.avatarUrl) }).catch(() => {});
      const now = Date.now();
      setStoredLastActive(now);
      lastHeartbeatRef.current = now;
      setAuthError(null);
      setSessionExpiredNotice(null);
      setSessionUser(data.user);
      setPendingCount(data.pendingCount || 0);
      setGoogleAutoLinkStatus('linked');
      setGoogleAutoLinkMessage(null);
      return { ok: true, user: data.user, restoredFromCloud: Boolean(data.restoredFromCloud) };
    } catch (err) {
      const parsed = formatGoogleAuthError(err);
      const loginMsg =
        parsed.status === 'cancelled'
          ? 'Login dengan akun Google dibatalkan.'
          : parsed.status === 'blocked'
            ? 'Browser memblokir jendela Google. Izinkan pop-up lalu klik kembali "Masuk dengan Akun Google".'
            : parsed.message;
      if (!keepCurrent) setAuthError(loginMsg);
      return { ok: false, error: loginMsg };
    } finally {
      setAuthLoading(false);
    }
  };

  const syncAccountToCloud = useCallback(
    async (
      account: AppSessionUser,
      options?: { syncAvatar?: boolean; avatarOverride?: string | null }
    ) => {
      if (!auth.currentUser?.emailVerified) return;
      await syncCloudAccountToFirestore(account, options);
    },
    []
  );

  const deleteAccountFromCloud = useCallback(async (accountId: string) => {
    if (!auth.currentUser?.emailVerified) return;
    await deleteCloudAccountFromFirestore(accountId);
  }, []);

  const reconcileAccountsFromCloud = useCallback(async () => {
    if (!auth.currentUser?.emailVerified) {
      return {
        ok: false,
        restoredCount: 0,
        updatedCount: 0,
        pushedCount: 0,
        error: 'Hubungkan akun Google terlebih dahulu.',
      };
    }
    try {
      await provisionFirebaseProfile(auth.currentUser);
      const idToken = await auth.currentUser.getIdToken(true);
      const resp = await fetch('/api/accounts/reconcile-from-cloud', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ idToken }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        cloudAdminMissing?: boolean;
        restoredCount?: number;
        updatedCount?: number;
        accounts?: AppSessionUser[];
        pendingCount?: number;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        return {
          ok: false,
          restoredCount: 0,
          updatedCount: 0,
          pushedCount: 0,
          error: data.error || 'Gagal menyinkronkan akun dari cloud.',
        };
      }
      if (typeof data.pendingCount === 'number') {
        setPendingCount(data.pendingCount);
      }
      if (data.cloudAdminMissing) {
        const activeAcc = sessionUserRef.current;
        if (activeAcc) {
          await syncCloudAccountToFirestore(activeAcc, {
            syncAvatar: Boolean(activeAcc.avatarUrl),
          }).catch(() => {});
        }
        setCloudSyncVersion((v) => v + 1);
        return {
          ok: true,
          cloudAdminMissing: true,
          restoredCount: 0,
          updatedCount: 0,
          pushedCount: activeAcc ? 1 : 0,
        };
      }
      const list = Array.isArray(data.accounts) ? data.accounts : [];
      let pushedCount = 0;
      const myUid = auth.currentUser.uid;
      for (const acc of list) {
        await syncCloudAccountToFirestore(acc, {
          syncAvatar: Boolean(acc.avatarUrl),
        });
        // Ensure approved Direktur Google accounts also get permanent Admin record in Firestore Rules
        if (
          acc.role === 'direktur' &&
          acc.status === 'approved' &&
          acc.googleUid &&
          acc.googleUid !== myUid
        ) {
          try {
            await updateUserRoleByAdmin(acc.googleUid, 'admin', myUid);
          } catch {
            // Non-fatal if caller is not yet an admin in rules
          }
        }
        pushedCount += 1;
      }
      setCloudSyncVersion((v) => v + 1);
      return {
        ok: true,
        restoredCount: data.restoredCount || 0,
        updatedCount: data.updatedCount || 0,
        pushedCount,
      };
    } catch {
      return {
        ok: false,
        restoredCount: 0,
        updatedCount: 0,
        pushedCount: 0,
        error: 'Gagal terhubung ke server saat sinkronisasi akun cloud.',
      };
    }
  }, [provisionFirebaseProfile]);

  const verifyGoogleForRegister = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!user.emailVerified || !user.email) {
        await signOut(auth);
        const msg = 'Email akun Google Anda belum terverifikasi.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      const idToken = await user.getIdToken(true);

      // Check if this Google account was already registered
      const statusResp = await fetch('/api/accounts/status', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ idToken }),
      });
      const statusData = (await statusResp.json()) as {
        registered?: boolean;
        account?: AppSessionUser | null;
      };
      if (statusData.account?.status === 'approved') {
        await provisionFirebaseProfile(user);
      }

      return {
        ok: true,
        data: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0] || 'Karyawan TIKI',
          photoURL: user.photoURL || undefined,
          idToken,
          existingAccount: statusData.account || null,
        },
      };
    } catch (err) {
      const parsed = formatGoogleAuthError(err);
      setAuthError(parsed.message);
      return { ok: false, error: parsed.message };
    } finally {
      setAuthLoading(false);
    }
  };

  const checkRegistrationStatus = async (overrideIdToken?: string) => {
    try {
      const token = overrideIdToken || (auth.currentUser ? await auth.currentUser.getIdToken(true) : '');
      if (!token) {
        return { ok: false, account: null, error: 'Silakan verifikasi akun Google terlebih dahulu.' };
      }
      const resp = await fetch('/api/accounts/status', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ idToken: token }),
      });
      const data = (await resp.json()) as {
        account?: AppSessionUser | null;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, account: null, error: data.error || 'Gagal memeriksa status akun.' };
      }
      return { ok: true, account: data.account || null };
    } catch {
      return { ok: false, account: null, error: 'Gagal memeriksa status persetujuan.' };
    }
  };

  const registerWithGoogle = async (params: {
    idToken: string;
    username: string;
    password: string;
    displayName: string;
  }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const resp = await fetch('/api/accounts/register', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify(params),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        account?: AppSessionUser;
        message?: string;
        error?: string;
      };
      if (!resp.ok) {
        const msg = data.error || 'Pendaftaran gagal. Silakan periksa kembali data Anda.';
        setAuthError(msg);
        return { ok: false, account: data.account, error: msg };
      }
      if (data.account && auth.currentUser?.emailVerified) {
        await provisionFirebaseProfile(auth.currentUser).catch(() => {});
        await syncCloudAccountToFirestore(data.account, { syncAvatar: false }).catch(() => {});
      }
      return {
        ok: true,
        account: data.account,
        message:
          data.message ||
          'Pendaftaran berhasil dikirim. Status menunggu izin akses dari DIREKTUR TIKI PLW.',
      };
    } catch {
      const msg = 'Tidak dapat terhubung ke server pendaftaran.';
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthLoading(false);
    }
  };

  const syncAllCloud = useCallback(
    async (options?: {
      forceSelectAccount?: boolean;
      loginHint?: string;
      autoAttempt?: boolean;
      linkServerEmail?: boolean;
      reconcileAccounts?: boolean;
    }) => {
      if (linkingInFlightRef.current) {
        return { ok: false, error: 'Sinkronisasi Google sedang berlangsung.' };
      }
      linkingInFlightRef.current = true;
      setCloudSyncBusy(true);
      setAuthError(null);
      setGoogleAutoLinkStatus('linking');
      setGoogleAutoLinkMessage(
        options?.autoAttempt
          ? 'Menghubungkan akun Google secara otomatis untuk sinkronisasi cloud...'
          : 'Menghubungkan & menyinkronkan akun Google ke Cloud Firestore...'
      );

      try {
        let user: User | null = auth.currentUser;
        const needPopup = Boolean(options?.forceSelectAccount) || !user || !user.emailVerified;
        if (needPopup) {
          const provider = createGoogleProvider({
            loginHint: options?.loginHint ?? sessionUserRef.current?.googleEmail,
            forceSelectAccount: options?.forceSelectAccount !== false && !options?.autoAttempt,
          });
          const result = await signInWithPopup(auth, provider);
          user = result.user;
        }
        if (!user || !user.emailVerified) {
          setGoogleAutoLinkStatus('error');
          setGoogleAutoLinkMessage('Email akun Google belum terverifikasi.');
          return { ok: false, error: 'Email akun Google belum terverifikasi.' };
        }

        // 1. Provision Firestore /users/{uid}, /users/{uid}/private/info, and /admins/{uid} (for bootstrap admins)
        await provisionFirebaseProfile(user);
        setFirebaseUser(user);
        setGoogleAutoLinkStatus('linked');
        setGoogleAutoLinkMessage(null);

        const activeSession = sessionUserRef.current;
        let currentAccount = activeSession;
        let gmailLinked = Boolean(activeSession?.googleEmail);
        let gmailMessage: string | undefined;

        // 2. Link Gmail on the app account profile in the same click (so Settings & Kelola Akun stay 100% synced)
        const shouldLinkEmail =
          options?.linkServerEmail !== false &&
          Boolean(activeSession) &&
          (options?.forceSelectAccount || !activeSession?.googleEmail);

        if (shouldLinkEmail && activeSession) {
          try {
            const idToken = await user.getIdToken(true);
            const resp = await fetch('/api/auth/email/link-google', {
              method: 'POST',
              headers: JSON_HEADERS,
              credentials: 'include',
              body: JSON.stringify({ idToken }),
            });
            const data = (await resp.json()) as {
              ok?: boolean;
              user?: AppSessionUser;
              error?: string;
            };
            if (resp.ok && data.user) {
              currentAccount = data.user;
              setSessionUser(data.user);
              gmailLinked = true;
            } else if (resp.status === 409) {
              gmailMessage =
                data.error || 'Akun Google ini sudah terhubung dengan akun pengguna lain.';
            }
          } catch {
            // Non-fatal: keep Firestore cloud sync connected even if email link failed
          }
        }

        // 3. Push the signed-in account snapshot into Cloud Firestore
        if (currentAccount) {
          await syncCloudAccountToFirestore(currentAccount, {
            syncAvatar: Boolean(currentAccount.avatarUrl),
          });
        }

        // 4. For Direktur / Admin, reconcile ALL accounts & avatars with Cloud Firestore
        const isMgr =
          currentAccount?.role === 'direktur' || currentAccount?.role === 'admin';
        let reconciled:
          | { restoredCount: number; updatedCount: number; pushedCount: number }
          | undefined;
        let cloudAdminMissing = false;
        let reconcileErr: string | undefined;

        if (options?.reconcileAccounts !== false && isMgr) {
          const rec = await reconcileAccountsFromCloud();
          if (rec.ok) {
            cloudAdminMissing = Boolean(rec.cloudAdminMissing);
            if (!rec.cloudAdminMissing) {
              reconciled = {
                restoredCount: rec.restoredCount,
                updatedCount: rec.updatedCount,
                pushedCount: rec.pushedCount,
              };
            }
          } else {
            reconcileErr = rec.error;
          }
        } else {
          setCloudSyncVersion((v) => v + 1);
        }

        void refreshAvatars();
        if (isMgr) {
          void refreshPendingCount();
        }

        if (reconcileErr && options?.reconcileAccounts === true) {
          return {
            ok: false,
            email: user.email || undefined,
            gmailLinked,
            gmailMessage,
            error: reconcileErr,
          };
        }

        return {
          ok: true,
          email: user.email || undefined,
          gmailLinked,
          gmailMessage,
          cloudAdminMissing,
          reconciled,
        };
      } catch (err) {
        const parsed = formatGoogleAuthError(err);
        setGoogleAutoLinkStatus(parsed.status);
        setGoogleAutoLinkMessage(parsed.message);
        return { ok: false, error: parsed.message };
      } finally {
        linkingInFlightRef.current = false;
        setCloudSyncBusy(false);
      }
    },
    [provisionFirebaseProfile, reconcileAccountsFromCloud]
  );

  const linkGoogleForSync = useCallback(
    async (options?: { loginHint?: string; autoAttempt?: boolean }): Promise<boolean> => {
      const res = await syncAllCloud({
        loginHint: options?.loginHint,
        autoAttempt: options?.autoAttempt,
        forceSelectAccount: !options?.autoAttempt && !auth.currentUser?.emailVerified,
        linkServerEmail: true,
        reconcileAccounts: false,
      });
      return res.ok;
    },
    [syncAllCloud]
  );

  const syncFirestoreUserActive = async (googleUid: string, isActive: boolean) => {
    if (!auth.currentUser || !googleUid) return;
    try {
      await updateDoc(doc(db, 'users', googleUid), {
        isActive,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if current Google account isn't Firestore admin
    }
  };

  const syncFirestoreUserRole = async (googleUid: string, targetRole: 'admin' | 'karyawan') => {
    if (!auth.currentUser || !googleUid || googleUid === auth.currentUser.uid) return;
    try {
      await updateUserRoleByAdmin(googleUid, targetRole, auth.currentUser.uid);
    } catch {
      // Non-fatal if current Google account isn't Firestore admin
    }
  };

  const refreshAvatars = useCallback(async () => {
    if (!sessionUserRef.current) return;
    try {
      const resp = await fetch('/api/accounts/avatars', {
        credentials: 'include',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok?: boolean;
        avatars?: Array<{
          id: string;
          googleUid?: string;
          username: string;
          displayName: string;
          avatarUrl?: string;
        }>;
      };
      if (data.ok && Array.isArray(data.avatars)) {
        let merged = data.avatars;
        if (auth.currentUser?.emailVerified) {
          const cloudAvatars = await fetchAllCloudAvatarsFromFirestore();
          if (cloudAvatars.length > 0) {
            const byId = new Map(cloudAvatars.map((c) => [c.id, c.avatarUrl]));
            merged = data.avatars.map((a) => ({
              ...a,
              avatarUrl: a.avatarUrl || byId.get(a.id),
            }));
          }
        }
        setAvatarEntries(merged);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    if (!sessionUserId) return;
    void refreshAvatars();
    const timer = window.setInterval(() => {
      void refreshAvatars();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [sessionUserId, refreshAvatars]);

  const resolveUserAvatar = useCallback(
    (query: { uid?: string | null; username?: string | null; name?: string | null }) => {
      const uid = (query.uid || '').trim();
      const uname = (query.username || '').trim().toLowerCase();
      const dname = (query.name || '').trim().toLowerCase();

      if (uid) {
        const byUid = avatarEntries.find((a) => a.id === uid || a.googleUid === uid);
        if (byUid) return byUid;
      }
      if (uname) {
        const byUname = avatarEntries.find((a) => a.username.toLowerCase() === uname);
        if (byUname) return byUname;
      }
      if (dname) {
        const byName = avatarEntries.find((a) => a.displayName.trim().toLowerCase() === dname);
        if (byName) return byName;
      }
      return null;
    },
    [avatarEntries]
  );

  const updateProfileAvatar = async (
    avatarDataUrl: string | null
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const resp = await fetch('/api/auth/avatar', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ avatarDataUrl: avatarDataUrl ?? '' }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        user?: AppSessionUser;
        error?: string;
      };
      if (!resp.ok || !data.user) {
        return { ok: false, error: data.error || 'Gagal menyimpan foto profil.' };
      }
      setSessionUser(data.user);
      if (auth.currentUser?.emailVerified) {
        void syncCloudAccountToFirestore(data.user, {
          syncAvatar: true,
          avatarOverride: avatarDataUrl ?? null,
        });
      }
      void refreshAvatars();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server untuk menyimpan foto.' };
    }
  };

  const requestMenuAccess = async (
    route: LockableMenuRoute,
    reason?: string
  ): Promise<{ ok: boolean; error?: string; alreadyAllowed?: boolean }> => {
    try {
      const resp = await fetch('/api/menu-requests', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ route, reason: (reason || '').trim() }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        alreadyAllowed?: boolean;
        user?: AppSessionUser;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal mengajukan akses menu.' };
      }
      if (data.user) {
        setSessionUser(data.user);
        if (auth.currentUser?.emailVerified) {
          void syncCloudAccountToFirestore(data.user);
        }
      }
      return { ok: true, alreadyAllowed: data.alreadyAllowed };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const cancelMenuRequest = async (
    route: LockableMenuRoute
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const resp = await fetch(`/api/menu-requests/${encodeURIComponent(route)}/cancel`, {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        user?: AppSessionUser;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal membatalkan pengajuan.' };
      }
      if (data.user) {
        setSessionUser(data.user);
        if (auth.currentUser?.emailVerified) {
          void syncCloudAccountToFirestore(data.user);
        }
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const requestFullAccess = async (
    reason?: string
  ): Promise<{ ok: boolean; error?: string; alreadyAllowed?: boolean }> => {
    try {
      const resp = await fetch('/api/full-access-requests', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ reason: (reason || '').trim() }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        alreadyAllowed?: boolean;
        user?: AppSessionUser;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal mengajukan akses penuh.' };
      }
      if (data.user) {
        setSessionUser(data.user);
        if (auth.currentUser?.emailVerified) {
          void syncCloudAccountToFirestore(data.user);
        }
      }
      return { ok: true, alreadyAllowed: data.alreadyAllowed };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const cancelFullAccessRequest = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const resp = await fetch('/api/full-access-requests/cancel', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        user?: AppSessionUser;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal membatalkan pengajuan.' };
      }
      if (data.user) {
        setSessionUser(data.user);
        if (auth.currentUser?.emailVerified) {
          void syncCloudAccountToFirestore(data.user);
        }
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const role: UserRole = sessionUser?.role || 'karyawan';
  const isDirektur = role === 'direktur';
  const isAdmin = role === 'direktur' || role === 'admin';
  const canAccessFullMenu = isDirektur || isAdmin;
  const profile = sessionUser ? toCompatProfile(sessionUser) : null;
  const firebaseLinked = Boolean(firebaseUser && firebaseUser.emailVerified);

  const canAccessRoute = useCallback(
    (route: string): boolean => {
      if (!sessionUser) return false;
      if (sessionUser.role === 'direktur' || sessionUser.role === 'admin') return true;
      if (
        route === 'daily' ||
        route === 'corporate' ||
        route === 'cod' ||
        route === 'brankas' ||
        route === 'utang' ||
        route === 'settings' ||
        route === 'guide' ||
        route === 'trash'
      ) {
        return true;
      }
      return Boolean(
        Array.isArray(sessionUser.allowedMenus) &&
          sessionUser.allowedMenus.includes(route as LockableMenuRoute)
      );
    },
    [sessionUser]
  );

  const updateProfileInfo = async (payload: {
    displayName?: string;
    branch?: string;
    department?: string;
    preferences?: AppSessionUser['preferences'];
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const resp = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as { ok?: boolean; user?: AppSessionUser; error?: string };
      if (!resp.ok || !data.user) {
        return { ok: false, error: data.error || 'Gagal menyimpan perubahan profil.' };
      }
      setSessionUser(data.user);
      if (auth.currentUser?.emailVerified) {
        void syncCloudAccountToFirestore(data.user, { syncAvatar: Boolean(data.user.avatarUrl) });
      }
      void refreshAvatars();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const changeUsername = async (
    newUsername: string,
    currentPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const resp = await fetch('/api/auth/username', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ newUsername, currentPassword }),
      });
      const data = (await resp.json()) as { ok?: boolean; user?: AppSessionUser; error?: string };
      if (!resp.ok || !data.user) {
        return { ok: false, error: data.error || 'Gagal mengubah username.' };
      }
      setSessionUser(data.user);
      if (auth.currentUser?.emailVerified) {
        void syncCloudAccountToFirestore(data.user);
      }
      void refreshAvatars();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const linkGoogleAccountForVerification = async (options?: {
    forceSelectAccount?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await syncAllCloud({
      forceSelectAccount: options?.forceSelectAccount ?? false,
      linkServerEmail: true,
      reconcileAccounts: false,
    });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Gagal menghubungkan akun Google.' };
    }
    if (!res.gmailLinked && res.gmailMessage) {
      return { ok: false, error: res.gmailMessage };
    }
    return { ok: true };
  };

  const sendPasswordChangeOtp = async (): Promise<{
    ok: boolean;
    maskedEmail?: string;
    smtpConfigured?: boolean;
    error?: string;
  }> => {
    try {
      const resp = await fetch('/api/auth/email/send-verification', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        maskedEmail?: string;
        smtpConfigured?: boolean;
        error?: string;
      };
      if (!resp.ok) {
        return {
          ok: false,
          smtpConfigured: data.smtpConfigured,
          error: data.error || 'Gagal mengirim kode verifikasi ke Gmail.',
        };
      }
      return { ok: true, maskedEmail: data.maskedEmail, smtpConfigured: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const changePassword = async (params: {
    newPassword: string;
    currentPassword?: string;
    otpCode?: string;
    useGooglePopup?: boolean;
  }): Promise<{ ok: boolean; message?: string; error?: string }> => {
    try {
      let googleIdToken: string | undefined;
      if (params.useGooglePopup) {
        const provider = sessionUser?.googleEmail
          ? createGoogleProvider({ loginHint: sessionUser.googleEmail })
          : googleProvider;
        const cred = await signInWithPopup(auth, provider);
        googleIdToken = await cred.user.getIdToken(true);
      }
      const firebaseIdToken =
        !googleIdToken && auth.currentUser?.emailVerified
          ? await auth.currentUser.getIdToken().catch(() => undefined)
          : undefined;
      const resp = await fetch('/api/auth/password/change', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({
          newPassword: params.newPassword,
          currentPassword: params.currentPassword,
          otpCode: params.otpCode,
          googleIdToken,
          firebaseIdToken,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; message?: string; error?: string };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal mengganti password.' };
      }
      return { ok: true, message: data.message || 'Password berhasil diperbarui.' };
    } catch (err) {
      if (params.useGooglePopup) {
        return { ok: false, error: formatGoogleAuthError(err).message };
      }
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const deleteOwnAccount = async (params: {
    currentPassword?: string;
    useGooglePopup?: boolean;
  }): Promise<{ ok: boolean; message?: string; error?: string; code?: string }> => {
    try {
      let googleIdToken: string | undefined;
      if (params.useGooglePopup) {
        const provider = sessionUser?.googleEmail
          ? createGoogleProvider({ loginHint: sessionUser.googleEmail })
          : googleProvider;
        const cred = await signInWithPopup(auth, provider);
        googleIdToken = await cred.user.getIdToken(true);
      }
      const firebaseIdToken =
        !googleIdToken && auth.currentUser?.emailVerified
          ? await auth.currentUser.getIdToken().catch(() => undefined)
          : undefined;
      const resp = await fetch('/api/auth/account/delete', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: params.currentPassword,
          googleIdToken,
          firebaseIdToken,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        code?: string;
      };
      if (!resp.ok) {
        return {
          ok: false,
          code: data.code,
          error: data.error || 'Gagal menghapus akun.',
        };
      }
      if (sessionUser?.username) {
        forgetRememberedAccount(sessionUser.username);
      }
      setSessionUser(null);
      setPendingCount(0);
      clearStoredLastActive();
      setGoogleAutoLinkStatus('idle');
      setGoogleAutoLinkMessage(null);
      await signOut(auth).catch(() => {});
      return { ok: true, message: data.message || 'Akun berhasil dihapus.' };
    } catch (err) {
      if (params.useGooglePopup) {
        return { ok: false, error: formatGoogleAuthError(err).message };
      }
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const requestPasswordResetOtp = async (identifier: string) => {
    try {
      const resp = await fetch('/api/auth/forgot-password/request', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ identifier }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        smtpConfigured?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, smtpConfigured: data.smtpConfigured, error: data.error || 'Gagal mengirim kode reset.' };
      }
      return { ok: true, smtpConfigured: data.smtpConfigured, message: data.message };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const confirmPasswordResetOtp = async (identifier: string, code: string, newPassword: string) => {
    try {
      const resp = await fetch('/api/auth/forgot-password/confirm', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      const data = (await resp.json()) as { ok?: boolean; username?: string; message?: string; error?: string };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal mereset password.' };
      }
      return { ok: true, username: data.username, message: data.message };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server.' };
    }
  };

  const resetPasswordWithGoogle = async (newPassword: string) => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken(true);
      const resp = await fetch('/api/auth/forgot-password/google-reset', {
        method: 'POST',
        headers: JSON_HEADERS,
        credentials: 'include',
        body: JSON.stringify({ idToken, newPassword }),
      });
      const data = (await resp.json()) as { ok?: boolean; username?: string; message?: string; error?: string };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Gagal mereset password dengan akun Google.' };
      }
      return { ok: true, username: data.username, message: data.message };
    } catch (err) {
      return { ok: false, error: formatGoogleAuthError(err).message };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        sessionUser,
        profile,
        role,
        isDirektur,
        isAdmin,
        canAccessFullMenu,
        authReady,
        authLoading,
        authError,
        sessionExpiredNotice,
        pendingCount,
        firebaseUser,
        firebaseReady,
        firebaseLinked,
        isFirestoreAdmin,
        firestoreProfileReady,
        firestoreProfileError,
        cloudSyncVersion,
        cloudSyncBusy,
        googleAutoLinkStatus,
        googleAutoLinkMessage,
        ensureFirebaseProfileReady,
        loginWithCredentials,
        loginWithGoogle,
        reconcileAccountsFromCloud,
        syncAllCloud,
        syncAccountToCloud,
        deleteAccountFromCloud,
        verifyGoogleForRegister,
        checkRegistrationStatus,
        registerWithGoogle,
        linkGoogleForSync,
        refreshPendingCount,
        refreshSessionUser,
        canAccessRoute,
        requestMenuAccess,
        cancelMenuRequest,
        requestFullAccess,
        cancelFullAccessRequest,
        syncFirestoreUserActive,
        syncFirestoreUserRole,
        updateProfileAvatar,
        resolveUserAvatar,
        refreshAvatars,
        updateSessionUserLocal: (u) => setSessionUser(u),
        updateProfileInfo,
        changeUsername,
        linkGoogleAccountForVerification,
        sendPasswordChangeOtp,
        changePassword,
        deleteOwnAccount,
        requestPasswordResetOtp,
        confirmPasswordResetOtp,
        resetPasswordWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
        clearExpiredNotice: () => setSessionExpiredNotice(null),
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
