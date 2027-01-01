import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Menu,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Bell,
  Lock,
  Clock,
  Send,
  RefreshCw,
  XCircle,
  CloudOff,
  Crown,
  Palette,
  RotateCcw,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import {
  Sidebar,
  TopThemeNavBar,
  isTopNavShell,
  type ActiveRoute,
} from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { DailyReportView } from './components/DailyReportView';
import { CorporateView } from './components/CorporateView';
import { CodView } from './components/CodView';
import { SubAgenView } from './components/SubAgenView';
import { KeuanganKhususView } from './components/KeuanganKhususView';
import { BrankasView, type VaultEntryInput } from './components/BrankasView';
import { UtangView, type UtangFocusTarget } from './components/UtangView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { AnnualReportView } from './components/AnnualReportView';
import { SettingsView } from './components/SettingsView';
import { GuideView } from './components/GuideView';
import { TrashView } from './components/TrashView';
import { AccountApprovalsModal } from './components/AccountApprovalsModal';
import { ProfilePhotoModal } from './components/ProfilePhotoModal';
import { SwitchAccountModal } from './components/SwitchAccountModal';
import { ManageAccountModal } from './components/ManageAccountModal';
import type { SwitchAccountEntry } from './lib/rememberedAccounts';
import { HolidayBannerStrip } from './components/HolidayDecorations';
import { ThemeAmbientBackdrop, ThemeBottomShowcase } from './components/ThemeShellDecorations';
import { LiveClockWeatherWidget } from './components/LiveClockWeatherWidget';
import { TikiLogo } from './components/TikiLogo';
import { TikiMascotSvg } from './components/TikiMascotSvg';
import { MarqueeText } from './components/MarqueeText';
import { WelcomeSplashOverlay } from './components/WelcomeSplashOverlay';
import { useLiveWeatherClock } from './hooks/useLiveWeatherClock';
import {
  THEME_PREVIEW_EVENT,
  formatIsoShortId,
  getActiveHolidayTheme,
  getRouteMotionClass,
  getThemePreviewDateISO,
  getThemePreviewPresets,
  setThemePreviewDateISO,
} from './lib/holidayTheme';
import { applyDocumentThemeVars, resolveThemeArtDirection } from './lib/themeArtDirection';
import { setReportDownloaderName } from './lib/reportCanvasTheme';
import { db } from './lib/firebase';
import { getTodayISO } from './lib/formatters';
import {
  addCustomCategoryInFirestore,
  addCustomSubAgenInFirestore,
  addCustomVaultCategoryInFirestore,
  addDebtPaymentInFirestore,
  createCorporateCompany,
  createDebtInFirestore,
  createTransaction,
  createVaultEntryInFirestore,
  deleteCorporateCompany,
  deleteCustomCategoryInFirestore,
  deleteCustomSubAgenInFirestore,
  deleteCustomVaultCategoryInFirestore,
  deleteDebtPaymentInFirestore,
  deleteDebtToTrashInFirestore,
  deleteTransactionToTrashInFirestore,
  deleteVaultEntriesByDebtInFirestore,
  deleteVaultEntryInFirestore,
  hydrateFirestoreDebt,
  hydrateFirestoreVaultEntry,
  sortTransactionsDesc,
  summarizeBackupFinanceStore,
  syncBackupFinanceStoreToFirestore,
  updateCorporateCompany,
  updateDebtStatusInFirestore,
  updateTransaction,
  updateTransactionStatus,
  updateVaultEntryInFirestore,
  type FinanceStoreSummary,
} from './lib/firestoreService';
import {
  addCustomCategoryServer,
  addDebtPaymentServer,
  addCustomSubAgenServer,
  addVaultCategoryServer,
  connectLiveFinanceStream,
  createCorporateCompanyServer,
  createDebtServer,
  createTransactionServer,
  createVaultEntryServer,
  deleteCorporateCompanyServer,
  deleteDebtPaymentServer,
  deleteDebtServer,
  deleteCustomCategoryServer,
  deleteCustomSubAgenServer,
  deleteTransactionServer,
  deleteVaultCategoryServer,
  deleteVaultEntryServer,
  exportFullBackupServer,
  fetchServerSnapshot,
  fetchVaultEntriesServer,
  saveDailyNoteServer,
  updateCorporateCompanyServer,
  updateDebtStatusServer,
  updateTransactionServer,
  updateTransactionStatusServer,
  updateVaultEntryServer,
} from './lib/serverSync';
import { computeVaultSummary } from './lib/vaultMetrics';
import {
  DAILY_MENU_ID,
  LOCKABLE_MENU_ITEMS,
  formatVaultSourceLabel,
  getDebtRemainingAmount,
  isMonthlyDirectorTransaction,
  type CorporateCompany,
  type DailyNote,
  type DebtRecord,
  type FinanceMenu,
  type FinancialTransaction,
  type LockableMenuRoute,
  type PaymentMethod,
  type TransactionStatus,
  type VaultEntry,
} from './types/finance';

function buildYearOptions(selectedYear: number): number[] {
  const currentYear = new Date().getFullYear();
  const minYear = Math.min(2000, selectedYear);
  const maxYear = Math.max(currentYear + 50, selectedYear + 10);
  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y += 1) {
    years.push(y);
  }
  return years;
}

const LOCKABLE_ROUTE_META = new Map<LockableMenuRoute, { label: string; description: string }>([
  [
    'dashboard',
    {
      label: 'Dasbor Keuangan',
      description: 'Ringkasan KPI, grafik pemasukan & pengeluaran, dan ikhtisar saldo kas cabang.',
    },
  ],
  [
    'sub_agen',
    {
      label: 'Rekap Sub Agen',
      description: 'Rincian pengeluaran dan diagram distribusi untuk seluruh kota sub agen.',
    },
  ],
  [
    'khusus',
    {
      label: 'Keuangan Khusus',
      description: 'Input dan rekap pemasukan/pengeluaran khusus manajemen cabang.',
    },
  ],
  [
    'monthly',
    {
      label: 'Rekapitulasi Bulanan',
      description: 'Rekap gabungan arus kas harian dan keuangan khusus per bulan.',
    },
  ],
  [
    'annual',
    {
      label: 'Rekapitulasi Tahunan',
      description: 'Laporan komprehensif dan perbandingan arus kas per tahun.',
    },
  ],
]);

