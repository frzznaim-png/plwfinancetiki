import { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Menu, FileSpreadsheet, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { Sidebar, type ActiveRoute } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { DailyReportView } from './components/DailyReportView';
import { CorporateView } from './components/CorporateView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { AnnualReportView } from './components/AnnualReportView';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { getTodayISO } from './lib/formatters';
import {
  createCorporateCompany,
  createTransaction,
  deleteCorporateCompany,
  deleteTransaction,
  sortTransactionsDesc,
  updateCorporateCompany,
  updateTransaction,
  updateTransactionStatus,
} from './lib/firestoreService';
import {
  DAILY_MENU_ID,
  type CorporateCompany,
  type FinanceMenu,
  type FinancialTransaction,
  type TransactionStatus,
} from './types/finance';

const AVAILABLE_YEARS = [2024, 2025, 2026, 2027];

function WorkspaceShell() {
  const { firebaseUser, profile, role, isAdmin, authReady, signOutUser } = useAuth();
  const initialToday = getTodayISO();
  const initialYear = Number(initialToday.slice(0, 4));
  const [selectedYear, setSelectedYear] = useState<number>(
    AVAILABLE_YEARS.includes(initialYear) ? initialYear : 2026
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(
    Number(initialToday.slice(5, 7)) || 1
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialToday);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dailyMenu, setDailyMenu] = useState<FinanceMenu | null>(null);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [corporateCompanies, setCorporateCompanies] = useState<CorporateCompany[]>([]);
  const [txLoading, setTxLoading] = useState(true);

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const uid = firebaseUser?.uid;
  const userActive = Boolean(profile?.isActive);

  // Realtime listener for the primary Laporan Harian menu metadata (categories)
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    const q = query(
      collection(db, 'menus'),
      where('id', '==', DAILY_MENU_ID),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          setDailyMenu(snap.docs[0].data() as FinanceMenu);
        } else {
          setDailyMenu(null);
        }
      },
      () => {
        setDailyMenu(null);
      }
    );
    return unsubscribe;
  }, [authReady, uid, userActive]);

  // Realtime listener for annual transactions (auto-updates Dashboard, Rekap per Bulan & Rekap per Tahun)
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    setTxLoading(true);
    const q = query(
      collection(db, 'transactions'),
      where('year', '==', selectedYear),
      limit(1000)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as FinancialTransaction)
          .filter(
            (tx) =>
              tx.menuId === DAILY_MENU_ID &&
              !tx.id.startsWith('demo_') &&
              !tx.id.startsWith('seed_')
          );
        setTransactions(sortTransactionsDesc(list));
        setTxLoading(false);
      },
      (error) => {
        setTxLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'transactions');
      }
    );
    return unsubscribe;
  }, [authReady, uid, selectedYear, userActive]);

  // Realtime listener for registered corporate companies
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    const q = query(collection(db, 'corporateCompanies'), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CorporateCompany)
          .sort((a, b) => a.name.localeCompare(b.name, 'id'));
        setCorporateCompanies(list);
      },
      () => {
        setCorporateCompanies([]);
      }
    );
    return unsubscribe;
  }, [authReady, uid, userActive]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-3 border-[#0040C0] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Memuat TIKI FinanceHub...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <LoginView />;
  }

  if (!profile.isActive && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">Akses Akun Dinonaktifkan</h2>
          <p className="text-sm text-slate-600 mb-6">
            Akun Anda saat ini sedang dinonaktifkan oleh Admin Keuangan TIKI. Silakan hubungi administrator untuk mengaktifkan kembali.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white cursor-pointer"
          >
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  const handleChangeDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    const y = Number(isoDate.slice(0, 4));
    const m = Number(isoDate.slice(5, 7));
    if (AVAILABLE_YEARS.includes(y) && y !== selectedYear) {
      setSelectedYear(y);
    }
    if (m >= 1 && m <= 12) {
      setSelectedMonth(m);
    }
  };

  const handleDeleteTransaction = async (tx: FinancialTransaction) => {
    await deleteTransaction(tx.id);
    showToast('Baris laporan berhasil dihapus.');
  };

  const handleUpdateTxStatus = async (txId: string, status: TransactionStatus) => {
    await updateTransactionStatus(
      txId,
      status,
      firebaseUser.uid,
      profile.displayName
    );
    showToast(
      status === 'terverifikasi'
        ? 'Transaksi telah diverifikasi & dikunci.'
        : 'Status verifikasi dibuka kembali.'
    );
  };

  const pageTitle =
    activeRoute === 'dashboard'
      ? `Dasbor Keuangan ${selectedYear}`
      : activeRoute === 'daily'
        ? 'Laporan Keuangan Harian'
        : activeRoute === 'corporate'
          ? `Pengiriman Corporate ${selectedYear}`
          : activeRoute === 'monthly'
            ? 'Rekapitulasi Bulanan'
            : `Rekapitulasi Tahunan ${selectedYear}`;

  return (
    <div className="min-h-screen flex bg-[#F4F6FA] text-slate-900">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        profile={profile}
        role={role}
        isAdmin={isAdmin}
        onSignOut={() => void signOutUser()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 hidden sm:block">
                Cabang Utama Kota Palu / {role === 'admin' ? 'Admin' : 'Karyawan'}
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeRoute !== 'daily' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    setSelectedYear(y);
                    setSelectedDate(`${y}${selectedDate.slice(4)}`);
                  }}
                  aria-label="Pilih tahun laporan"
                  className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer tabular-nums"
                >
                  {AVAILABLE_YEARS.map((y) => (
                    <option key={y} value={y}>
                      Tahun {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeRoute !== 'daily' && (
              <button
                type="button"
                onClick={() => setActiveRoute('daily')}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span className="hidden sm:inline">Input Laporan Harian</span>
                <span className="sm:hidden">Input</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-3 sm:px-4 lg:px-5 py-5 max-w-[1600px] w-full mx-auto">
          {activeRoute === 'dashboard' && (
            <DashboardView
              selectedYear={selectedYear}
              transactions={transactions}
              loading={txLoading}
              onOpenDailyReport={() => setActiveRoute('daily')}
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
              transactions={transactions}
              currentUserId={firebaseUser.uid}
              currentUserName={profile.displayName}
              defaultBranch={profile.branch}
              isAdmin={isAdmin}
              onCreateRow={async (payload, customId) => {
                await createTransaction(
                  payload,
                  firebaseUser.uid,
                  profile.displayName,
                  isAdmin,
                  customId
                );
                showToast('Baris harian tersimpan & langsung masuk ke rekap bulanan/tahunan.');
              }}
              onUpdateRow={async (txId, payload) => {
                await updateTransaction(
                  txId,
                  payload,
                  isAdmin,
                  firebaseUser.uid,
                  profile.displayName
                );
              }}
              onDeleteRow={handleDeleteTransaction}
              onUpdateStatus={handleUpdateTxStatus}
              onOpenCorporate={() => setActiveRoute('corporate')}
            />
          )}

          {activeRoute === 'corporate' && (
            <CorporateView
              selectedYear={selectedYear}
              selectedMonth={selectedMonth}
              selectedDate={selectedDate}
              onChangeDate={handleChangeDate}
              onOpenDailyReport={() => setActiveRoute('daily')}
              transactions={transactions}
              companies={corporateCompanies}
              currentUserId={firebaseUser.uid}
              defaultBranch={profile.branch}
              isAdmin={isAdmin}
              onCreateCompany={async (payload) => {
                const created = await createCorporateCompany(payload, firebaseUser.uid);
                showToast(`Perusahaan "${created.name}" berhasil didaftarkan.`);
                return created;
              }}
              onUpdateCompany={async (companyId, payload) => {
                await updateCorporateCompany(companyId, payload);
                showToast('Data perusahaan berhasil diperbarui.');
              }}
              onDeleteCompany={async (companyId) => {
                await deleteCorporateCompany(companyId);
                showToast('Perusahaan berhasil dihapus.');
              }}
              onCreateRow={async (payload, customId) => {
                await createTransaction(
                  payload,
                  firebaseUser.uid,
                  profile.displayName,
                  isAdmin,
                  customId
                );
                showToast('Pengiriman corporate berhasil disimpan (terpisah dari saldo kas harian).');
              }}
              onUpdateRow={async (txId, payload) => {
                await updateTransaction(
                  txId,
                  payload,
                  isAdmin,
                  firebaseUser.uid,
                  profile.displayName
                );
              }}
              onDeleteRow={handleDeleteTransaction}
              onUpdateStatus={handleUpdateTxStatus}
            />
          )}

          {activeRoute === 'monthly' && (
            <MonthlyReportView
              selectedYear={selectedYear}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              transactions={transactions}
              onOpenDate={(isoDate) => {
                handleChangeDate(isoDate);
                setActiveRoute('daily');
              }}
            />
          )}

          {activeRoute === 'annual' && (
            <AnnualReportView
              selectedYear={selectedYear}
              transactions={transactions}
              onOpenMonth={(month) => {
                setSelectedMonth(month);
                setActiveRoute('monthly');
              }}
            />
          )}
        </main>
      </div>

      {/* Non-intrusive Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium ${
              toast.tone === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-red-700 text-white border-red-800'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-200 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
