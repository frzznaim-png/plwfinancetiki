import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  Plus,
  Trash2,
  Check,
  Loader2,
  AlertCircle,
  Lock,
  ChevronLeft,
  ChevronRight,
  Clock,
  ArrowRight,
  ShieldCheck,
  X,
  Download,
  Printer,
  HandCoins,
} from 'lucide-react';
import { KpiCard } from './KpiCard';
import { ManageCategoriesModal } from './ManageCategoriesModal';
import { UserAvatarChip } from './UserAvatarChip';
import { MarqueeText } from './MarqueeText';
import {
  DAILY_MENU_ID,
  DEFAULT_BRANCH,
  MONTH_NAMES_ID,
  MONTHLY_DIRECTOR_CATEGORIES,
  MONTHLY_DIRECTOR_PREFIX,
  getDebtRemainingAmount,
  isDebtBorrowTransaction,
  isDebtCategoryName,
  isDebtTransaction,
  isMonthlyDirectorTransaction,
  type DebtRecord,
  type FinancialTransaction,
  type PaymentMethod,
} from '../types/finance';
import type { TransactionInputPayload } from '../lib/firestoreService';
import type { CreateDebtPayload } from '../lib/serverSync';
import {
  parseVaultPocketValue,
  type VaultPocketOption,
} from '../lib/vaultMetrics';
import { downloadSummaryReportAsJpg } from '../lib/summaryReportJpg';
import { computeFinancialTotals } from '../lib/tikikuBreakdown';
import {
  formatDateID,
  formatDateTimeWithTzID,
  formatRestoredBadgeID,
  formatRupiah,
  formatRupiahCompact,
  getTodayISO,
} from '../lib/formatters';
import { RupiahCell } from './RupiahCell';

interface KeuanganKhususViewProps {
  selectedDate: string;
  selectedYear: number;
  selectedMonth: number; // 1..12
  onChangeDate: (isoDate: string) => void;
  transactions: FinancialTransaction[];
  customCategories?: string[];
  onAddCustomCategory?: (name: string) => Promise<void>;
  onDeleteCustomCategory?: (name: string) => Promise<void>;
  debts?: DebtRecord[];
  onCreateDebt?: (payload: CreateDebtPayload) => Promise<void>;
  vaultPockets?: VaultPocketOption[];
  onOpenUtang?: (focus?: { scope?: 'daily' | 'khusus'; debtId?: string }) => void;
  canManage: boolean;
  defaultBranch: string;
  onCreateRow: (payload: TransactionInputPayload, customId: string) => Promise<void>;
  onUpdateRow: (txId: string, payload: TransactionInputPayload) => Promise<void>;
  onDeleteRow: (tx: FinancialTransaction) => Promise<void>;
}

const PAYMENT_OPTIONS: PaymentMethod[] = ['Transfer Bank', 'Tunai / Kas', 'QRIS'];
const CUSTOM_CAT_SENTINEL = '__NEW_CATEGORY__';
const MANAGE_CAT_SENTINEL = '__MANAGE_CATEGORIES__';