function LockedMenuRequestCard({
  route,
  onBackToDaily,
  onToast,
}: {
  route: LockableMenuRoute;
  onBackToDaily: () => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}) {
  const {
    sessionUser,
    requestMenuAccess,
    cancelMenuRequest,
    requestFullAccess,
    refreshSessionUser,
  } = useAuth();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const meta = LOCKABLE_ROUTE_META.get(route) || {
    label: LOCKABLE_MENU_ITEMS.find((i) => i.route === route)?.label || route,
    description: 'Menu ini memerlukan izin akses tambahan dari Direktur atau Admin.',
  };

  const existingReq = (sessionUser?.menuRequests || []).find((r) => r.route === route);
  const isPending = existingReq?.status === 'pending';
  const isRejected = existingReq?.status === 'rejected';
  const fullAccessPending = sessionUser?.fullAccessRequest?.status === 'pending';

  const handleSubmit = async () => {
    setBusy(true);
    try {
      const res = await requestMenuAccess(route, reason);
      if (!res.ok) {
        onToast(res.error || 'Gagal mengajukan akses menu.', 'error');
        return;
      }
      if (res.alreadyAllowed) {
        onToast(`Menu "${meta.label}" sudah terbuka untuk akun Anda.`);
        return;
      }
      setReason('');
      onToast(
        `Pengajuan akses "${meta.label}" telah dikirim ke Direktur TIKI PLW & Admin (plw.naim).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await cancelMenuRequest(route);
      if (!res.ok) {
        onToast(res.error || 'Gagal membatalkan pengajuan.', 'error');
        return;
      }
      onToast(`Pengajuan akses "${meta.label}" dibatalkan.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckStatus = async () => {
    setBusy(true);
    try {
      await refreshSessionUser();
      onToast('Status izin akses akun telah diperbarui.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto mt-10 bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
      <div className="flex flex-col items-center text-center">
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
            isPending
              ? 'bg-amber-100 text-amber-700'
              : isRejected
                ? 'bg-red-100 text-red-700'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          {isPending ? (
            <Clock className="w-6 h-6" />
          ) : isRejected ? (
            <XCircle className="w-6 h-6" />
          ) : (
            <Lock className="w-6 h-6" />
          )}
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          {meta.label} — Menu Terkunci
        </h2>
        <p className="text-sm text-slate-600 mt-1.5">{meta.description}</p>
      </div>

      <div className="mt-6 space-y-4">
        {isPending ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Menunggu Izin dari DIREKTUR TIKI PLW / Admin (plw.naim)</span>
            </div>
            {existingReq?.reason && (
              <p className="text-amber-800">
                Alasan pengajuan: &ldquo;{existingReq.reason}&rdquo;
              </p>
            )}
            <p className="text-amber-700/90">
              Menu ini akan terbuka begitu pengajuan Anda disetujui.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckStatus()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                Periksa Status
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCancel()}
                className="px-3.5 py-2 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 font-semibold cursor-pointer disabled:opacity-50"
              >
                Batalkan Pengajuan
              </button>
            </div>
          </div>
        ) : (
          <>
            {isRejected && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>
                  Pengajuan sebelumnya ditolak oleh {existingReq?.decidedBy || 'Direktur/Admin'}. Anda dapat mengajukan ulang bila diperlukan.
                </span>
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor={`reason-${route}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Alasan / Kebutuhan Akses (opsional)
              </label>
              <textarea
                id={`reason-${route}`}
                rows={3}
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Diperlukan untuk pengecekan rekap bulanan cabang..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0040C0]/30 focus:border-[#0040C0] resize-none"
              />
              <p className="text-[11px] text-slate-400 text-right tabular-nums">
                {reason.length}/200
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubmit()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {busy ? 'Mengirim Pengajuan...' : `Ajukan Akses ${meta.label}`}
            </button>
          </>
        )}

        <div className="pt-3 border-t border-slate-100">
          {fullAccessPending ? (
            <div className="rounded-lg bg-purple-50 border border-purple-200 px-3 py-2 text-[11px] font-semibold text-purple-900 flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span>Pengajuan Akses Penuh (Setara Direktur) sedang menunggu persetujuan.</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await requestFullAccess(reason);
                  if (!res.ok) {
                    onToast(res.error || 'Gagal mengajukan akses penuh.', 'error');
                    return;
                  }
                  setReason('');
                  onToast('Pengajuan akses penuh (Setara Direktur) telah dikirim ke Direktur / Admin.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Crown className="w-3.5 h-3.5 text-purple-700" />
              Ajukan Akses Penuh (Setara Direktur)
            </button>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={onBackToDaily}
            className="text-xs font-semibold text-[#0040C0] hover:underline cursor-pointer"
          >
            ← Kembali ke Laporan Keuangan Harian
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkspaceShell() {
  const {
    sessionUser,
    firebaseUser,
    firebaseLinked,
    isFirestoreAdmin,
    firestoreProfileReady,
    firestoreProfileError,
    ensureFirebaseProfileReady,
    cloudSyncBusy,
    googleAutoLinkStatus,
    googleAutoLinkMessage,
    syncAllCloud,
    profile,
    role,
    isAdmin,
    isDirektur,
    canAccessFullMenu,
    canAccessRoute,
    authReady,
    pendingCount,
    refreshPendingCount,
    refreshSessionUser,
    refreshAvatars,
    reconcileAccountsFromCloud,
    syncAccountToCloud,
    signOutUser,
  } = useAuth();

  const initialToday = getTodayISO();
  const initialYear = Number(initialToday.slice(0, 4)) || new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(
    Number(initialToday.slice(5, 7)) || 1
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialToday);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [profilePhotoOpen, setProfilePhotoOpen] = useState(false);
  const [switchAccountOpen, setSwitchAccountOpen] = useState(false);
  const [switchAccountMode, setSwitchAccountMode] = useState<'list' | 'add'>('list');
  const [switchAccountTarget, setSwitchAccountTarget] = useState<SwitchAccountEntry | null>(null);
  const [manageAccountOpen, setManageAccountOpen] = useState(false);
  const [liveAccountsTick, setLiveAccountsTick] = useState(0);
  const [liveTrashTick, setLiveTrashTick] = useState(0);
  const liveWeather = useLiveWeatherClock();

  const [dailyMenu, setDailyMenu] = useState<FinanceMenu | null>(null);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [corporateCompanies, setCorporateCompanies] = useState<CorporateCompany[]>([]);
  const [serverDailyNotes, setServerDailyNotes] = useState<Record<string, DailyNote>>({});
  const [customDailyCategories, setCustomDailyCategories] = useState<string[]>([]);
  const [customKhususCategories, setCustomKhususCategories] = useState<string[]>([]);
  const [customSubAgens, setCustomSubAgens] = useState<string[]>([]);
  const [customVaultCategories, setCustomVaultCategories] = useState<string[]>([]);
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([]);
  const [vaultCloudDenied, setVaultCloudDenied] = useState(false);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [serverRecoverySummary, setServerRecoverySummary] = useState<FinanceStoreSummary | null>(null);
  const [missingServerTxCount, setMissingServerTxCount] = useState(0);
  const [pushingServerToCloud, setPushingServerToCloud] = useState(false);
  const [utangFocus, setUtangFocus] = useState<UtangFocusTarget | null>(null);
  const checkedServerRecoveryRef = useRef(false);
  const skipNextScrollTopRef = useRef(false);

  const openUtangWithFocus = useCallback((focus?: { scope?: 'daily' | 'khusus'; debtId?: string }) => {
    skipNextScrollTopRef.current = true;
    setUtangFocus({ scope: focus?.scope, debtId: focus?.debtId, ts: Date.now() });
    setActiveRoute('utang');
  }, []);

  useEffect(() => {
    if (skipNextScrollTopRef.current) {
      skipNextScrollTopRef.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeRoute]);

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [previewDateISO, setPreviewDateISOState] = useState<string | null>(() =>
    getThemePreviewDateISO()
  );
  useEffect(() => {
    const syncPreview = () => setPreviewDateISOState(getThemePreviewDateISO());
    window.addEventListener(THEME_PREVIEW_EVENT, syncPreview);
    window.addEventListener('storage', syncPreview);
    return () => {
      window.removeEventListener(THEME_PREVIEW_EVENT, syncPreview);
      window.removeEventListener('storage', syncPreview);
    };
  }, []);
  useEffect(() => {
    const active = getActiveHolidayTheme();
    applyDocumentThemeVars(active);
  }, [previewDateISO]);
  const previewPresets = useMemo(() => {
    if (!previewDateISO) return [];
    const yr = Number(previewDateISO.slice(0, 4)) || 2027;
    return getThemePreviewPresets(yr);
  }, [previewDateISO]);
  const currentPreviewIdx = previewDateISO
    ? previewPresets.findIndex((p) => p.dateISO === previewDateISO)
    : -1;
  const stepPreview = (delta: number) => {
    if (previewPresets.length === 0) return;
    const base = currentPreviewIdx >= 0 ? currentPreviewIdx : 0;
    const nextIdx = (base + delta + previewPresets.length) % previewPresets.length;
    setThemePreviewDateISO(previewPresets[nextIdx].dateISO);
  };
  const prevPendingRef = useRef(0);
  const initializedUserRef = useRef<string | null>(null);
  const selectedYearRef = useRef<number>(selectedYear);
  selectedYearRef.current = selectedYear;
  const sessionUserIdRef = useRef<string | null>(sessionUser?.id || null);
  sessionUserIdRef.current = sessionUser?.id || null;
  const isManagerRef = useRef<boolean>(isDirektur || isAdmin);
  isManagerRef.current = isDirektur || isAdmin;
  const cloudAccountSyncedForRef = useRef<string | null>(null);
  const vaultCloudDeniedRef = useRef<boolean>(vaultCloudDenied);
  vaultCloudDeniedRef.current = vaultCloudDenied;

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // Set default landing route ONCE per signed-in user (so karyawan can still click locked menus to request access)
  useEffect(() => {
    if (!sessionUser) {
      initializedUserRef.current = null;
      return;
    }
    if (initializedUserRef.current !== sessionUser.id) {
      initializedUserRef.current = sessionUser.id;
      if (canAccessRoute('dashboard')) {
        setActiveRoute('dashboard');
      } else {
        setActiveRoute('daily');
      }
    }
  }, [sessionUser, canAccessRoute]);

  // Notify plw.direktur & plw.naim when new pending account registrations OR menu requests arrive
  useEffect(() => {
    if ((isDirektur || isAdmin) && pendingCount > prevPendingRef.current) {
      showToast(
        `${pendingCount} permintaan akses akun/menu menunggu persetujuan DIREKTUR / ADMIN.`,
        'success'
      );
    }
    prevPendingRef.current = pendingCount;
  }, [isDirektur, isAdmin, pendingCount, showToast]);

  const yearOptions = useMemo(() => buildYearOptions(selectedYear), [selectedYear]);
  const selectedYearTransactions = useMemo(
    () => transactions.filter((tx) => tx.year === selectedYear),
    [transactions, selectedYear]
  );
  const dailyOnlyTransactions = useMemo(
    () => transactions.filter((tx) => !isMonthlyDirectorTransaction(tx)),
    [transactions]
  );
  const vaultSummary = useMemo(
    () => computeVaultSummary(vaultEntries, transactions, customVaultCategories),
    [vaultEntries, transactions, customVaultCategories]
  );

  const pendingMenuRoutes = useMemo(() => {
    const set = new Set<string>();
    for (const r of sessionUser?.menuRequests || []) {
      if (r.status === 'pending') set.add(r.route);
    }
    return set;
  }, [sessionUser?.menuRequests]);

  const effectiveUid = firebaseUser?.uid || sessionUser?.id || '';
  const effectiveName = sessionUser?.displayName || profile?.displayName || 'Pegawai TIKI';
  const canWriteVerifiedInCloud = isAdmin && (!firebaseLinked || isFirestoreAdmin);

  const assertCloudProfileReady = useCallback(async (): Promise<boolean> => {
    if (!firebaseLinked) return true;
    const status = await ensureFirebaseProfileReady();
    if (!status.ready) {
      throw new Error(
        status.error ||
          'Profil Cloud Firestore untuk akun Google ini belum siap. Silakan coba lagi atau hubungkan ulang akun Google.'
      );
    }
    return status.isAdmin;
  }, [firebaseLinked, ensureFirebaseProfileReady]);

  // Idempotent state updaters shared between local HTTP responses and real-time SSE broadcasts
  const upsertTxInState = useCallback((tx: FinancialTransaction) => {
    if (tx.year > selectedYearRef.current) return;
    setTransactions((prev) => {
      const idx = prev.findIndex((item) => item.id === tx.id);
      const next = idx >= 0 ? prev.map((item, i) => (i === idx ? tx : item)) : [tx, ...prev];
      return sortTransactionsDesc(next);
    });
  }, []);

  const removeTxInState = useCallback((txId: string) => {
    setTransactions((prev) => prev.filter((item) => item.id !== txId));
  }, []);

  const upsertCompanyInState = useCallback((company: CorporateCompany) => {
    setCorporateCompanies((prev) => {
      const idx = prev.findIndex((item) => item.id === company.id);
      const next = idx >= 0 ? prev.map((item, i) => (i === idx ? company : item)) : [...prev, company];
      return next.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    });
  }, []);

  const removeCompanyInState = useCallback((companyId: string) => {
    setCorporateCompanies((prev) => prev.filter((item) => item.id !== companyId));
  }, []);

  const upsertDebtInState = useCallback((debt: DebtRecord) => {
    setDebts((prev) => {
      const idx = prev.findIndex((item) => item.id === debt.id);
      const next = idx >= 0 ? prev.map((item, i) => (i === idx ? debt : item)) : [debt, ...prev];
      return next.sort((a, b) => b.borrowDate.localeCompare(a.borrowDate) || b.createdAtMs - a.createdAtMs);
    });
  }, []);

  const removeDebtInState = useCallback((debtId: string) => {
    setDebts((prev) => prev.filter((item) => item.id !== debtId));
  }, []);

  const upsertVaultEntryInState = useCallback((entry: VaultEntry) => {
    setVaultEntries((prev) => {
      const idx = prev.findIndex((item) => item.id === entry.id);
      const next = idx >= 0 ? prev.map((item, i) => (i === idx ? entry : item)) : [entry, ...prev];
      return next.sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
    });
  }, []);

  const removeVaultEntryInState = useCallback((entryId: string) => {
    setVaultEntries((prev) => prev.filter((item) => item.id !== entryId));
  }, []);

  // Unified authoritative snapshot loader for ALL registered accounts (zero split-brain)
  const loadServerData = useCallback(
    async (silent = false) => {
      if (!sessionUser) return;
      if (!silent) setTxLoading(true);
      try {
        const snap = await fetchServerSnapshot(selectedYear);
        setTransactions(sortTransactionsDesc(snap.transactions));
        setCorporateCompanies(
          [...snap.corporateCompanies].sort((a, b) => a.name.localeCompare(b.name, 'id'))
        );
        setServerDailyNotes(snap.dailyNotes || {});
        setCustomDailyCategories(snap.customDailyCategories || []);
        setCustomKhususCategories(snap.customKhususCategories || []);
        setCustomSubAgens(snap.customSubAgens || []);
        setCustomVaultCategories(snap.customVaultCategories || []);
        setVaultEntries(snap.vaultEntries || []);
        setDebts(snap.debts || []);
        setSyncError(null);
      } catch (err) {
        if (!silent) {
          setSyncError(
            err instanceof Error ? err.message : 'Gagal memuat data dari server.'
          );
        }
      } finally {
        if (!silent) setTxLoading(false);
      }
    },
    [sessionUser, selectedYear]
  );

  // Primary Firestore real-time listeners when Google Cloud is linked (Option 2: permanent cloud storage)
  useEffect(() => {
    if (!authReady || !sessionUser || !firebaseLinked) {
      setDailyMenu(null);
      return;
    }
    if (!firestoreProfileReady) {
      if (firestoreProfileError) {
        setTxLoading(false);
        setSyncError(firestoreProfileError);
      } else {
        setTxLoading(true);
      }
      return;
    }

    setTxLoading(true);
    setSyncError(null);

    const unsubMenus = onSnapshot(
      doc(db, 'menus', DAILY_MENU_ID),
      (snap) => {
        if (snap.exists()) {
          setDailyMenu(snap.data() as FinanceMenu);
        } else {
          setDailyMenu(null);
        }
      },
      () => {
        setDailyMenu(null);
      }
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), where('year', '<=', selectedYear)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FinancialTransaction);
        setTransactions(sortTransactionsDesc(list));
        setTxLoading(false);
        setSyncError(null);
      },
      (err) => {
        setTxLoading(false);
        setSyncError(
          `Sinkronisasi cloud Firestore gagal (${err.message}). Pastikan Firestore Rules terbaru sudah dipublikasikan.`
        );
      }
    );

    const unsubCompanies = onSnapshot(
      collection(db, 'corporateCompanies'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CorporateCompany);
        setCorporateCompanies(list.sort((a, b) => a.name.localeCompare(b.name, 'id')));
      },
      () => {
        // Non-fatal; surfaced by transactions listener if rules aren't ready
      }
    );

    const unsubDebts = onSnapshot(
      query(collection(db, 'debts'), where('scope', 'in', ['daily', 'khusus'])),
      (snap) => {
        const list = snap.docs.map((d) =>
          hydrateFirestoreDebt(d.id, d.data() as Record<string, unknown>)
        );
        setDebts(
          list.sort(
            (a, b) => b.borrowDate.localeCompare(a.borrowDate) || b.createdAtMs - a.createdAtMs
          )
        );
      },
      () => {
        // Non-fatal
      }
    );

    const unsubSharedLists = onSnapshot(
      doc(db, 'sharedMeta', 'lists'),
      (snap) => {
        if (!snap.exists()) return;
        const raw = snap.data() as Record<string, unknown>;
        if (Array.isArray(raw.customDailyCategories)) {
          setCustomDailyCategories(
            raw.customDailyCategories.filter((c): c is string => typeof c === 'string')
          );
        }
        if (Array.isArray(raw.customKhususCategories)) {
          setCustomKhususCategories(
            raw.customKhususCategories.filter((c): c is string => typeof c === 'string')
          );
        }
        if (Array.isArray(raw.customSubAgens)) {
          setCustomSubAgens(
            raw.customSubAgens.filter((s): s is string => typeof s === 'string')
          );
        }
        if (Array.isArray(raw.customVaultCategories)) {
          setCustomVaultCategories(
            raw.customVaultCategories.filter((c): c is string => typeof c === 'string')
          );
        }
      },
      () => {
        // Non-fatal
      }
    );

    const unsubVault = onSnapshot(
      collection(db, 'vaultEntries'),
      (snap) => {
        setVaultCloudDenied(false);
        const list = snap.docs.map((d) =>
          hydrateFirestoreVaultEntry(d.id, d.data() as Record<string, unknown>)
        );
        setVaultEntries(
          list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs)
        );
      },
      () => {
        // New Firestore rules for /vaultEntries may not be published yet; fall back cleanly to server API
        setVaultCloudDenied(true);
        void fetchVaultEntriesServer()
          .then((res) => {
            setVaultEntries(res.entries);
            if (res.customVaultCategories.length > 0) {
              setCustomVaultCategories(res.customVaultCategories);
            }
          })
          .catch(() => {
            // Non-fatal
          });
      }
    );

    return () => {
      unsubMenus();
      unsubTx();
      unsubCompanies();
      unsubDebts();
      unsubSharedLists();
      unsubVault();
    };
  }, [authReady, sessionUser?.id, firebaseLinked, firestoreProfileReady, firestoreProfileError, selectedYear]);

  // One-time cloud account & avatar reconciliation when Google Cloud is linked
  useEffect(() => {
    if (!authReady || !sessionUser || !firebaseLinked || !firestoreProfileReady) {
      if (!firebaseLinked) cloudAccountSyncedForRef.current = null;
      return;
    }
    const syncKey = `${sessionUser.id}:${firebaseUser?.uid || ''}:${isFirestoreAdmin ? 'fsadmin' : 'staff'}`;
    if (cloudAccountSyncedForRef.current === syncKey) return;
    cloudAccountSyncedForRef.current = syncKey;

    if ((isDirektur || isAdmin) && isFirestoreAdmin) {
      void reconcileAccountsFromCloud().then((res) => {
        if (res.ok && res.restoredCount > 0) {
          setLiveAccountsTick((n) => n + 1);
          void refreshAvatars();
          showToast(
            `${res.restoredCount} akun terdaftar dipulihkan otomatis dari Google Cloud.`
          );
        }
      });
    } else if (sessionUser.googleUid && sessionUser.googleUid === firebaseUser?.uid) {
      void syncAccountToCloud(sessionUser, { syncAvatar: Boolean(sessionUser.avatarUrl) });
    }
  }, [
    authReady,
    sessionUser,
    firebaseLinked,
    firestoreProfileReady,
    isFirestoreAdmin,
    firebaseUser?.uid,
    isDirektur,
    isAdmin,
    reconcileAccountsFromCloud,
    syncAccountToCloud,
    refreshAvatars,
    showToast,
  ]);

  // Detect once if Cloud Firestore is empty OR missing server backup transactions (e.g., 3 COD rows)
  useEffect(() => {
    if (!authReady || !sessionUser || !firebaseLinked || !(isDirektur || isAdmin)) {
      setServerRecoverySummary(null);
      setMissingServerTxCount(0);
      return;
    }
    if (txLoading) return;
    if (checkedServerRecoveryRef.current) return;
    checkedServerRecoveryRef.current = true;
    const cloudTxIds = new Set(transactions.map((t) => t.id));
    void exportFullBackupServer()
      .then((backup) => {
        const summary = summarizeBackupFinanceStore(backup.financeStore);
        const serverTxMap =
          backup.financeStore?.transactions && typeof backup.financeStore.transactions === 'object'
            ? (backup.financeStore.transactions as Record<string, { year?: number }>)
            : {};
        const missingTxs = Object.entries(serverTxMap).filter(([id, t]) => {
          const yr = Number(t?.year || 0);
          return (yr === selectedYear || yr === 0) && !cloudTxIds.has(id);
        });
        const total =
          summary.transactions +
          summary.debts +
          summary.companies +
          summary.dailyNotes +
          summary.trashItems +
          summary.categories +
          summary.subAgens;
        if (transactions.length === 0 && total > 0) {
          setServerRecoverySummary(summary);
          setMissingServerTxCount(missingTxs.length);
        } else if (missingTxs.length > 0) {
          setServerRecoverySummary(summary);
          setMissingServerTxCount(missingTxs.length);
        }
      })
      .catch(() => {
        // Non-fatal
      });
  }, [authReady, sessionUser, firebaseLinked, isDirektur, isAdmin, txLoading, transactions, selectedYear]);

  // Fallback snapshot loader when Google Cloud Firestore is not yet linked
  useEffect(() => {
    if (!authReady || !sessionUser) {
      setTransactions([]);
      setCorporateCompanies([]);
      setServerDailyNotes({});
      setCustomDailyCategories([]);
      setCustomKhususCategories([]);
      setCustomSubAgens([]);
      setCustomVaultCategories([]);
      setVaultEntries([]);
      setVaultCloudDenied(false);
      setDebts([]);
      setTxLoading(false);
      return;
    }
    if (firebaseLinked) return;
    void loadServerData(false);
  }, [authReady, sessionUser?.id, firebaseLinked, selectedYear, loadServerData]);

  // Live Finance real-time SSE stream: pushes every change across ALL registered accounts instantly
  useEffect(() => {
    if (!authReady || !sessionUser) return;

    const disconnect = connectLiveFinanceStream({
      onReady: ({ isReconnect }) => {
        if (!firebaseLinked) setSyncError(null);
        if (isReconnect && !firebaseLinked) {
          void loadServerData(true);
        }
      },
      onTxUpsert: (tx) => {
        if (!firebaseLinked) upsertTxInState(tx);
      },
      onTxDelete: ({ id }) => {
        if (!firebaseLinked) removeTxInState(id);
      },
      onCompanyUpsert: (company) => {
        if (!firebaseLinked) upsertCompanyInState(company);
      },
      onCompanyDelete: ({ id }) => {
        if (!firebaseLinked) removeCompanyInState(id);
      },
      onNoteUpdate: (note) => {
        if (!firebaseLinked) setServerDailyNotes((prev) => ({ ...prev, [note.date]: note }));
      },
      onCategoriesUpdate: ({ scope, categories }) => {
        if (firebaseLinked) return;
        if (scope === 'khusus') setCustomKhususCategories(categories);
        else setCustomDailyCategories(categories);
      },
      onSubAgensUpdate: ({ subAgens }) => {
        if (!firebaseLinked) setCustomSubAgens(subAgens);
      },
      onDebtUpsert: (debt) => {
        if (!firebaseLinked) upsertDebtInState(debt);
      },
      onDebtDelete: ({ id }) => {
        if (!firebaseLinked) removeDebtInState(id);
      },
      onVaultUpsert: (entry) => {
        if (!firebaseLinked || vaultCloudDeniedRef.current) upsertVaultEntryInState(entry);
      },
      onVaultDelete: ({ id }) => {
        if (!firebaseLinked || vaultCloudDeniedRef.current) removeVaultEntryInState(id);
      },
      onVaultCategoriesUpdate: ({ categories }) => {
        if (!firebaseLinked || vaultCloudDeniedRef.current) setCustomVaultCategories(categories);
      },
      onTrashUpdate: () => {
        setLiveTrashTick((n) => n + 1);
      },
      onAvatarUpdate: () => {
        void refreshAvatars();
      },
      onAccountsUpdate: (evt) => {
        if (isManagerRef.current) {
          void refreshPendingCount();
          setLiveAccountsTick((n) => n + 1);
        }
        if (evt.targetAccountId && evt.targetAccountId === sessionUserIdRef.current) {
          void refreshSessionUser();
          if (evt.kind === 'menu' && !firebaseLinked) {
            void loadServerData(true);
          }
        }
      },
      onDataRestored: () => {
        void refreshSessionUser();
        void refreshAvatars();
        if (!firebaseLinked) void loadServerData(true);
        setLiveTrashTick((n) => n + 1);
        if (isManagerRef.current) {
          void refreshPendingCount();
          setLiveAccountsTick((n) => n + 1);
        }
      },
      onSessionRevoked: () => {
        void refreshSessionUser();
      },
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !firebaseLinked) {
        void loadServerData(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    authReady,
    sessionUser?.id,
    firebaseLinked,
    loadServerData,
    upsertTxInState,
    removeTxInState,
    upsertCompanyInState,
    removeCompanyInState,
    upsertDebtInState,
    removeDebtInState,
    refreshAvatars,
    refreshPendingCount,
    refreshSessionUser,
  ]);

  if (!authReady) {
    const splashTheme = getActiveHolidayTheme();
    return (
      <div
        className={`min-h-screen flex items-center justify-center p-6 tiki-gradient-flow ${splashTheme.sidebarBgClass}`}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <TikiLogo variant="dark" size="lg" />
          <TikiMascotSvg
            route="dashboard"
            theme={splashTheme}
            slot="footer"
            size="lg"
            className="tiki-mascot-bob"
          />
          <div className="w-44 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="tiki-ad-drive-fast h-full w-20 rounded-full"
              style={{ background: splashTheme.accentGradientStyle }}
            />
          </div>
          <p className={`text-xs font-semibold tracking-wide ${splashTheme.subtitleClass}`}>
            Memuat Finance TIKI PLW · {splashTheme.badgeText}
          </p>
        </div>
      </div>
    );
  }

  if (!sessionUser || !profile) {
    return <LoginView />;
  }

  const handleSelectYear = (y: number) => {
    if (!Number.isFinite(y) || y < 2000 || y > 2100) return;
    setSelectedYear(y);
    setSelectedDate(`${y}${selectedDate.slice(4)}`);
  };

  const handleChangeDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    const y = Number(isoDate.slice(0, 4));
    const m = Number(isoDate.slice(5, 7));
    if (Number.isFinite(y) && y >= 2000 && y <= 2100 && y !== selectedYear) {
      setSelectedYear(y);
    }
    if (m >= 1 && m <= 12) {
      setSelectedMonth(m);
    }
  };

  const handleDeleteTransaction = async (tx: FinancialTransaction) => {
    try {
      if (firebaseLinked) {
        await assertCloudProfileReady();
        await deleteTransactionToTrashInFirestore(tx, effectiveUid, effectiveName);
        setLiveTrashTick((n) => n + 1);
        showToast('Baris laporan dipindahkan ke Riwayat Hapus cloud (bisa dipulihkan 5 hari).');
      } else {
        await deleteTransactionServer(tx.id);
        removeTxInState(tx.id);
        showToast('Baris laporan berhasil dihapus.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus baris laporan.', 'error');
      throw err;
    }
  };

  const handleUpdateTxStatus = async (
    txId: string,
    status: TransactionStatus,
    paymentMethod?: PaymentMethod
  ) => {
    try {
      if (firebaseLinked) {
        await assertCloudProfileReady();
        await updateTransactionStatus(txId, status, effectiveUid, effectiveName, paymentMethod);
      } else {
        const updated = await updateTransactionStatusServer(txId, status, paymentMethod);
        upsertTxInState(updated);
      }
      showToast(
        status === 'terverifikasi'
          ? 'Transaksi telah diverifikasi & dikunci.'
          : 'Status verifikasi dibuka kembali.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status.', 'error');
      throw err;
    }
  };

  const handleSaveDailyNoteServer = async (dateISO: string, content: string): Promise<DailyNote> => {
    const saved = await saveDailyNoteServer(dateISO, content);
    setServerDailyNotes((prev) => ({ ...prev, [dateISO]: saved }));
    return saved;
  };

  const useCloudVault = firebaseLinked && !vaultCloudDenied;

  const isPermissionDeniedError = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
    return msg.includes('permission') || msg.includes('insufficient');
  };

  const handleCreateVaultEntry = async (payload: VaultEntryInput) => {
    if (useCloudVault) {
      try {
        await createVaultEntryInFirestore(payload, effectiveUid, effectiveName);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        setVaultCloudDenied(true);
      }
    }
    const created = await createVaultEntryServer(payload);
    upsertVaultEntryInState(created);
  };

  const handleUpdateVaultEntry = async (id: string, payload: Partial<VaultEntryInput>) => {
    if (useCloudVault) {
      try {
        await updateVaultEntryInFirestore(id, payload, effectiveUid, effectiveName);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        setVaultCloudDenied(true);
      }
    }
    const updated = await updateVaultEntryServer(id, payload);
    upsertVaultEntryInState(updated);
  };

  const handleDeleteVaultEntry = async (id: string) => {
    if (useCloudVault) {
      try {
        await deleteVaultEntryInFirestore(id);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        setVaultCloudDenied(true);
      }
    }
    await deleteVaultEntryServer(id);
    removeVaultEntryInState(id);
  };

  const handleAddVaultCategory = async (name: string) => {
    if (useCloudVault) {
      try {
        const next = await addCustomVaultCategoryInFirestore(name, effectiveUid);
        setCustomVaultCategories(next);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        setVaultCloudDenied(true);
      }
    }
    const next = await addVaultCategoryServer(name);
    setCustomVaultCategories(next);
  };

  const handleDeleteVaultCategory = async (name: string) => {
    if (useCloudVault) {
      try {
        const next = await deleteCustomVaultCategoryInFirestore(name, effectiveUid);
        setCustomVaultCategories(next);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        setVaultCloudDenied(true);
      }
    }
    const next = await deleteVaultCategoryServer(name);
    setCustomVaultCategories(next);
  };

  const syncDebtLoanToVault = async (
    debtId: string,
    payload: {
      scope: 'daily' | 'khusus';
      lenderName: string;
      amount: number;
      borrowDate: string;
      notes?: string;
      vaultSourceBucket?: 'tunai_penjualan' | 'sedekah' | 'lainnya';
      vaultSourceCategory?: string;
    }
  ) => {
    if (!payload.vaultSourceBucket) return;
    const label = formatVaultSourceLabel(payload.vaultSourceBucket, payload.vaultSourceCategory);
    const vPayload = {
      bucket: payload.vaultSourceBucket,
      category: payload.vaultSourceCategory || label,
      direction: 'keluar' as const,
      amount: payload.amount,
      date: payload.borrowDate,
      description: `Pinjaman dari brankas (${payload.scope === 'khusus' ? 'Keuangan Khusus' : 'Harian'})`,
      notes: payload.notes || '',
      source: 'pinjaman' as const,
      linkedDebtId: debtId,
    };
    if (useCloudVault) {
      try {
        await createVaultEntryInFirestore(vPayload, effectiveUid, effectiveName);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) return;
        setVaultCloudDenied(true);
      }
    }
    const created = await createVaultEntryServer(vPayload);
    upsertVaultEntryInState(created);
  };

  const syncDebtRepayToVault = async (
    debt: DebtRecord,
    amount: number,
    paidDate: string,
    notes?: string
  ) => {
    if (!debt.vaultSourceBucket || amount <= 0) return;
    const label = formatVaultSourceLabel(debt.vaultSourceBucket, debt.vaultSourceCategory);
    const vPayload = {
      bucket: debt.vaultSourceBucket,
      category: debt.vaultSourceCategory || label,
      direction: 'masuk' as const,
      amount,
      date: paidDate,
      description: `Pengembalian pinjaman ke brankas (${debt.lenderName})`,
      notes: notes || '',
      source: 'bayar_pinjaman' as const,
      linkedDebtId: debt.id,
    };
    if (useCloudVault) {
      try {
        await createVaultEntryInFirestore(vPayload, effectiveUid, effectiveName);
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) return;
        setVaultCloudDenied(true);
      }
    }
    const created = await createVaultEntryServer(vPayload);
    upsertVaultEntryInState(created);
  };

  const routeAllowed = canAccessRoute(activeRoute);

  const pageTitle =
    activeRoute === 'dashboard'
      ? `Dasbor Keuangan ${selectedYear}`
      : activeRoute === 'daily'
        ? 'Laporan Keuangan Harian'
        : activeRoute === 'brankas'
          ? 'Brankas Kantor'
          : activeRoute === 'corporate'
          ? `Pengiriman Corporate ${selectedYear}`
          : activeRoute === 'cod'
            ? `Pengiriman COD ${selectedYear}`
            : activeRoute === 'sub_agen'
            ? `Rekap Sub Agen ${selectedYear}`
            : activeRoute === 'khusus'
              ? 'Keuangan Khusus'
              : activeRoute === 'monthly'
                ? 'Rekapitulasi Bulanan'
                : activeRoute === 'settings'
                  ? 'Pengaturan Akun & Preferensi'
                  : activeRoute === 'guide'
                    ? 'Panduan Penggunaan'
                    : activeRoute === 'trash'
                      ? 'Riwayat Hapus'
                      : `Rekapitulasi Tahunan ${selectedYear}`;

  const roleHeaderLabel =
    role === 'direktur' ? 'Direktur TIKI PLW' : role === 'admin' ? 'Admin Penuh' : 'Karyawan';

  const holidayTheme = getActiveHolidayTheme();
  const themeArt = resolveThemeArtDirection(holidayTheme, activeRoute);
  const shellLayout = themeArt.shellLayout;
  const useTopNav = isTopNavShell(shellLayout);
  const isDarkHeader = shellLayout === 'cockpit-dark-header';
  const isFloatingHeader = shellLayout === 'floating-glass' || shellLayout === 'soft-linen-rail';
  const isEditorialHeader = shellLayout === 'editorial-light';
  const isZineHeader = shellLayout === 'top-zine';

  setReportDownloaderName(effectiveName);

  const sharedNavProps = {
    activeRoute,
    onNavigate: setActiveRoute,
    canAccessRoute,
    pendingMenuRoutes,
    profile,
    username: sessionUser.username,
    role,
    isAdmin,
    isDirektur,
    canAccessFullMenu,
    pendingCount,
    onOpenApprovals: () => setApprovalsOpen(true),
    onEditAvatar: () => setProfilePhotoOpen(true),
    onOpenSwitchAccount: () => {
      setSwitchAccountTarget(null);
      setSwitchAccountMode('list');
      setSwitchAccountOpen(true);
    },
    onOpenManageAccount: () => setManageAccountOpen(true),
    onSignOut: () => void signOutUser(),
  };

  const headerClasses = isDarkHeader
    ? 'min-h-[60px] py-2 px-3 sm:px-6 lg:px-8 border-b border-white/15 text-white flex items-center justify-between gap-2 sm:gap-4 flex-wrap md:flex-nowrap no-print'
    : isFloatingHeader
      ? `min-h-[60px] py-2 px-3 sm:px-5 rounded-2xl backdrop-blur-2xl border shadow-lg flex items-center justify-between gap-2 sm:gap-4 flex-wrap md:flex-nowrap no-print ${
          shellLayout === 'soft-linen-rail' ? 'border-rose-200/80' : 'border-white/70'
        }`
      : isEditorialHeader
        ? 'min-h-[60px] py-2 px-3 sm:px-6 lg:px-8 border-b-2 border-stone-900/75 bg-[#FBF7EE]/98 backdrop-blur-sm flex items-center justify-between gap-2 sm:gap-4 flex-wrap md:flex-nowrap no-print'
        : isZineHeader
          ? 'min-h-[54px] py-2 px-3 sm:px-5 lg:px-6 border-b-2 border-slate-900/15 bg-[#F9F5EA]/98 backdrop-blur-sm flex items-center justify-between gap-2 sm:gap-4 flex-wrap md:flex-nowrap no-print'
          : 'min-h-[60px] py-2 backdrop-blur-md border-b px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 flex-wrap md:flex-nowrap no-print';

  const headerStyle = isDarkHeader
    ? {
        background: 'linear-gradient(90deg, #0A0F1D 0%, #111827 55%, #0A0F1D 100%)',
        borderBottomColor: `${holidayTheme.palette.primary}66`,
      }
    : isFloatingHeader
      ? {
          background:
            shellLayout === 'soft-linen-rail'
              ? 'rgba(255, 250, 251, 0.88)'
              : 'rgba(255, 255, 255, 0.76)',
        }
      : isEditorialHeader || isZineHeader
        ? undefined
        : {
            background: `linear-gradient(0deg, ${liveWeather.descriptor.headerOverlay}, ${liveWeather.descriptor.headerOverlay}), linear-gradient(90deg, rgba(255,255,255,0.92) 0%, ${holidayTheme.palette.light}e8 100%)`,
            borderColor: `${holidayTheme.palette.primary}40`,
          };

  return (
    <div
      className="min-h-screen flex flex-row text-slate-900 tiki-themed-shell"
      style={{
        backgroundColor: 'var(--tiki-canvas-bg, #F4F6FA)',
        fontFamily: 'var(--tiki-font-body)',
      }}
    >
      <Sidebar
        {...sharedNavProps}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="relative flex-1 min-w-0 flex flex-col overflow-x-clip">
        {/* Full-viewport themed ambient canvas (holiday + live weather atmosphere) */}
        <ThemeAmbientBackdrop
          theme={holidayTheme}
          route={activeRoute}
          weatherAtmosphere={
            sessionUser.preferences?.weatherThemeEnabled === false
              ? 'sunny'
              : liveWeather.descriptor.atmosphere
          }
          hasWeather={
            sessionUser.preferences?.weatherThemeEnabled === false
              ? false
              : Boolean(liveWeather.weather)
          }
        />

        {/* Unified Pinned Navigation & Header Deck — stays visible while scrolling on EVERY theme */}
        <div
          className={`sticky top-0 z-30 no-print ${
            isFloatingHeader ? 'px-3 sm:px-5 pt-2.5 pb-1' : ''
          }`}
          style={
            useTopNav
              ? { backgroundColor: 'var(--tiki-canvas-bg, #F4F6FA)' }
              : isFloatingHeader
                ? {
                    background:
                      'linear-gradient(180deg, var(--tiki-canvas-bg, #EEF3F9) 62%, transparent 100%)',
                  }
                : undefined
          }
        >
          {/* Full-width top horizontal navigation deck for zine & maritime-horizon archetypes */}
          {useTopNav && (
            <TopThemeNavBar
              {...sharedNavProps}
              onOpenMobile={() => setMobileMenuOpen(true)}
            />
          )}

          {/* Top Header Bar (adapts structurally to each theme shell!) */}
          <header className={headerClasses} style={headerStyle}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`lg:hidden p-2 -ml-2 rounded-lg cursor-pointer ${
                isDarkHeader
                  ? 'text-white/85 hover:bg-white/10'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div
                className={`text-[11px] font-medium hidden sm:block ${
                  isDarkHeader ? 'text-white/65' : 'text-slate-500'
                }`}
              >
                Agen Utama Kota Palu / {roleHeaderLabel} (@{sessionUser.username})
              </div>
              <h1
                className={`text-base sm:text-xl font-bold min-w-0 max-w-[42vw] sm:max-w-[340px] md:max-w-[440px] ${
                  isDarkHeader ? 'text-white tracking-wide' : 'text-slate-900'
                } ${isEditorialHeader ? 'italic sm:text-[22px]' : ''}`}
                style={{ fontFamily: 'var(--tiki-font-display)' }}
              >
                <MarqueeText>{pageTitle}</MarqueeText>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notification Bell for plw.direktur & plw.naim (only shown here when not already in top nav) */}
            {(isDirektur || isAdmin) && !useTopNav && (
              <button
                type="button"
                onClick={() => setApprovalsOpen(true)}
                className={`relative p-2 rounded-lg border cursor-pointer ${
                  isDarkHeader
                    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title="Notifikasi izin akun & pengajuan akses menu"
                aria-label="Buka notifikasi izin akun dan menu"
              >
                <Bell className="w-4 h-4" />
                {pendingCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}

            {/* Unlimited Year Selector (2024 and beyond) */}
            {activeRoute !== 'daily' && activeRoute !== 'settings' && activeRoute !== 'guide' && activeRoute !== 'trash' && (
              <div
                className={`flex items-center rounded-lg border overflow-hidden ${
                  isDarkHeader
                    ? 'border-white/20 bg-white/10 text-white'
                    : 'border-slate-300 bg-white text-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectYear(selectedYear - 1)}
                  disabled={selectedYear <= 2000}
                  className={`p-1.5 disabled:opacity-40 cursor-pointer ${
                    isDarkHeader ? 'text-white/80 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  aria-label="Tahun sebelumnya"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-1 px-1">
                  <Calendar
                    className={`w-3.5 h-3.5 shrink-0 hidden sm:block ${
                      isDarkHeader ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  />
                  <select
                    value={selectedYear}
                    onChange={(e) => handleSelectYear(Number(e.target.value))}
                    aria-label="Pilih tahun laporan"
                    className={`text-xs font-semibold bg-transparent focus:outline-none cursor-pointer tabular-nums py-1.5 ${
                      isDarkHeader ? 'text-white [&>option]:text-slate-900' : 'text-slate-800'
                    }`}
                    data-plain-input="true"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        Tahun {y}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectYear(selectedYear + 1)}
                  disabled={selectedYear >= 2100}
                  className={`p-1.5 disabled:opacity-40 cursor-pointer ${
                    isDarkHeader ? 'text-white/80 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  aria-label="Tahun berikutnya"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeRoute !== 'daily' && activeRoute !== 'settings' && activeRoute !== 'guide' && activeRoute !== 'trash' && (
              <button
                type="button"
                onClick={() => setActiveRoute('daily')}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Input Laporan Harian</span>
              </button>
            )}

            {/* Always-visible top-right live clock, date & location weather */}
            <LiveClockWeatherWidget state={liveWeather} variant="header" />
          </div>
        </header>

        {/* Flowing holiday/monthly commercial accent ribbon (omitted on detached/editorial/zine shells for cleaner look) */}
        {!isFloatingHeader && !isEditorialHeader && !useTopNav && (
          <div
            className="h-1.5 w-full tiki-gradient-flow no-print"
            style={{ background: holidayTheme.accentGradientStyle }}
            aria-hidden="true"
          />
        )}
        </div>

        {!firebaseLinked && (
          <div className="relative z-20 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 no-print">
            <div className="flex items-center gap-2 min-w-0">
              <CloudOff className="w-4 h-4 shrink-0 text-amber-600" />
              <span className="font-medium">
                {googleAutoLinkMessage ||
                  'Penyimpanan cloud permanen belum terhubung. Hubungkan akun Google agar data tersimpan selamanya di Google Cloud Firestore.'}
              </span>
            </div>
            <button
              type="button"
              disabled={googleAutoLinkStatus === 'linking' || cloudSyncBusy}
              onClick={async () => {
                const res = await syncAllCloud({
                  loginHint: sessionUser.googleEmail,
                  autoAttempt: false,
                  forceSelectAccount: !firebaseLinked,
                  linkServerEmail: true,
                  reconcileAccounts: isDirektur || isAdmin,
                });
                if (!res.ok) {
                  showToast(res.error || 'Gagal menghubungkan akun Google.', 'error');
                  return;
                }
                showToast(
                  res.reconciled
                    ? `Google (${res.email || 'terverifikasi'}) & Cloud Firestore tersinkron (${res.reconciled.pushedCount} akun).`
                    : `Akun Google (${res.email || 'terverifikasi'}) & Cloud Firestore sudah tersinkron.`
                );
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {googleAutoLinkStatus === 'linking' || cloudSyncBusy
                ? 'Menyinkronkan...'
                : 'Hubungkan Akun Google'}
            </button>
          </div>
        )}

        {syncError && (
          <div className="relative z-20 bg-red-50 border-b border-red-200 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2 text-xs text-red-800 no-print">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{syncError}</span>
          </div>
        )}

        {firebaseLinked && firestoreProfileReady && isAdmin && !isFirestoreAdmin && (
          <div className="relative z-20 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 no-print">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span className="font-medium">
                Terhubung ke akun Google non-Admin ({firebaseUser?.email || '-'}). Input transaksi tetap aktif (tersimpan sebagai <strong>Tercatat/Pending</strong>). Untuk verifikasi/lunas atau hapus khusus, hubungkan akun Google Admin atau minta Admin memberi izin Admin Cloud.
              </span>
            </div>
            <button
              type="button"
              disabled={cloudSyncBusy}
              onClick={() =>
                void syncAllCloud({
                  forceSelectAccount: true,
                  linkServerEmail: false,
                  reconcileAccounts: isDirektur || isAdmin,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncBusy ? 'animate-spin' : ''}`} />
              Ganti Akun Google
            </button>
          </div>
        )}

        {firebaseLinked && (isDirektur || isAdmin) && serverRecoverySummary && (transactions.length === 0 || missingServerTxCount > 0) && (
          <div className="relative z-20 bg-blue-50 border-b border-blue-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-950 no-print">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#0040C0]" />
              <span className="font-medium">
                {transactions.length === 0
                  ? `Data cadangan ditemukan di server (${serverRecoverySummary.transactions} transaksi, ${serverRecoverySummary.debts} utang, ${serverRecoverySummary.dailyNotes} catatan, ${serverRecoverySummary.trashItems} sampah, ${serverRecoverySummary.categories} kategori), tetapi Cloud Firestore masih kosong.`
                  : `Ditemukan ${missingServerTxCount} transaksi di data server (termasuk yang sebelumnya gagal masuk) yang belum tersedia di Cloud Firestore.`}
              </span>
            </div>
            <button
              type="button"
              disabled={pushingServerToCloud}
              onClick={async () => {
                if (!firebaseUser?.uid) return;
                setPushingServerToCloud(true);
                try {
                  const backup = await exportFullBackupServer();
                  const res = await syncBackupFinanceStoreToFirestore(
                    backup.financeStore,
                    firebaseUser.uid,
                    effectiveName
                  );
                  setServerRecoverySummary(null);
                  setMissingServerTxCount(0);
                  if (res.failedItems.length > 0) {
                    const details = res.failedItems
                      .map((item) => `${item.path}/${item.id}: ${item.reason}`)
                      .join(' | ');
                    setSyncError(`${res.failedItems.length} data gagal dikirim ke Cloud Firestore — ${details}`);
                  }
                  showToast(
                    `Berhasil memindahkan ke Cloud Firestore: ${res.pushedTransactions} transaksi, ${res.pushedDebts} utang, ${res.pushedNotes} catatan, ${res.pushedTrash} sampah${res.failedCount > 0 ? ` (${res.failedCount} gagal: ${res.failedItems.map((f) => `${f.path}/${f.id}`).join(', ')})` : ''}.`,
                    res.failedCount > 0 ? 'error' : 'success'
                  );
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal mengirim data server ke Cloud Firestore.',
                    'error'
                  );
                } finally {
                  setPushingServerToCloud(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${pushingServerToCloud ? 'animate-spin' : ''}`} />
              {pushingServerToCloud ? 'Mengirim ke Cloud...' : 'Kirim Semua ke Cloud Firestore'}
            </button>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="relative z-10 flex-1 px-3 sm:px-5 lg:px-6 pt-6 pb-8 max-w-[1600px] w-full mx-auto">
          <HolidayBannerStrip
            theme={holidayTheme}
            route={activeRoute}
            weatherOverlay={liveWeather.descriptor.bannerOverlay}
          />
          <div key={activeRoute} className={getRouteMotionClass(activeRoute)}>
          {!routeAllowed &&
          activeRoute !== 'daily' &&
          activeRoute !== 'corporate' &&
          activeRoute !== 'cod' &&
          activeRoute !== 'utang' &&
          activeRoute !== 'settings' &&
          activeRoute !== 'guide' &&
          activeRoute !== 'trash' ? (
            <LockedMenuRequestCard
              route={activeRoute as LockableMenuRoute}
              onBackToDaily={() => setActiveRoute('daily')}
              onToast={showToast}
            />
          ) : (
            <>
              {activeRoute === 'dashboard' && canAccessRoute('dashboard') && (
                <DashboardView
                  selectedYear={selectedYear}
                  transactions={selectedYearTransactions}
                  cumulativeTransactions={transactions}
                  debts={debts}
                  canAccessKhusus={canAccessRoute('khusus')}
                  loading={txLoading}
                  onOpenDailyReport={() => setActiveRoute('daily')}
                  onOpenUtang={() => setActiveRoute('utang')}
                  onOpenMonth={(month) => {
                    setSelectedMonth(month);
                    setActiveRoute('monthly');
                  }}
                />
              )}

              {activeRoute === 'daily' && (
                <DailyReportView
                  selectedDate={selectedDate}
                  onChangeDate={handleChangeDate}
                  dailyMenu={dailyMenu}
                  transactions={dailyOnlyTransactions}
                  currentUserId={effectiveUid}
                  currentUserName={effectiveName}
                  defaultBranch={profile.branch}
                  isAdmin={isAdmin}
                  firebaseLinked={firebaseLinked}
                  serverDailyNote={serverDailyNotes[selectedDate] || null}
                  onSaveDailyNoteServer={handleSaveDailyNoteServer}
                  onCreateRow={async (payload, customId) => {
                    if (firebaseLinked) {
                      const cloudIsAdmin = await assertCloudProfileReady();
                      const allowVerified = isAdmin && cloudIsAdmin;
                      const safePayload = allowVerified || payload.status !== 'terverifikasi'
                        ? payload
                        : { ...payload, status: 'tercatat' as TransactionStatus };
                      await createTransaction(safePayload, effectiveUid, effectiveName, allowVerified, customId);
                      showToast(
                        allowVerified || payload.status !== 'terverifikasi'
                          ? 'Baris harian tersimpan permanen di Cloud Firestore.'
                          : 'Baris harian tersimpan di Cloud sebagai Tercatat (akun Google non-Admin).'
                      );
                    } else {
                      const created = await createTransactionServer(payload, customId);
                      upsertTxInState(created);
                      showToast('Baris harian tersimpan & langsung tersinkron live ke semua akun.');
                    }
                  }}
                  onUpdateRow={async (txId, payload) => {
                    if (firebaseLinked) {
                      const cloudIsAdmin = await assertCloudProfileReady();
                      const allowVerified = isAdmin && cloudIsAdmin;
                      const safePayload = allowVerified || payload.status !== 'terverifikasi'
                        ? payload
                        : { ...payload, status: 'tercatat' as TransactionStatus };
                      await updateTransaction(txId, safePayload, allowVerified, effectiveUid, effectiveName);
                    } else {
                      const updated = await updateTransactionServer(txId, payload);
                      upsertTxInState(updated);
                    }
                  }}
                  onDeleteRow={handleDeleteTransaction}
                  onUpdateStatus={handleUpdateTxStatus}
                  onOpenCorporate={() => setActiveRoute('corporate')}
                  onOpenCod={() => setActiveRoute('cod')}
                  onOpenUtang={openUtangWithFocus}
                  customCategories={customDailyCategories}
                  onAddCustomCategory={async (name) => {
                    if (firebaseLinked) {
                      await addCustomCategoryInFirestore('daily', name, effectiveUid);
                      showToast(`Kategori "${name}" tersimpan permanen di cloud.`);
                    } else {
                      const updated = await addCustomCategoryServer('daily', name);
                      setCustomDailyCategories(updated);
                      showToast(`Kategori "${name}" tersimpan & tersinkron ke semua akun.`);
                    }
                  }}
                  onDeleteCustomCategory={async (name) => {
                    if (firebaseLinked) {
                      await deleteCustomCategoryInFirestore('daily', name, effectiveUid);
                      showToast(`Kategori "${name}" dihapus dari daftar dropdown cloud.`);
                    } else {
                      const updated = await deleteCustomCategoryServer('daily', name);
                      setCustomDailyCategories(updated);
                      showToast(`Kategori "${name}" dihapus dari daftar dropdown.`);
                    }
                  }}
                  debts={debts}
                  vaultPockets={vaultSummary.pocketOptions}
                  vaultSummary={vaultSummary}
                  onOpenBrankas={() => setActiveRoute('brankas')}
                  onCreateDebt={async (payload) => {
                    if (firebaseLinked) {
                      await assertCloudProfileReady();
                      const res = await createDebtInFirestore(payload, effectiveUid, effectiveName, profile.branch);
                      if (payload.vaultSourceBucket) {
                        await syncDebtLoanToVault(res.debtId, payload);
                      }
                      showToast(
                        payload.vaultSourceBucket
                          ? `Pinjaman dari ${payload.lenderName} tercatat & saldo brankas berkurang.`
                          : `Pinjaman dari ${payload.lenderName} tersimpan permanen di cloud.`
                      );
                    } else {
                      const res = await createDebtServer(payload);
                      upsertDebtInState(res.debt);
                      upsertTxInState(res.transaction);
                      if (res.vaultEntry) upsertVaultEntryInState(res.vaultEntry);
                      showToast(
                        payload.vaultSourceBucket
                          ? `Pinjaman dari ${res.debt.lenderName} tercatat & saldo brankas berkurang.`
                          : `Pinjaman dari ${res.debt.lenderName} tercatat & saldo bertambah.`
                      );
                    }
                  }}
                />
              )}

              {activeRoute === 'corporate' && (
                <CorporateView
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  selectedDate={selectedDate}
                  onChangeDate={handleChangeDate}
                  onOpenDailyReport={() => setActiveRoute('daily')}
                  transactions={dailyOnlyTransactions}
                  companies={corporateCompanies}
                  currentUserId={effectiveUid}
                  defaultBranch={profile.branch}
                  isAdmin={isAdmin}
                  onCreateCompany={async (payload) => {
                    if (firebaseLinked) {
                      const created = await createCorporateCompany(payload, effectiveUid);
                      showToast(`Perusahaan "${created.name}" berhasil didaftarkan di cloud.`);
                      return created;
                    }
                    const created = await createCorporateCompanyServer(payload);
                    upsertCompanyInState(created);
                    showToast(`Perusahaan "${created.name}" berhasil didaftarkan.`);
                    return created;
                  }}
                  onUpdateCompany={async (companyId, payload) => {
                    if (firebaseLinked) {
                      await updateCorporateCompany(companyId, payload);
                      showToast('Data perusahaan berhasil diperbarui di cloud.');
                    } else {
                      const updated = await updateCorporateCompanyServer(companyId, payload);
                      upsertCompanyInState(updated);
                      showToast('Data perusahaan berhasil diperbarui.');
                    }
                  }}
                  onDeleteCompany={async (companyId) => {
                    if (firebaseLinked) {
                      await deleteCorporateCompany(companyId);
                      showToast('Perusahaan berhasil dihapus dari cloud.');
                    } else {
                      await deleteCorporateCompanyServer(companyId);
                      removeCompanyInState(companyId);
                      showToast('Perusahaan berhasil dihapus.');
                    }
                  }}
                  onCreateRow={async (payload, customId) => {
                    try {
                      if (firebaseLinked) {
                        const cloudIsAdmin = await assertCloudProfileReady();
                        const allowVerified = isAdmin && cloudIsAdmin;
                        const safePayload = allowVerified || payload.status !== 'terverifikasi'
                          ? payload
                          : { ...payload, status: 'pending' as TransactionStatus };
                        await createTransaction(safePayload, effectiveUid, effectiveName, allowVerified, customId);
                        showToast('Pengiriman corporate tersimpan permanen di Cloud Firestore.');
                      } else {
                        const created = await createTransactionServer(payload, customId);
                        upsertTxInState(created);
                        showToast('Pengiriman corporate berhasil disimpan & tersinkron live ke semua akun.');
                      }
                    } catch (err) {
                      showToast(
                        err instanceof Error && err.message.toLowerCase().includes('permission')
                          ? 'Izin Cloud Firestore menolak penyimpanan pengiriman corporate. Pastikan Firestore Rules terbaru sudah di-Publish.'
                          : err instanceof Error ? err.message : 'Gagal menyimpan pengiriman corporate.',
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onUpdateRow={async (txId, payload) => {
                    try {
                      if (firebaseLinked) {
                        const cloudIsAdmin = await assertCloudProfileReady();
                        const allowVerified = isAdmin && cloudIsAdmin;
                        const safePayload = allowVerified || payload.status !== 'terverifikasi'
                          ? payload
                          : { ...payload, status: 'pending' as TransactionStatus };
                        await updateTransaction(txId, safePayload, allowVerified, effectiveUid, effectiveName);
                      } else {
                        const updated = await updateTransactionServer(txId, payload);
                        upsertTxInState(updated);
                      }
                    } catch (err) {
                      showToast(
                        err instanceof Error && err.message.toLowerCase().includes('permission')
                          ? 'Izin Cloud Firestore menolak perubahan pengiriman corporate.'
                          : err instanceof Error ? err.message : 'Gagal memperbarui pengiriman corporate.',
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onDeleteRow={handleDeleteTransaction}
                  onUpdateStatus={handleUpdateTxStatus}
                />
              )}

              {activeRoute === 'cod' && (
                <CodView
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  selectedDate={selectedDate}
                  onChangeDate={handleChangeDate}
                  onOpenDailyReport={() => setActiveRoute('daily')}
                  transactions={dailyOnlyTransactions}
                  currentUserId={effectiveUid}
                  defaultBranch={profile.branch}
                  isAdmin={isAdmin}
                  onCreateRow={async (payload, customId) => {
                    try {
                      if (firebaseLinked) {
                        const cloudIsAdmin = await assertCloudProfileReady();
                        const allowVerified = isAdmin && cloudIsAdmin;
                        const safePayload = allowVerified || payload.status !== 'terverifikasi'
                          ? payload
                          : { ...payload, status: 'pending' as TransactionStatus };
                        await createTransaction(safePayload, effectiveUid, effectiveName, allowVerified, customId);
                        showToast('Pengiriman COD tersimpan permanen di Cloud Firestore.');
                      } else {
                        const created = await createTransactionServer(payload, customId);
                        upsertTxInState(created);
                        showToast('Pengiriman COD berhasil disimpan & tersinkron live ke semua akun.');
                      }
                    } catch (err) {
                      showToast(
                        err instanceof Error && err.message.toLowerCase().includes('permission')
                          ? 'Izin Cloud Firestore menolak penyimpanan COD. Pastikan Firestore Rules terbaru sudah di-Publish.'
                          : err instanceof Error ? err.message : 'Gagal menyimpan pengiriman COD.',
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onUpdateRow={async (txId, payload) => {
                    try {
                      if (firebaseLinked) {
                        const cloudIsAdmin = await assertCloudProfileReady();
                        const allowVerified = isAdmin && cloudIsAdmin;
                        const safePayload = allowVerified || payload.status !== 'terverifikasi'
                          ? payload
                          : { ...payload, status: 'pending' as TransactionStatus };
                        await updateTransaction(txId, safePayload, allowVerified, effectiveUid, effectiveName);
                      } else {
                        const updated = await updateTransactionServer(txId, payload);
                        upsertTxInState(updated);
                      }
                    } catch (err) {
                      showToast(
                        err instanceof Error && err.message.toLowerCase().includes('permission')
                          ? 'Izin Cloud Firestore menolak perubahan pengiriman COD.'
                          : err instanceof Error ? err.message : 'Gagal memperbarui pengiriman COD.',
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onDeleteRow={handleDeleteTransaction}
                  onUpdateStatus={handleUpdateTxStatus}
                />
              )}

              {activeRoute === 'sub_agen' && canAccessRoute('sub_agen') && (
                <SubAgenView
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  transactions={selectedYearTransactions}
                  customSubAgens={customSubAgens}
                  onAddSubAgen={async (name) => {
                    if (firebaseLinked) {
                      await addCustomSubAgenInFirestore(name, effectiveUid);
                      showToast(`Sub Agen "${name}" tersimpan permanen di cloud.`);
                    } else {
                      const updated = await addCustomSubAgenServer(name);
                      setCustomSubAgens(updated);
                      showToast(`Sub Agen "${name}" ditambahkan & tersinkron ke semua akun.`);
                    }
                  }}
                  onDeleteSubAgen={async (name) => {
                    if (firebaseLinked) {
                      await deleteCustomSubAgenInFirestore(name, effectiveUid);
                      showToast(`Sub Agen "${name}" dihapus dari cloud.`);
                    } else {
                      const updated = await deleteCustomSubAgenServer(name);
                      setCustomSubAgens(updated);
                      showToast(`Sub Agen "${name}" dihapus.`);
                    }
                  }}
                  onOpenDate={(isoDate) => {
                    handleChangeDate(isoDate);
                    setActiveRoute('daily');
                  }}
                />
              )}

              {activeRoute === 'khusus' && canAccessRoute('khusus') && (
                <KeuanganKhususView
                  selectedDate={selectedDate}
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  onChangeDate={handleChangeDate}
                  transactions={transactions}
                  canManage={canAccessRoute('khusus')}
                  defaultBranch={profile.branch}
                  customCategories={customKhususCategories}
                  onAddCustomCategory={async (name) => {
                    if (firebaseLinked) {
                      await addCustomCategoryInFirestore('khusus', name, effectiveUid);
                      showToast(`Kategori khusus "${name}" tersimpan permanen di cloud.`);
                    } else {
                      const updated = await addCustomCategoryServer('khusus', name);
                      setCustomKhususCategories(updated);
                      showToast(`Kategori khusus "${name}" tersimpan & tersinkron live.`);
                    }
                  }}
                  onDeleteCustomCategory={async (name) => {
                    if (firebaseLinked) {
                      await deleteCustomCategoryInFirestore('khusus', name, effectiveUid);
                      showToast(`Kategori khusus "${name}" dihapus dari daftar dropdown cloud.`);
                    } else {
                      const updated = await deleteCustomCategoryServer('khusus', name);
                      setCustomKhususCategories(updated);
                      showToast(`Kategori khusus "${name}" dihapus dari daftar dropdown.`);
                    }
                  }}
                  debts={debts}
                  vaultPockets={vaultSummary.pocketOptions}
                  onOpenUtang={openUtangWithFocus}
                  onCreateDebt={async (payload) => {
                    if (firebaseLinked) {
                      const res = await createDebtInFirestore(payload, effectiveUid, effectiveName, profile.branch);
                      if (payload.vaultSourceBucket) {
                        await syncDebtLoanToVault(res.debtId, payload);
                      }
                      showToast(
                        payload.vaultSourceBucket
                          ? `Pinjaman khusus dari ${payload.lenderName} tercatat & saldo brankas berkurang.`
                          : `Pinjaman khusus dari ${payload.lenderName} tersimpan permanen di cloud.`
                      );
                    } else {
                      const res = await createDebtServer(payload);
                      upsertDebtInState(res.debt);
                      upsertTxInState(res.transaction);
                      if (res.vaultEntry) upsertVaultEntryInState(res.vaultEntry);
                      showToast(
                        payload.vaultSourceBucket
                          ? `Pinjaman khusus dari ${res.debt.lenderName} tercatat & saldo brankas berkurang.`
                          : `Pinjaman khusus dari ${res.debt.lenderName} tercatat & saldo bertambah.`
                      );
                    }
                  }}
                  onCreateRow={async (payload, customId) => {
                    if (firebaseLinked) {
                      const cloudIsAdmin = await assertCloudProfileReady();
                      const allowVerified = canWriteVerifiedInCloud && cloudIsAdmin;
                      const safePayload = allowVerified || payload.status !== 'terverifikasi'
                        ? payload
                        : { ...payload, status: 'tercatat' as TransactionStatus };
                      await createTransaction(safePayload, effectiveUid, effectiveName, allowVerified, customId);
                      showToast(
                        allowVerified
                          ? 'Data keuangan khusus tersimpan permanen di Cloud Firestore.'
                          : 'Data keuangan khusus tersimpan sebagai Tercatat (akun Google non-Admin).'
                      );
                    } else {
                      const created = await createTransactionServer(payload, customId);
                      upsertTxInState(created);
                      showToast('Data keuangan khusus tersimpan & tersinkron live ke semua akun yang berizin.');
                    }
                  }}
                  onUpdateRow={async (txId, payload) => {
                    if (firebaseLinked) {
                      const cloudIsAdmin = await assertCloudProfileReady();
                      const allowVerified = canWriteVerifiedInCloud && cloudIsAdmin;
                      const safePayload = allowVerified || payload.status !== 'terverifikasi'
                        ? payload
                        : { ...payload, status: 'tercatat' as TransactionStatus };
                      await updateTransaction(txId, safePayload, allowVerified, effectiveUid, effectiveName);
                    } else {
                      const updated = await updateTransactionServer(txId, payload);
                      upsertTxInState(updated);
                    }
                  }}
                  onDeleteRow={handleDeleteTransaction}
                />
              )}

              {activeRoute === 'brankas' && (
                <BrankasView
                  entries={vaultEntries}
                  transactions={dailyOnlyTransactions}
                  customVaultCategories={customVaultCategories}
                  selectedDate={selectedDate}
                  selectedYear={selectedYear}
                  fallbackActive={firebaseLinked && vaultCloudDenied}
                  onCreateEntry={handleCreateVaultEntry}
                  onUpdateEntry={handleUpdateVaultEntry}
                  onDeleteEntry={handleDeleteVaultEntry}
                  onAddCategory={handleAddVaultCategory}
                  onDeleteCategory={handleDeleteVaultCategory}
                  onOpenDailyDate={(isoDate) => {
                    handleChangeDate(isoDate);
                    setActiveRoute('daily');
                  }}
                  onOpenUtang={() => setActiveRoute('utang')}
                />
              )}

              {activeRoute === 'utang' && (
                <UtangView
                  debts={debts}
                  canAccessKhusus={canAccessRoute('khusus')}
                  isManager={isDirektur || isAdmin}
                  currentUserId={effectiveUid}
                  focusTarget={utangFocus}
                  onAddDebtPayment={async (debtId, payload) => {
                    if (firebaseLinked) {
                      const target = debts.find((d) => d.id === debtId);
                      if (!target) throw new Error('Catatan utang tidak ditemukan.');
                      await addDebtPaymentInFirestore(target, payload, effectiveUid, effectiveName, profile.branch);
                      if (target.vaultSourceBucket) {
                        await syncDebtRepayToVault(target, payload.amount, payload.paidDate, payload.notes);
                      }
                      showToast(`Pembayaran utang ke ${target.lenderName} tersimpan permanen di cloud.`);
                    } else {
                      const res = await addDebtPaymentServer(debtId, payload);
                      upsertDebtInState(res.debt);
                      upsertTxInState(res.createdTx);
                      if (res.vaultEntry) upsertVaultEntryInState(res.vaultEntry);
                      showToast(
                        res.debt.status === 'sudah_terbayar'
                          ? `Utang ke ${res.debt.lenderName} lunas & saldo terpotong.`
                          : `Cicilan utang ke ${res.debt.lenderName} tercatat & sisa utang berkurang.`
                      );
                    }
                  }}
                  onDeleteDebtPayment={async (debtId, paymentId) => {
                    if (firebaseLinked) {
                      const target = debts.find((d) => d.id === debtId);
                      if (!target) throw new Error('Catatan utang tidak ditemukan.');
                      await deleteDebtPaymentInFirestore(target, paymentId, effectiveUid, effectiveName);
                      if (target.vaultSourceBucket && useCloudVault) {
                        await deleteVaultEntriesByDebtInFirestore(debtId, paymentId).catch(() => undefined);
                      }
                      showToast('Riwayat cicilan dibatalkan & sisa utang dikembalikan.');
                    } else {
                      const res = await deleteDebtPaymentServer(debtId, paymentId);
                      upsertDebtInState(res.debt);
                      if (res.deletedTxId) removeTxInState(res.deletedTxId);
                      if (res.deletedVaultIds) {
                        for (const vid of res.deletedVaultIds) removeVaultEntryInState(vid);
                      }
                      showToast('Riwayat cicilan dibatalkan & sisa utang dikembalikan.');
                    }
                  }}
                  onUpdateDebtStatus={async (debtId, status, paidDate) => {
                    if (firebaseLinked) {
                      const target = debts.find((d) => d.id === debtId);
                      if (!target) throw new Error('Catatan utang tidak ditemukan.');
                      const remainingBefore = getDebtRemainingAmount(target);
                      await updateDebtStatusInFirestore(target, status, paidDate, effectiveUid, effectiveName, profile.branch);
                      if (target.vaultSourceBucket && status === 'sudah_terbayar' && remainingBefore > 0) {
                        await syncDebtRepayToVault(target, remainingBefore, paidDate || target.borrowDate);
                      } else if (target.vaultSourceBucket && status === 'belum_terbayar' && useCloudVault) {
                        await deleteVaultEntriesByDebtInFirestore(debtId).catch(() => undefined);
                      }
                    } else {
                      const res = await updateDebtStatusServer(debtId, status, paidDate);
                      upsertDebtInState(res.debt);
                      if (res.createdTx) upsertTxInState(res.createdTx);
                      if (res.vaultEntry) upsertVaultEntryInState(res.vaultEntry);
                      if (res.deletedVaultIds) {
                        for (const vid of res.deletedVaultIds) removeVaultEntryInState(vid);
                      }
                      if (res.deletedTxIds) {
                        for (const tid of res.deletedTxIds) removeTxInState(tid);
                      } else if (res.deletedTxId) {
                        removeTxInState(res.deletedTxId);
                      }
                    }
                    showToast(
                      status === 'sudah_terbayar'
                        ? 'Utang ditandai lunas & saldo berkurang.'
                        : 'Status utang dikembalikan ke Belum Terbayar.'
                    );
                  }}
                  onDeleteDebt={async (debtId) => {
                    if (firebaseLinked) {
                      const target = debts.find((d) => d.id === debtId);
                      if (!target) throw new Error('Catatan utang tidak ditemukan.');
                      await deleteDebtToTrashInFirestore(target, transactions, effectiveUid, effectiveName);
                      if (target.vaultSourceBucket && useCloudVault) {
                        await deleteVaultEntriesByDebtInFirestore(debtId).catch(() => undefined);
                      }
                      setLiveTrashTick((n) => n + 1);
                      showToast('Catatan utang dipindahkan ke Riwayat Hapus cloud (bisa dipulihkan 5 hari).');
                    } else {
                      const deletedTxIds = await deleteDebtServer(debtId);
                      removeDebtInState(debtId);
                      for (const tid of deletedTxIds) removeTxInState(tid);
                      setVaultEntries((prev) => prev.filter((v) => v.linkedDebtId !== debtId));
                      showToast('Catatan utang beserta transaksi terkait berhasil dihapus.');
                    }
                  }}
                  onNavigateKhusus={() => setActiveRoute('khusus')}
                />
              )}

              {activeRoute === 'monthly' && canAccessRoute('monthly') && (
                <MonthlyReportView
                  selectedYear={selectedYear}
                  selectedMonth={selectedMonth}
                  onChangeMonth={setSelectedMonth}
                  transactions={selectedYearTransactions}
                  cumulativeTransactions={transactions}
                  debts={debts}
                  canAccessKhusus={canAccessRoute('khusus')}
                  onOpenUtang={() => setActiveRoute('utang')}
                  onOpenDate={(isoDate, onlyKhusus) => {
                    handleChangeDate(isoDate);
                    setActiveRoute(onlyKhusus ? 'khusus' : 'daily');
                  }}
                />
              )}

              {activeRoute === 'annual' && canAccessRoute('annual') && (
                <AnnualReportView
                  selectedYear={selectedYear}
                  transactions={selectedYearTransactions}
                  cumulativeTransactions={transactions}
                  debts={debts}
                  canAccessKhusus={canAccessRoute('khusus')}
                  onOpenUtang={() => setActiveRoute('utang')}
                  onOpenMonth={(month) => {
                    setSelectedMonth(month);
                    setActiveRoute('monthly');
                  }}
                />
              )}

              {activeRoute === 'settings' && (
                <SettingsView
                  liveWeather={liveWeather}
                  onEditAvatar={() => setProfilePhotoOpen(true)}
                  onOpenApprovals={isDirektur || isAdmin ? () => setApprovalsOpen(true) : undefined}
                  onOpenGuide={() => setActiveRoute('guide')}
                  onToast={showToast}
                />
              )}

              {activeRoute === 'guide' && (
                <GuideView
                  onNavigate={setActiveRoute}
                  canAccessRoute={canAccessRoute}
                />
              )}

              {activeRoute === 'trash' && (
                <TrashView
                  isAdmin={isDirektur || isAdmin}
                  firebaseLinked={firebaseLinked}
                  canSeeKhusus={canAccessRoute('khusus')}
                  currentUserId={effectiveUid}
                  currentUserName={effectiveName}
                  refreshSignal={liveTrashTick}
                  onRestored={(item) => {
                    if (!firebaseLinked) void loadServerData(true);
                    showToast(`"${item.title}" dipulihkan kembali ke ${item.sourceLabel}.`);
                  }}
                />
              )}
            </>
          )}
          </div>
        </main>

        <ThemeBottomShowcase
          theme={holidayTheme}
          route={activeRoute}
          weatherOverlay={liveWeather.descriptor.bannerOverlay}
          weatherLabel={
            liveWeather.weather
              ? `${liveWeather.location.city} ${liveWeather.weather.tempC}°C · ${liveWeather.descriptor.label}`
              : undefined
          }
        />
      </div>

      {/* Director & Admin Approval & Notifications Modal */}
      {(isDirektur || isAdmin) && (
        <AccountApprovalsModal
          open={approvalsOpen}
          onClose={() => setApprovalsOpen(false)}
          liveRefreshKey={liveAccountsTick}
        />
      )}

      {/* Edit Profile Photo Modal (Available for ALL accounts) */}
      <ProfilePhotoModal
        open={profilePhotoOpen}
        onClose={() => setProfilePhotoOpen(false)}
        onSaved={(msg) => showToast(msg)}
      />

      {/* Switch Account Modal (recommended server accounts, remembered accounts, add account) */}
      <SwitchAccountModal
        open={switchAccountOpen}
        initialTarget={switchAccountTarget}
        initialMode={switchAccountMode}
        onClose={() => {
          setSwitchAccountOpen(false);
          setSwitchAccountTarget(null);
        }}
        onSwitched={(uname) => showToast(`Berhasil berpindah ke akun @${uname}.`)}
        onGoToRegister={() => {
          setSwitchAccountOpen(false);
          void signOutUser();
        }}
      />

      {/* Manage Account Modal (Profil, Keamanan, Hak Akses, Akun & Perangkat) */}
      <ManageAccountModal
        open={manageAccountOpen}
        onClose={() => setManageAccountOpen(false)}
        onEditAvatar={() => setProfilePhotoOpen(true)}
        onOpenSwitchAccount={(opts) => {
          setSwitchAccountTarget(opts?.target || null);
          setSwitchAccountMode(opts?.mode || 'list');
          setSwitchAccountOpen(true);
        }}
        onOpenApprovals={isDirektur || isAdmin ? () => setApprovalsOpen(true) : undefined}
        onOpenSettingsAccess={() => setActiveRoute('settings')}
        onSignOut={() => void signOutUser()}
        onToast={(msg, tone) => showToast(msg, tone || 'success')}
      />

      {/* Compact Floating Theme Preview Bar (local-only, visible only when preview is active) */}
      {previewDateISO && (isDirektur || isAdmin) && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 no-print max-w-[96vw]">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-slate-900/95 text-white border border-amber-300/45 shadow-2xl px-3.5 py-2 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-300/20 text-amber-300 shrink-0">
                <Palette className="w-3.5 h-3.5" />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold text-amber-200 whitespace-nowrap">
                  Pratinjau Lokal · {holidayTheme.badgeText}
                </p>
                <p className="text-[10px] text-slate-300 whitespace-nowrap">
                  Simulasi tanggal {formatIsoShortId(previewDateISO)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepPreview(-1)}
                title="Tema sebelumnya"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepPreview(1)}
                title="Tema berikutnya"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveRoute('settings');
                  try {
                    window.sessionStorage.setItem('tiki:open-theme-review', '1');
                  } catch {
                    // Ignore session storage errors
                  }
                  window.setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('tiki:open-theme-review'));
                  }, 60);
                }}
                title="Kembali ke menu review & jadwal tema"
                className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/20 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                <Palette className="w-3 h-3 text-amber-200" />
                Menu Review
              </button>
              <button
                type="button"
                onClick={() => setThemePreviewDateISO(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Kembali Otomatis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-intrusive Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print tiki-enter-dashboard">
          <div
            className={`overflow-hidden rounded-xl shadow-xl border text-sm font-medium max-w-sm ${
              toast.tone === 'success'
                ? 'bg-slate-900/95 text-white border-white/15 backdrop-blur-sm'
                : 'bg-red-700 text-white border-red-800'
            }`}
          >
            {toast.tone === 'success' && (
              <div className="h-1 w-full" style={{ background: holidayTheme.accentGradientStyle }} />
            )}
            <div className="flex items-center gap-2.5 px-4 py-3">
              {toast.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-200 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const welcomeTheme = getActiveHolidayTheme();

  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceShell />
        {showWelcome && (
          <WelcomeSplashOverlay
            theme={welcomeTheme}
            onComplete={() => setShowWelcome(false)}
          />
        )}
      </AuthProvider>
    </ErrorBoundary>
  );
}