function parseDigits(raw: string): number {
  const cleaned = raw.replace(/[^\d]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function buildKhususId(isoDate: string): string {
  const y = isoDate.slice(0, 4);
  const m = isoDate.slice(5, 7);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${MONTHLY_DIRECTOR_PREFIX}${y}_${m}_${Date.now().toString(36)}_${rand}`;
}

function shiftDateISO(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = Math.min(2100, Math.max(2000, dt.getFullYear()));
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function KeuanganKhususView({
  selectedDate,
  selectedYear,
  selectedMonth,
  onChangeDate,
  transactions,
  customCategories = [],
  onAddCustomCategory,
  onDeleteCustomCategory,
  debts = [],
  onCreateDebt,
  vaultPockets = [],
  onOpenUtang,
  canManage,
  defaultBranch,
  onCreateRow,
  onUpdateRow,
  onDeleteRow,
}: KeuanganKhususViewProps) {
  const todayISO = getTodayISO();
  const [recapMonthFilter, setRecapMonthFilter] = useState<number>(selectedMonth); // 0 = Semua Bulan
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [exportingJpg, setExportingJpg] = useState(false);
  const [showManageCats, setShowManageCats] = useState(false);

  // Pinjam Uang / Utang Khusus quick form state
  const [debtFormOpen, setDebtFormOpen] = useState(false);
  const [debtName, setDebtName] = useState('');
  const [debtAmountRaw, setDebtAmountRaw] = useState('');
  const [debtDate, setDebtDate] = useState(selectedDate <= todayISO ? selectedDate : todayISO);
  const [debtMethod, setDebtMethod] = useState<string>('');
  const [debtNotes, setDebtNotes] = useState('');
  const [debtSource, setDebtSource] = useState<'external' | 'brankas'>('external');
  const [debtVaultPocket, setDebtVaultPocket] = useState<string>('sedekah');
  const [savingDebt, setSavingDebt] = useState(false);
  const [debtFeedback, setDebtFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDebtDate(selectedDate <= todayISO ? selectedDate : todayISO);
  }, [selectedDate, todayISO]);

  const [drafts, setDrafts] = useState<
    Record<string, { desc: string; pemasukan: string; pengeluaran: string; notes: string }>
  >({});

  // Blank inline new row state (nothing pinned, starts completely empty)
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<string>('');
  const [newMethod, setNewMethod] = useState<string>('');
  const [newPemasukan, setNewPemasukan] = useState('');
  const [newPengeluaran, setNewPengeluaran] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [addingNew, setAddingNew] = useState(false);

  const [addingCatFor, setAddingCatFor] = useState<string | null>(null); // 'new' or tx.id
  const [customCatDraft, setCustomCatDraft] = useState('');

  useEffect(() => {
    setDrafts({});
    setRowError(null);
    setSavedKey(null);
    setAddingCatFor(null);
    setCustomCatDraft('');
  }, [selectedDate]);

  useEffect(() => {
    if (recapMonthFilter !== 0) {
      setRecapMonthFilter(selectedMonth);
    }
  }, [selectedMonth]);

  const allKhususTxs = useMemo(
    () => transactions.filter((tx) => isMonthlyDirectorTransaction(tx)),
    [transactions]
  );

  const unpaidKhususDebt = useMemo(() => {
    const active = debts.filter(
      (d) => d.scope === 'khusus' && getDebtRemainingAmount(d) > 0
    );
    const partialCount = active.filter((d) => d.status === 'sebagian').length;
    return {
      total: active.reduce((s, d) => s + getDebtRemainingAmount(d), 0),
      count: active.length,
      partialCount,
    };
  }, [debts]);

  const categoryOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const pushUnique = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.toLowerCase() === 'lain-lain' || isDebtCategoryName(trimmed)) return;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(trimmed);
    };
    for (const c of MONTHLY_DIRECTOR_CATEGORIES) pushUnique(c);
    for (const c of customCategories) pushUnique(c);
    for (const tx of allKhususTxs) pushUnique(tx.category);
    return list;
  }, [customCategories, allKhususTxs]);

  const categoryUsageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of allKhususTxs) {
      const k = (tx.category || '').trim().toLowerCase();
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  }, [allKhususTxs]);

  const handleConfirmCustomCategory = async (targetTx?: FinancialTransaction) => {
    const cleaned = customCatDraft.trim().slice(0, 80);
    if (cleaned.length < 2) {
      setRowError('Nama kategori baru minimal 2 karakter.');
      return;
    }
    if (isDebtCategoryName(cleaned)) {
      setRowError('Kategori Pinjaman / Utang dan Pembayaran Utang hanya dikelola dari menu Utang.');
      return;
    }
    const existing = categoryOptions.find((c) => c.toLowerCase() === cleaned.toLowerCase());
    const finalCat = existing || cleaned;
    setRowError(null);
    try {
      if (!existing && onAddCustomCategory) {
        await onAddCustomCategory(cleaned);
      }
      setAddingCatFor(null);
      setCustomCatDraft('');
      if (targetTx) {
        await handleSaveRow(targetTx, { category: finalCat });
      } else {
        setNewCategory(finalCat);
      }
    } catch (err) {
      setRowError(err instanceof Error ? err.message : 'Gagal menyimpan kategori baru.');
    }
  };

  const handleSubmitDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateDebt) return;
    setRowError(null);
    setDebtFeedback(null);
    const isBrankas = debtSource === 'brankas';
    const pickedPocket = isBrankas ? parseVaultPocketValue(debtVaultPocket) : null;
    const effectiveName = isBrankas && pickedPocket
      ? `Brankas — ${pickedPocket.label}`
      : debtName.trim();
    const numeric = parseDigits(debtAmountRaw);
    if (!isBrankas && effectiveName.length < 2) {
      setRowError('Nama pemberi pinjaman minimal 2 karakter.');
      return;
    }
    if (!isBrankas && !debtMethod) {
      setRowError('Pilih metode pembayaran terlebih dahulu.');
      return;
    }
    if (numeric <= 0) {
      setRowError('Nominal pinjaman harus lebih dari Rp 0.');
      return;
    }
    if (!debtDate || debtDate > todayISO) {
      setRowError('Tanggal pinjam tidak boleh melebihi hari ini.');
      return;
    }
    setSavingDebt(true);
    try {
      await onCreateDebt({
        scope: 'khusus',
        lenderName: effectiveName,
        amount: numeric,
        borrowDate: debtDate,
        paymentMethod: isBrankas ? 'Tunai / Kas' : debtMethod,
        notes: debtNotes.trim(),
        ...(pickedPocket
          ? {
              vaultSourceBucket: pickedPocket.bucket,
              vaultSourceCategory: pickedPocket.category,
            }
          : {}),
      });
      setDebtName('');
      setDebtAmountRaw('');
      setDebtNotes('');
      setDebtMethod('');
      setDebtSource('external');
      const savedDate = debtDate;
      setDebtDate(savedDate);
      if (savedDate !== selectedDate) {
        onChangeDate(savedDate);
      }
      setDebtFeedback(
        isBrankas && pickedPocket
          ? `Pinjaman dari Brankas (${pickedPocket.label}) sebesar ${formatRupiah(numeric)} masuk tanggal ${formatDateID(savedDate)} & saldo brankas berkurang.`
          : `Pinjaman dari ${effectiveName} (${formatRupiah(numeric)}) masuk tanggal ${formatDateID(savedDate)} & saldo ${debtMethod} bertambah.`
      );
    } catch (err) {
      setRowError(err instanceof Error ? err.message : 'Gagal menyimpan pinjaman.');
    } finally {
      setSavingDebt(false);
    }
  };

  // Entries strictly for the active date (daily input mode)
  const dateTxs = useMemo(
    () =>
      allKhususTxs
        .filter((tx) => tx.date === selectedDate)
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return ta - tb || a.id.localeCompare(b.id);
        }),
    [allKhususTxs, selectedDate]
  );

  const dayTotals = useMemo(() => {
    const fin = computeFinancialTotals(dateTxs);
    let latestTx: FinancialTransaction | null = null;
    let latestMs = 0;
    for (const tx of dateTxs) {
      const ms = tx.updatedAt?.toMillis?.() ?? tx.createdAt?.toMillis?.() ?? 0;
      if (ms >= latestMs) {
        latestMs = ms;
        latestTx = tx;
      }
    }
    return {
      pemasukan: fin.pemasukanDiterima,
      pinjamanMasuk: fin.pinjamanMasuk,
      totalKasMasuk: fin.totalKasMasuk,
      pengeluaran: fin.pengeluaran,
      pembayaranUtang: fin.pembayaranUtang,
      saldo: fin.saldoKas,
      saldoTunai: fin.saldoTunai,
      saldoNonTunai: fin.saldoNonTunai,
      count: dateTxs.length,
      latestTx,
    };
  }, [dateTxs]);

  // Period-filtered Keuangan Khusus recap (grouped per day)
  const periodKhususTxs = useMemo(() => {
    return allKhususTxs.filter((tx) => {
      if (tx.year !== selectedYear) return false;
      if (recapMonthFilter !== 0 && tx.month !== recapMonthFilter) return false;
      return true;
    });
  }, [allKhususTxs, selectedYear, recapMonthFilter]);

  const periodTotals = useMemo(() => {
    const fin = computeFinancialTotals(periodKhususTxs);
    return {
      pemasukan: fin.pemasukanDiterima,
      pinjamanMasuk: fin.pinjamanMasuk,
      totalKasMasuk: fin.totalKasMasuk,
      tunaiIn: fin.tunaiIn,
      tunaiOut: fin.tunaiOut,
      nonTunaiTransfer: fin.nonTunaiTransfer,
      nonTunaiQris: fin.nonTunaiQris,
      nonTunaiOut: fin.nonTunaiOut,
      pengeluaran: fin.pengeluaran,
      pembayaranUtang: fin.pembayaranUtang,
      saldo: fin.saldoKas,
      saldoTunai: fin.saldoTunai,
      saldoNonTunai: fin.saldoNonTunai,
      tikikuTransfer: fin.tikikuTransfer,
      tikikuQris: fin.tikikuQris,
      count: periodKhususTxs.length,
    };
  }, [periodKhususTxs]);

  const dailyRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        pemasukan: number;
        pinjamanMasuk: number;
        pengeluaran: number;
        count: number;
        latestTx: FinancialTransaction;
      }
    >();
    for (const tx of periodKhususTxs) {
      const isLoan = tx.type === 'pemasukan' && isDebtBorrowTransaction(tx);
      const cashIn = tx.type === 'pemasukan' && !isLoan ? tx.amount : 0;
      const loanIn = isLoan ? tx.amount : 0;
      const cashOut = tx.type === 'pengeluaran' ? tx.amount : 0;
      const existing = map.get(tx.date);
      if (!existing) {
        map.set(tx.date, {
          date: tx.date,
          pemasukan: cashIn,
          pinjamanMasuk: loanIn,
          pengeluaran: cashOut,
          count: 1,
          latestTx: tx,
        });
      } else {
        existing.pemasukan += cashIn;
        existing.pinjamanMasuk += loanIn;
        existing.pengeluaran += cashOut;
        existing.count += 1;
        const currMs = existing.latestTx.updatedAt?.toMillis?.() ?? 0;
        const nextMs = tx.updatedAt?.toMillis?.() ?? 0;
        if (nextMs >= currMs) existing.latestTx = tx;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [periodKhususTxs]);

  const flashSaved = (key: string) => {
    setSavedKey(key);
    window.setTimeout(() => {
      setSavedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const getDraft = (tx: FinancialTransaction) => {
    const existing = drafts[tx.id];
    if (existing) return existing;
    return {
      desc: tx.description,
      pemasukan: tx.type === 'pemasukan' && tx.amount > 0 ? String(tx.amount) : '',
      pengeluaran: tx.type === 'pengeluaran' && tx.amount > 0 ? String(tx.amount) : '',
      notes: tx.notes || '',
    };
  };

  const patchDraft = (
    tx: FinancialTransaction,
    patch: Partial<{ desc: string; pemasukan: string; pengeluaran: string; notes: string }>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [tx.id]: { ...getDraft(tx), ...patch },
    }));
  };

  const clearDraft = (id: string) => {
    setDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleSaveRow = async (
    tx: FinancialTransaction,
    override?: {
      desc?: string;
      pemasukan?: string;
      pengeluaran?: string;
      notes?: string;
      category?: string;
      paymentMethod?: PaymentMethod;
    }
  ) => {
    if (!canManage) return;
    const current = getDraft(tx);
    const descVal = (override?.desc ?? current.desc).trim();
    const pemVal = parseDigits(override?.pemasukan ?? current.pemasukan);
    const pengVal = parseDigits(override?.pengeluaran ?? current.pengeluaran);
    const notesVal = (override?.notes ?? current.notes).trim();
    const catVal = override?.category ?? tx.category;
    const methodVal = override?.paymentMethod ?? tx.paymentMethod;

    if (descVal.length < 2) {
      setRowError('Nama / uraian minimal 2 karakter.');
      return;
    }
    const nextType =
      pemVal > 0 && pengVal === 0 ? 'pemasukan' : pengVal > 0 ? 'pengeluaran' : tx.type;
    const nextAmount = nextType === 'pemasukan' ? pemVal : pengVal;
    if (nextAmount <= 0) {
      setRowError('Nominal pemasukan atau pengeluaran harus lebih dari 0.');
      return;
    }

    if (
      tx.description === descVal &&
      tx.category === catVal &&
      tx.type === nextType &&
      tx.amount === nextAmount &&
      (tx.notes || '').trim() === notesVal &&
      tx.paymentMethod === methodVal
    ) {
      clearDraft(tx.id);
      return;
    }

    setRowError(null);
    setBusyKey(tx.id);
    try {
      await onUpdateRow(tx.id, {
        menuId: DAILY_MENU_ID,
        type: nextType,
        date: tx.date,
        referenceNo: tx.referenceNo || '',
        category: catVal,
        description: descVal,
        amount: nextAmount,
        branch: tx.branch || defaultBranch || DEFAULT_BRANCH,
        paymentMethod: methodVal,
        status: 'terverifikasi',
        notes: notesVal,
      });
      clearDraft(tx.id);
      flashSaved(tx.id);
    } catch (err) {
      setRowError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memperbarui data. Pastikan akun Google Admin/Direktur terhubung.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddRow = async () => {
    if (!canManage) return;
    const descVal = newDesc.trim();
    const pemVal = parseDigits(newPemasukan);
    const pengVal = parseDigits(newPengeluaran);

    if (descVal.length < 2) {
      setRowError('Isi nama / uraian terlebih dahulu (minimal 2 karakter).');
      return;
    }
    if (!newCategory) {
      setRowError('Pilih kategori terlebih dahulu.');
      return;
    }
    if (!newMethod) {
      setRowError('Pilih metode pembayaran terlebih dahulu.');
      return;
    }
    if (pemVal === 0 && pengVal === 0) {
      setRowError('Isi nominal Pemasukan atau Pengeluaran lebih dari 0.');
      return;
    }

    const nextType = pemVal > 0 ? 'pemasukan' : 'pengeluaran';
    const nextAmount = nextType === 'pemasukan' ? pemVal : pengVal;

    setRowError(null);
    setAddingNew(true);
    try {
      await onCreateRow(
        {
          menuId: DAILY_MENU_ID,
          type: nextType,
          date: selectedDate,
          referenceNo: '',
          category: newCategory,
          description: descVal,
          amount: nextAmount,
          branch: defaultBranch || DEFAULT_BRANCH,
          paymentMethod: newMethod as PaymentMethod,
          status: 'terverifikasi',
          notes: newNotes.trim(),
        },
        buildKhususId(selectedDate)
      );
      setNewDesc('');
      setNewCategory('');
      setNewMethod('');
      setNewPemasukan('');
      setNewPengeluaran('');
      setNewNotes('');
    } catch (err) {
      setRowError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan baris baru. Pastikan akun Google Admin/Direktur terhubung.'
      );
    } finally {
      setAddingNew(false);
    }
  };

  const handleDeleteClick = async (tx: FinancialTransaction) => {
    if (!canManage) return;
    setRowError(null);
    setBusyKey(tx.id);
    try {
      await onDeleteRow(tx);
      clearDraft(tx.id);
    } catch {
      setRowError('Gagal menghapus baris.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleNewKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleAddRow();
    }
  };

  const periodLabel =
    recapMonthFilter === 0
      ? `Tahun ${selectedYear}`
      : `${MONTH_NAMES_ID[recapMonthFilter - 1]} ${selectedYear}`;

  const handleExportJPG = async () => {
    setExportingJpg(true);
    try {
      let latestTx: FinancialTransaction | null = null;
      let latestMs = 0;
      const catMap = new Map<
        string,
        { category: string; count: number; pemasukan: number; pengeluaran: number }
      >();

      for (const tx of periodKhususTxs) {
        const isLoan = tx.type === 'pemasukan' && isDebtBorrowTransaction(tx);
        const cat = tx.category || 'Lain-lain';
        const cEntry = catMap.get(cat) || { category: cat, count: 0, pemasukan: 0, pengeluaran: 0 };
        cEntry.count += 1;
        if (tx.type === 'pemasukan') {
          if (!isLoan) cEntry.pemasukan += tx.amount;
        } else {
          cEntry.pengeluaran += tx.amount;
        }
        catMap.set(cat, cEntry);

        const ms = tx.updatedAt?.toMillis?.() ?? tx.createdAt?.toMillis?.() ?? 0;
        if (ms >= latestMs) {
          latestMs = ms;
          latestTx = tx;
        }
      }

      const safeSlug =
        recapMonthFilter === 0
          ? `TAHUN_${selectedYear}`
          : `${MONTH_NAMES_ID[recapMonthFilter - 1].toUpperCase()}_${selectedYear}`;

      const nowD = new Date();
      const themeDateISO =
        recapMonthFilter > 0 &&
        !(selectedYear === nowD.getFullYear() && recapMonthFilter === nowD.getMonth() + 1)
          ? `${selectedYear}-${String(recapMonthFilter).padStart(2, '0')}-15`
          : selectedYear !== nowD.getFullYear()
            ? `${selectedYear}-06-15`
            : undefined;
      await downloadSummaryReportAsJpg({
        fileName: `KEUANGAN_KHUSUS_${safeSlug}.jpg`,
        docBadge: 'KEUANGAN KHUSUS',
        titleText: periodLabel,
        periodTableTitle: `REKAP PER HARI (${periodLabel.toUpperCase()})`,
        periodColHeader: 'Tanggal',
        themeDateISO,
        routeKey: 'khusus',
        periodRows: dailyRecapRows.map((r) => ({
          label: formatDateID(r.date),
          count: r.count,
          pemasukan: r.pemasukan,
          pengeluaran: r.pengeluaran,
          saldo: r.pemasukan + r.pinjamanMasuk - r.pengeluaran,
        })),
        categoryRows: Array.from(catMap.values()),
        totalPemasukan: periodTotals.pemasukan,
        totalPengeluaran: periodTotals.pengeluaran,
        saldoBersih: periodTotals.saldo,
        saldoTunai: periodTotals.saldoTunai,
        saldoNonTunai: periodTotals.saldoNonTunai,
        totalKasMasuk: periodTotals.totalKasMasuk,
        tunaiIn: periodTotals.tunaiIn,
        tunaiOut: periodTotals.tunaiOut,
        nonTunaiTransfer: periodTotals.nonTunaiTransfer,
        nonTunaiQris: periodTotals.nonTunaiQris,
        nonTunaiOut: periodTotals.nonTunaiOut,
        tikikuTransfer: periodTotals.tikikuTransfer,
        pinjamanMasuk: periodTotals.pinjamanMasuk,
        pembayaranUtang: periodTotals.pembayaranUtang,
        saldoUtang: unpaidKhususDebt.total,
        unpaidDebtCount: unpaidKhususDebt.count,
        tikikuQris: periodTotals.tikikuQris,
        corporateTotal: 0,
        totalEntries: periodTotals.count,
        latestUpdateLabel: latestTx
          ? formatDateTimeWithTzID(
              latestTx.updatedAt || latestTx.createdAt,
              latestTx.updatedTzId,
              latestTx.updatedTz
            )
          : '',
        latestUpdatedBy: latestTx ? latestTx.updatedByName || latestTx.createdByName : '',
      });
    } finally {
      setExportingJpg(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Date Switcher (matching Laporan Keuangan Harian) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-[#002B7F]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0040C0]" />
              Khusus plw.direktur & plw.naim
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">{defaultBranch || DEFAULT_BRANCH}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {dayTotals.latestTx ? (
                <>
                  Update terakhir{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatDateTimeWithTzID(
                      dayTotals.latestTx.updatedAt || dayTotals.latestTx.createdAt,
                      dayTotals.latestTx.updatedTzId,
                      dayTotals.latestTx.updatedTz
                    )}
                  </strong>{' '}
                  oleh{' '}
                  <UserAvatarChip
                    uid={dayTotals.latestTx.updatedBy || dayTotals.latestTx.createdBy}
                    name={dayTotals.latestTx.updatedByName || dayTotals.latestTx.createdByName}
                    size="sm"
                  />
                </>
              ) : (
                'Belum ada input pada tanggal ini'
              )}
            </span>
          </div>
          <div className="space-y-0.5">
            <h2 className="text-xl font-bold text-slate-900 leading-tight">
              Keuangan Khusus
            </h2>
            <p className="text-xs font-semibold text-[#0040C0]">
              {formatDateID(selectedDate)}
            </p>
          </div>
          <p className="text-xs text-slate-500">
            Input pemasukan &amp; pengeluaran harian khusus (Gaji, BPJS, Listrik, Indihome, Inventaris, dll). Hasil input direkap per hari serta terhubung ke Dasbor, Rekapitulasi Bulanan, dan Tahunan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <div className="flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
              className="p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Hari sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              min="1990-01-01"
              max={todayISO}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value && e.target.value <= todayISO) onChangeDate(e.target.value);
              }}
              aria-label="Pilih tanggal keuangan khusus"
              className="px-2 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer tabular-nums"
            />
            <button
              type="button"
              disabled={selectedDate >= todayISO}
              onClick={() => {
                const next = shiftDateISO(selectedDate, 1);
                if (next <= todayISO) onChangeDate(next);
              }}
              className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Hari berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChangeDate(todayISO)}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Hari Ini
          </button>
          <button
            type="button"
            disabled={exportingJpg}
            onClick={() => void handleExportJPG()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {exportingJpg ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Unduh JPG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Clean Daily Input KPI Cards (Pemasukan Usaha & Pinjaman strictly separated) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          tone="blue"
          label={`Pemasukan Usaha Khusus`}
          value={formatRupiah(dayTotals.pemasukan)}
        />
        <KpiCard
          tone="red"
          label={`Total Pengeluaran Khusus`}
          value={formatRupiah(dayTotals.pengeluaran)}
        />
        <KpiCard
          tone={dayTotals.saldo >= 0 ? 'emerald' : 'red'}
          label="Selisih Bersih Tanggal Ini"
          value={formatRupiah(dayTotals.saldo)}
        />
        <KpiCard
          tone={unpaidKhususDebt.total > 0 ? 'rose' : 'slate'}
          label="Saldo Utang Khusus"
          value={formatRupiah(unpaidKhususDebt.total)}
          onClick={() => onOpenUtang?.({ scope: 'khusus' })}
          sub={
            unpaidKhususDebt.count > 0
              ? `${unpaidKhususDebt.count} belum lunas`
              : undefined
          }
        />
      </div>

      {/* Quick Pinjam Uang / Utang Khusus Section */}
      {canManage && onCreateDebt && (
        <div className="bg-white border border-indigo-200/80 rounded-xl overflow-hidden no-print">
          <button
            type="button"
            onClick={() => {
              setDebtFormOpen((v) => !v);
              setDebtFeedback(null);
            }}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-indigo-50/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <HandCoins className="w-4 h-4 text-indigo-700" />
              <span className="text-xs font-bold text-slate-900">
                Pinjam Uang / Utang Keuangan Khusus
              </span>
            </div>
            <span className="text-[11px] font-semibold text-indigo-700">
              {debtFormOpen ? 'Tutup' : '+ Catat Pinjaman'}
            </span>
          </button>
          {debtFormOpen && (
            <form onSubmit={handleSubmitDebt} className="px-4 pb-4 pt-2 border-t border-indigo-100 space-y-2.5 bg-indigo-50/25">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-600">Sumber Pinjaman:</span>
                <button
                  type="button"
                  onClick={() => {
                    setDebtSource('external');
                    setDebtMethod('');
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    debtSource === 'external'
                      ? 'bg-[#002B7F] text-white border-[#002B7F]'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Pihak Luar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDebtSource('brankas');
                    setDebtMethod('Tunai / Kas');
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    debtSource === 'brankas'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  Dari Brankas Kantor
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {debtSource === 'brankas' ? (
                  <select
                    value={debtVaultPocket}
                    onChange={(e) => setDebtVaultPocket(e.target.value)}
                    className="lg:col-span-2 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-white focus:border-emerald-600 focus:outline-none cursor-pointer"
                  >
                    {(vaultPockets.length > 0
                      ? vaultPockets
                      : [
                          { value: 'sedekah', bucket: 'sedekah', category: 'Uang Sedekah', label: 'Uang Sedekah', balance: 0 },
                          { value: 'tunai_penjualan', bucket: 'tunai_penjualan', category: 'Uang Setoran', label: 'Uang Setoran', balance: 0 },
                        ]
                    ).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} (Saldo: {formatRupiah(opt.balance)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={debtName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDebtName(next);
                      if (!next.trim()) setDebtMethod('');
                    }}
                    placeholder="Nama pemberi pinjaman..."
                    className="lg:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                  />
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={debtSource !== 'brankas' && (!debtName.trim() || !debtMethod)}
                  title={
                    debtSource !== 'brankas' && !debtName.trim()
                      ? 'Isi nama pemberi pinjaman terlebih dahulu'
                      : debtSource !== 'brankas' && !debtMethod
                        ? 'Pilih metode pembayaran terlebih dahulu'
                        : undefined
                  }
                  value={debtAmountRaw}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    setDebtAmountRaw(digits ? Number(digits).toLocaleString('id-ID') : '');
                    if (!digits) setDebtNotes('');
                  }}
                  placeholder="Nominal (Rp)"
                  className="px-3 py-2 text-xs font-mono font-semibold rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                <input
                  type="date"
                  max={todayISO}
                  value={debtDate}
                  onChange={(e) => {
                    if (e.target.value && e.target.value <= todayISO) setDebtDate(e.target.value);
                  }}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                />
                <select
                  value={debtSource === 'brankas' ? 'Tunai / Kas' : debtMethod}
                  disabled={debtSource === 'brankas' || !debtName.trim()}
                  title={
                    debtSource !== 'brankas' && !debtName.trim()
                      ? 'Isi nama pemberi pinjaman terlebih dahulu'
                      : undefined
                  }
                  onChange={(e) => {
                    const next = e.target.value;
                    setDebtMethod(next);
                    if (!next) {
                      setDebtAmountRaw('');
                      setDebtNotes('');
                    }
                  }}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 focus:border-[#0040C0] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed ${
                    debtSource !== 'brankas' && !debtMethod
                      ? 'bg-white text-slate-400 cursor-pointer'
                      : 'bg-white text-slate-800 cursor-pointer'
                  }`}
                >
                  {debtSource !== 'brankas' && <option value="">Pilih metode</option>}
                  {PAYMENT_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <input
                  type="text"
                  value={debtNotes}
                  disabled={
                    parseDigits(debtAmountRaw) <= 0 ||
                    (debtSource !== 'brankas' && (!debtName.trim() || !debtMethod))
                  }
                  title={
                    parseDigits(debtAmountRaw) <= 0
                      ? 'Isi nominal pinjaman terlebih dahulu'
                      : undefined
                  }
                  onChange={(e) => setDebtNotes(e.target.value)}
                  placeholder="Dipakai buat bayar apa? (opsional)"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                <button
                  type="submit"
                  disabled={savingDebt}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {savingDebt ? 'Menyimpan...' : 'Simpan Pinjaman Khusus'}
                </button>
              </div>
              {debtFeedback && (
                <p className="text-[11px] font-medium text-emerald-700">{debtFeedback}</p>
              )}
            </form>
          )}
        </div>
      )}

      {/* Main Input Table (Clean, zero pinned rows — categories only) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-slate-900 leading-tight">
                  Daftar Transaksi Khusus
                </h3>
                <p className="text-[11px] font-semibold text-[#0040C0]">
                  {formatDateID(selectedDate)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#002B7F]/10 text-[#002B7F] text-[10px] font-bold">
                <Lock className="w-3 h-3" />
                Akses Terbatas
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tidak ada baris yang di-pin. Isi nama, pilih kategori, masukkan nominal, lalu tekan Simpan atau Enter.
            </p>
          </div>
        </div>

        {rowError && (
          <div className="mx-4 mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{rowError}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-xs border-collapse">
            <thead>
              <tr className="bg-[#002B7F] text-white font-semibold">
                <th className="text-center px-2 py-2.5 w-[44px] border-r border-white/15">No</th>
                <th className="text-left px-3 py-2.5 w-[240px] border-r border-white/15">
                  Nama / Uraian
                </th>
                <th className="text-left px-2.5 py-2.5 w-[160px] border-r border-white/15">
                  Kategori
                </th>
                <th className="text-left px-2.5 py-2.5 w-[140px] border-r border-white/15">
                  Metode
                </th>
                <th className="text-right px-2.5 py-2.5 w-[145px] border-r border-white/15">
                  Pemasukan
                </th>
                <th className="text-right px-2.5 py-2.5 w-[145px] border-r border-white/15">
                  Pengeluaran
                </th>
                <th className="text-left px-2.5 py-2.5 min-w-[190px] border-r border-white/15">
                  Keterangan
                </th>
                <th className="text-center px-2 py-2.5 w-[72px] no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dateTxs.map((tx, idx) => {
                const draft = getDraft(tx);
                const busy = busyKey === tx.id;
                const saved = savedKey === tx.id;
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="text-center px-2 py-2 text-slate-500 font-medium border-r border-slate-100 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-100">
                      <input
                        type="text"
                        disabled={!canManage || busy}
                        value={draft.desc}
                        onChange={(e) => patchDraft(tx, { desc: e.target.value })}
                        onBlur={() => void handleSaveRow(tx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="w-full px-2 py-1 font-semibold text-slate-900 rounded border border-transparent hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none bg-transparent"
                      />
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 px-2 mt-0.5 min-w-0">
                        <span className="shrink-0 whitespace-nowrap">
                          {formatDateTimeWithTzID(tx.updatedAt || tx.createdAt, tx.updatedTzId, tx.updatedTz)} ·
                        </span>
                        <UserAvatarChip
                          uid={tx.updatedBy || tx.createdBy}
                          name={tx.updatedByName || tx.createdByName}
                          size="xs"
                          className="min-w-0"
                          nameClassName="text-slate-500 font-medium"
                        />
                      </div>
                      {(() => {
                        const restoredLabel = formatRestoredBadgeID(tx);
                        return restoredLabel ? (
                          <div className="px-2 pt-0.5 text-[9.5px] font-medium text-emerald-700 leading-tight" title={restoredLabel}>
                            <MarqueeText>{restoredLabel}</MarqueeText>
                          </div>
                        ) : null;
                      })()}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-100">
                      {addingCatFor === tx.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            autoFocus
                            value={customCatDraft}
                            onChange={(e) => setCustomCatDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleConfirmCustomCategory(tx);
                              } else if (e.key === 'Escape') {
                                setAddingCatFor(null);
                                setCustomCatDraft('');
                              }
                            }}
                            placeholder="Kategori baru..."
                            className="w-full min-w-[90px] px-1.5 py-1 text-[11px] rounded border border-[#0040C0] bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleConfirmCustomCategory(tx)}
                            className="p-1 rounded bg-[#0040C0] text-white hover:bg-[#002B7F] cursor-pointer shrink-0"
                            title="Simpan kategori"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingCatFor(null);
                              setCustomCatDraft('');
                            }}
                            className="p-1 rounded text-slate-400 hover:bg-slate-200 cursor-pointer shrink-0"
                            title="Batal"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <select
                          value={tx.category}
                          disabled={!canManage || busy}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_CAT_SENTINEL) {
                              setAddingCatFor(tx.id);
                              setCustomCatDraft('');
                              setRowError(null);
                            } else if (e.target.value === MANAGE_CAT_SENTINEL) {
                              setShowManageCats(true);
                            } else {
                              void handleSaveRow(tx, { category: e.target.value });
                            }
                          }}
                          className="w-full px-1.5 py-1 text-[11px] rounded border border-transparent hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none bg-transparent text-slate-700 cursor-pointer"
                        >
                          {Array.from(new Set([...categoryOptions, tx.category])).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value={CUSTOM_CAT_SENTINEL}>+ Tambah Kategori Baru...</option>
                          {onDeleteCustomCategory && customCategories.length > 0 && (
                            <option value={MANAGE_CAT_SENTINEL}>Hapus Kategori Tambahan...</option>
                          )}
                        </select>
                      )}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-100">
                      <select
                        value={tx.paymentMethod}
                        disabled={!canManage || busy}
                        onChange={(e) =>
                          void handleSaveRow(tx, {
                            paymentMethod: e.target.value as PaymentMethod,
                          })
                        }
                        className="w-full px-1.5 py-1 text-[11px] rounded border border-transparent hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none bg-transparent text-slate-700 cursor-pointer"
                      >
                        {PAYMENT_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-white">
                      <div className="flex items-center px-2 bg-transparent focus-within:bg-blue-50/70 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#0040C0]">
                        {parseDigits(draft.pemasukan) > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#0040C0] shrink-0 select-none">
                            Rp
                          </span>
                        )}
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!canManage || busy || !draft.desc.trim() || !tx.category || !tx.paymentMethod}
                          value={parseDigits(draft.pemasukan) > 0 ? parseDigits(draft.pemasukan).toLocaleString('id-ID') : ''}
                          placeholder="—"
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^\d]/g, '');
                            patchDraft(tx, {
                              pemasukan: v,
                              pengeluaran: v ? '' : draft.pengeluaran,
                            });
                          }}
                          onBlur={() => void handleSaveRow(tx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#0040C0] placeholder:text-slate-300 focus:outline-none disabled:text-[#0040C0]/80 disabled:cursor-not-allowed"
                        />
                      </div>
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-white">
                      <div className="flex items-center px-2 bg-transparent focus-within:bg-red-50/50 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]">
                        {parseDigits(draft.pengeluaran) > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#DC2626] shrink-0 select-none">
                            Rp
                          </span>
                        )}
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!canManage || busy || !draft.desc.trim() || !tx.category || !tx.paymentMethod}
                          value={parseDigits(draft.pengeluaran) > 0 ? parseDigits(draft.pengeluaran).toLocaleString('id-ID') : ''}
                          placeholder="—"
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^\d]/g, '');
                            patchDraft(tx, {
                              pengeluaran: v,
                              pemasukan: v ? '' : draft.pemasukan,
                            });
                          }}
                          onBlur={() => void handleSaveRow(tx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#DC2626] placeholder:text-slate-300 focus:outline-none disabled:text-[#DC2626]/80 disabled:cursor-not-allowed"
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-100">
                      <input
                        type="text"
                        disabled={
                          !canManage ||
                          busy ||
                          !draft.desc.trim() ||
                          !tx.category ||
                          !tx.paymentMethod ||
                          (parseDigits(draft.pemasukan) <= 0 &&
                            parseDigits(draft.pengeluaran) <= 0)
                        }
                        value={draft.notes}
                        placeholder="Catatan"
                        onChange={(e) => patchDraft(tx, { notes: e.target.value })}
                        onBlur={() => void handleSaveRow(tx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="w-full px-2 py-1 text-slate-700 rounded border border-transparent hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none bg-transparent placeholder:text-slate-300 disabled:text-slate-400 disabled:cursor-not-allowed"
                      />
                    </td>
                    <td className="text-center px-2 py-1.5 no-print">
                      {isDebtTransaction(tx) ? (
                        <button
                          type="button"
                          onClick={() => {
                            const ref = (tx.referenceNo || '').trim();
                            const derivedDebtId = ref.startsWith('debt_')
                              ? ref
                              : tx.id.startsWith('khusus_debt_') && !tx.id.includes('_pay_')
                                ? `debt_${tx.id}`
                                : undefined;
                            onOpenUtang?.({ scope: 'khusus', debtId: derivedDebtId });
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                          title="Kelola di menu Utang"
                        >
                          Utang
                        </button>
                      ) : busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0040C0] inline" />
                      ) : saved ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 inline" />
                      ) : canManage ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteClick(tx)}
                          title="Hapus baris"
                          className="p-1 rounded text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {dateTxs.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    Belum ada input keuangan khusus pada tanggal {formatDateID(selectedDate)}. Tambahkan langsung pada baris di bawah ini.
                  </td>
                </tr>
              )}

              {/* Blank Inline Add Row */}
              {canManage && (
                <tr className="bg-slate-50/90 no-print">
                  <td className="text-center px-2 py-2 text-[#0040C0] border-r border-slate-100">
                    <Plus className="w-3.5 h-3.5 inline" />
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    <input
                      type="text"
                      value={newDesc}
                      onChange={(e) => {
                        const next = e.target.value;
                        setNewDesc(next);
                        if (!next.trim()) {
                          setNewCategory('');
                          setNewMethod('');
                          setNewPemasukan('');
                          setNewPengeluaran('');
                          setNewNotes('');
                          if (addingCatFor === 'new') {
                            setAddingCatFor(null);
                            setCustomCatDraft('');
                          }
                        }
                      }}
                      onKeyDown={handleNewKeyDown}
                      placeholder="Nama pemasukan / pengeluaran"
                      className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    {addingCatFor === 'new' ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          autoFocus
                          value={customCatDraft}
                          onChange={(e) => setCustomCatDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleConfirmCustomCategory();
                            } else if (e.key === 'Escape') {
                              setAddingCatFor(null);
                              setCustomCatDraft('');
                            }
                          }}
                          placeholder="Kategori baru"
                          className="w-full min-w-[90px] px-1.5 py-1.5 text-[11px] rounded border border-[#0040C0] bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleConfirmCustomCategory()}
                          className="p-1.5 rounded bg-[#0040C0] text-white hover:bg-[#002B7F] cursor-pointer shrink-0"
                          title="Tambah kategori"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingCatFor(null);
                            setCustomCatDraft('');
                          }}
                          className="p-1.5 rounded text-slate-400 hover:bg-slate-200 cursor-pointer shrink-0"
                          title="Batal"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <select
                        value={newCategory}
                        disabled={addingNew || !newDesc.trim()}
                        title={!newDesc.trim() ? 'Isi nama pemasukan / pengeluaran terlebih dahulu' : undefined}
                        onChange={(e) => {
                          if (e.target.value === CUSTOM_CAT_SENTINEL) {
                            setAddingCatFor('new');
                            setCustomCatDraft('');
                            setRowError(null);
                          } else if (e.target.value === MANAGE_CAT_SENTINEL) {
                            setShowManageCats(true);
                          } else {
                            const nextCat = e.target.value;
                            setNewCategory(nextCat);
                            if (!nextCat) {
                              setNewMethod('');
                              setNewPemasukan('');
                              setNewPengeluaran('');
                              setNewNotes('');
                            }
                          }
                        }}
                        className={`w-full px-1.5 py-1.5 text-[11px] rounded border border-slate-300 focus:border-[#0040C0] focus:outline-none ${
                          !newDesc.trim()
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : !newCategory
                              ? 'bg-white text-slate-400 cursor-pointer'
                              : 'bg-white text-slate-800 cursor-pointer'
                        }`}
                      >
                        <option value="">Pilih kategori</option>
                        {categoryOptions.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value={CUSTOM_CAT_SENTINEL}>+ Tambah Kategori Baru</option>
                        {onDeleteCustomCategory && customCategories.length > 0 && (
                          <option value={MANAGE_CAT_SENTINEL}>Hapus Kategori Tambahan</option>
                        )}
                      </select>
                    )}
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    <select
                      value={newMethod}
                      disabled={addingNew || !newDesc.trim() || !newCategory}
                      title={
                        !newDesc.trim()
                          ? 'Isi nama pemasukan / pengeluaran terlebih dahulu'
                          : !newCategory
                            ? 'Pilih kategori terlebih dahulu'
                            : undefined
                      }
                      onChange={(e) => {
                        const nextM = e.target.value;
                        setNewMethod(nextM);
                        if (!nextM) {
                          setNewPemasukan('');
                          setNewPengeluaran('');
                          setNewNotes('');
                        }
                      }}
                      className={`w-full px-1.5 py-1.5 text-[11px] rounded border border-slate-300 focus:border-[#0040C0] focus:outline-none ${
                        !newDesc.trim() || !newCategory
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : !newMethod
                            ? 'bg-white text-slate-400 cursor-pointer'
                            : 'bg-white text-slate-800 cursor-pointer'
                      }`}
                    >
                      <option value="">Pilih metode</option>
                      {PAYMENT_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    <div
                      className={`flex items-center px-2 py-1.5 rounded border border-slate-300 ${
                        !newDesc.trim() || !newCategory || !newMethod
                          ? 'bg-slate-100'
                          : 'bg-white focus-within:border-[#0040C0]'
                      }`}
                    >
                      {parseDigits(newPemasukan) > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-[#0040C0] shrink-0 select-none">
                          Rp
                        </span>
                      )}
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={addingNew || !newDesc.trim() || !newCategory || !newMethod}
                        title={
                          !newDesc.trim()
                            ? 'Isi nama pemasukan / pengeluaran terlebih dahulu'
                            : !newCategory
                              ? 'Pilih kategori terlebih dahulu'
                              : !newMethod
                                ? 'Pilih metode pembayaran terlebih dahulu'
                                : undefined
                        }
                        value={parseDigits(newPemasukan) > 0 ? parseDigits(newPemasukan).toLocaleString('id-ID') : ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d]/g, '');
                          setNewPemasukan(val);
                          if (val) setNewPengeluaran('');
                          else if (parseDigits(newPengeluaran) <= 0) setNewNotes('');
                        }}
                        onKeyDown={handleNewKeyDown}
                        placeholder="0"
                        className="w-full min-w-0 pl-1 text-right font-mono tabular-nums font-semibold text-[#0040C0] text-[11px] bg-transparent focus:outline-none placeholder:text-slate-300 disabled:text-slate-400 disabled:cursor-not-allowed"
                      />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    <div
                      className={`flex items-center px-2 py-1.5 rounded border border-slate-300 ${
                        !newDesc.trim() || !newCategory || !newMethod
                          ? 'bg-slate-100'
                          : 'bg-white focus-within:border-[#DC2626]'
                      }`}
                    >
                      {parseDigits(newPengeluaran) > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-[#DC2626] shrink-0 select-none">
                          Rp
                        </span>
                      )}
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={addingNew || !newDesc.trim() || !newCategory || !newMethod}
                        title={
                          !newDesc.trim()
                            ? 'Isi nama pemasukan / pengeluaran terlebih dahulu'
                            : !newCategory
                              ? 'Pilih kategori terlebih dahulu'
                              : !newMethod
                                ? 'Pilih metode pembayaran terlebih dahulu'
                                : undefined
                        }
                        value={parseDigits(newPengeluaran) > 0 ? parseDigits(newPengeluaran).toLocaleString('id-ID') : ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d]/g, '');
                          setNewPengeluaran(val);
                          if (val) setNewPemasukan('');
                          else if (parseDigits(newPemasukan) <= 0) setNewNotes('');
                        }}
                        onKeyDown={handleNewKeyDown}
                        placeholder="0"
                        className="w-full min-w-0 pl-1 text-right font-mono tabular-nums font-semibold text-[#DC2626] text-[11px] bg-transparent focus:outline-none placeholder:text-slate-300 disabled:text-slate-400 disabled:cursor-not-allowed"
                      />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-100">
                    <input
                      type="text"
                      disabled={
                        addingNew ||
                        !newDesc.trim() ||
                        !newCategory ||
                        !newMethod ||
                        (parseDigits(newPemasukan) <= 0 && parseDigits(newPengeluaran) <= 0)
                      }
                      title={
                        !newDesc.trim() || !newCategory || !newMethod
                          ? 'Lengkapi uraian, kategori, dan metode pembayaran terlebih dahulu'
                          : parseDigits(newPemasukan) <= 0 && parseDigits(newPengeluaran) <= 0
                            ? 'Isi nominal Pemasukan atau Pengeluaran terlebih dahulu'
                            : undefined
                      }
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      onKeyDown={handleNewKeyDown}
                      placeholder="Catatan tambahan"
                      className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="text-center px-2 py-1.5">
                    <button
                      type="button"
                      disabled={addingNew}
                      onClick={() => void handleAddRow()}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {addingNew ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        'Simpan'
                      )}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 text-[11px]">
                <td colSpan={4} className="px-3 py-2.5 uppercase tracking-wide text-slate-700 border-r border-slate-200">
                  Total Tanggal {formatDateID(selectedDate)}
                </td>
                <td className="px-2.5 py-2.5 border-r border-slate-200 text-[#0040C0] align-middle">
                  <RupiahCell value={dayTotals.pemasukan} showZeroDash />
                  {dayTotals.pinjamanMasuk > 0 && (
                    <div className="mt-1 pt-1 border-t border-slate-200/90 text-[10px] font-sans text-[#BE123C] font-semibold text-right tabular-nums whitespace-nowrap">
                      Pinjaman {formatRupiah(dayTotals.pinjamanMasuk)}
                    </div>
                  )}
                </td>
                <td className="px-2.5 py-2.5 border-r border-slate-200 text-[#DC2626] align-middle">
                  <RupiahCell value={dayTotals.pengeluaran} showZeroDash />
                  {dayTotals.pembayaranUtang > 0 && (
                    <div className="mt-1 pt-1 border-t border-slate-200/90 text-[10px] font-sans text-emerald-700 font-semibold text-right tabular-nums whitespace-nowrap">
                      Utang {formatRupiah(dayTotals.pembayaranUtang)}
                    </div>
                  )}
                </td>
                <td colSpan={2} className="px-2.5 py-2.5 text-[11px] align-middle">
                  <div className="space-y-1">
                    <div>
                      <span className="text-slate-500 font-medium">Selisih: </span>
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          dayTotals.saldo >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
                        }`}
                      >
                        {formatRupiah(dayTotals.saldo)}
                      </span>
                    </div>
                    {dayTotals.pinjamanMasuk > 0 && (
                      <div className="text-[10px] font-semibold text-[#BE123C] whitespace-nowrap">
                        Pinjaman: {formatRupiah(dayTotals.pinjamanMasuk)}
                      </div>
                    )}
                    {dayTotals.pembayaranUtang > 0 && (
                      <div className="text-[10px] font-semibold text-emerald-700 whitespace-nowrap">
                        Bayar Utang: {formatRupiah(dayTotals.pembayaranUtang)}
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Daily Recap Table for Keuangan Khusus */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Rekap per Hari Keuangan Khusus ({periodLabel})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Klik tanggal untuk membuka atau mengedit rincian transaksi khusus tanggal tersebut
            </p>
          </div>
          <select
            value={recapMonthFilter}
            onChange={(e) => setRecapMonthFilter(Number(e.target.value))}
            aria-label="Filter bulan rekap keuangan khusus"
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:border-[#0040C0] focus:outline-none cursor-pointer"
          >
            <option value={0}>Semua Bulan ({selectedYear})</option>
            {MONTH_NAMES_ID.map((m, i) => (
              <option key={m} value={i + 1}>
                {m} {selectedYear}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs border-collapse">
            <thead>
              <tr className="bg-[#002B7F] text-white font-semibold">
                <th className="text-left px-3 py-2.5 w-[22%] border-r border-white/15">Tanggal</th>
                <th className="text-right px-2.5 py-2.5 w-[18%] border-r border-white/15">
                  Pemasukan
                </th>
                <th className="text-right px-2.5 py-2.5 w-[18%] border-r border-white/15">
                  Pengeluaran
                </th>
                <th className="text-right px-2.5 py-2.5 w-[18%] border-r border-white/15">
                  Selisih
                </th>
                <th className="text-left px-2.5 py-2.5 w-[19%] border-r border-white/15">
                  Update Terakhir
                </th>
                <th className="text-center px-1 py-2.5 w-[5%]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dailyRecapRows.map((row) => {
                const net = row.pemasukan + row.pinjamanMasuk - row.pengeluaran;
                const active = row.date === selectedDate;
                return (
                  <tr
                    key={row.date}
                    onClick={() => onChangeDate(row.date)}
                    className={`cursor-pointer transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-blue-50/40'
                    }`}
                  >
                    <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-100">
                      <MarqueeText>{formatDateID(row.date)}</MarqueeText>
                    </td>
                    <td className="px-2.5 py-2 border-r border-slate-100 text-[11px] font-semibold text-[#0040C0]">
                      <RupiahCell value={row.pemasukan} showZeroDash />
                      {row.pinjamanMasuk > 0 && (
                        <div className="text-[10px] font-medium text-[#BE123C] text-right mt-0.5 tabular-nums">
                          Pinjaman {formatRupiahCompact(row.pinjamanMasuk)}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 border-r border-slate-100 text-[11px] font-semibold text-[#DC2626]">
                      <RupiahCell value={row.pengeluaran} showZeroDash />
                    </td>
                    <td
                      className={`px-2.5 py-2 border-r border-slate-100 text-[11px] font-semibold ${
                        net >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
                      }`}
                    >
                      <RupiahCell value={net} />
                    </td>
                    <td className="px-2.5 py-2 border-r border-slate-100 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0">
                          {formatDateTimeWithTzID(
                            row.latestTx.updatedAt || row.latestTx.createdAt,
                            row.latestTx.updatedTzId,
                            row.latestTx.updatedTz
                          )}{' '}
                          ·
                        </span>
                        <UserAvatarChip
                          uid={row.latestTx.updatedBy || row.latestTx.createdBy}
                          name={row.latestTx.updatedByName || row.latestTx.createdByName}
                          size="xs"
                          nameClassName="text-slate-600 font-medium"
                        />
                      </div>
                    </td>
                    <td className="px-1 py-2 text-center">
                      <ArrowRight className="w-3.5 h-3.5 text-[#0040C0] inline" />
                    </td>
                  </tr>
                );
              })}
              {dailyRecapRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Belum ada transaksi keuangan khusus tercatat pada {periodLabel}.
                  </td>
                </tr>
              )}
            </tbody>
            {dailyRecapRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 text-[11px]">
                  <td className="px-3 py-2.5 uppercase tracking-wide text-slate-700 border-r border-slate-200">
                    Total {periodLabel}
                  </td>
                  <td className="px-2.5 py-2.5 border-r border-slate-200 text-[#0040C0]">
                    <RupiahCell value={periodTotals.pemasukan} showZeroDash />
                    {periodTotals.pinjamanMasuk > 0 && (
                      <div className="text-[10px] font-medium text-[#BE123C] text-right mt-0.5 tabular-nums">
                        Pinjaman {formatRupiahCompact(periodTotals.pinjamanMasuk)}
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-2.5 border-r border-slate-200 text-[#DC2626]">
                    <RupiahCell value={periodTotals.pengeluaran} showZeroDash />
                  </td>
                  <td
                    className={`px-2.5 py-2.5 border-r border-slate-200 ${
                      periodTotals.saldo >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
                    }`}
                  >
                    <RupiahCell value={periodTotals.saldo} />
                  </td>
                  <td colSpan={2} className="px-2.5 py-2.5 text-[10px] text-slate-500 font-medium">
                    {dailyRecapRows.length} hari
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {showManageCats && onDeleteCustomCategory && (
        <ManageCategoriesModal
          title="Kelola Kategori Keuangan Khusus"
          customCategories={customCategories}
          usageCounts={categoryUsageCounts}
          onDeleteCategory={async (name) => {
            await onDeleteCustomCategory(name);
            if (newCategory.trim().toLowerCase() === name.trim().toLowerCase()) {
              setNewCategory('');
            }
          }}
          onClose={() => setShowManageCats(false)}
        />
      )}
    </div>
  );
}
