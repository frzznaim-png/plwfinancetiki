import React, { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Banknote,
  Check,
  ExternalLink,
  HeartHandshake,
  Landmark,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  FinancialTransaction,
  VaultBucket,
  VaultDirection,
  VaultEntry,
} from '../types/finance';
import {
  MONTH_NAMES_ID,
  VAULT_DEFAULT_LABELS,
  formatVaultSourceLabel,
} from '../types/finance';
import {
  formatDateID,
  formatDateTimeWithTzID,
  formatRupiah,
  getTodayISO,
} from '../lib/formatters';
import {
  computeVaultSummary,
  getYesterdayISO,
  isReservedVaultCategory,
  type DisplayVaultRow,
} from '../lib/vaultMetrics';
import { RupiahCell } from './RupiahCell';
import { UserAvatarChip } from './UserAvatarChip';

export interface VaultEntryInput {
  bucket: VaultBucket;
  category?: string;
  direction: VaultDirection;
  amount: number;
  date: string;
  description: string;
  notes?: string;
  source?: 'manual' | 'setoran_harian';
}

interface BrankasViewProps {
  entries: VaultEntry[];
  transactions: FinancialTransaction[];
  customVaultCategories: string[];
  selectedDate: string;
  selectedYear: number;
  fallbackActive?: boolean;
  onCreateEntry: (payload: VaultEntryInput) => Promise<void>;
  onUpdateEntry: (id: string, payload: Partial<VaultEntryInput>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
  onOpenDailyDate?: (dateIso: string) => void;
  onOpenUtang?: () => void;
}

type DirectionFilter = 'all' | VaultDirection;
type PeriodFilter = 'all' | 'year' | 'month';

const CUSTOM_CAT_SENTINEL = '__NEW_VAULT_CAT__';
const MANAGE_CAT_SENTINEL = '__MANAGE_VAULT_CATS__';

function parseDigits(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

function formatDigitsInput(raw: string): string {
  const num = parseDigits(raw);
  return num > 0 ? num.toLocaleString('id-ID') : '';
}

function formatShortDateID(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const shortMonth = (MONTH_NAMES_ID[m - 1] || '').slice(0, 3);
  return `${d} ${shortMonth} ${y}`;
}

function isPlaceholderOtherLabel(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return !lower || lower === 'uang lainnya' || lower === 'lainnya' || lower === 'lain-lain';
}

function resolveBucketFromCategoryValue(val: string): {
  bucket: VaultBucket;
  category: string;
} {
  const lower = val.trim().toLowerCase();
  if (
    val === '__bucket:tunai_penjualan' ||
    lower === 'tunai penjualan' ||
    lower === 'uang setoran' ||
    lower === 'setoran'
  ) {
    return { bucket: 'tunai_penjualan', category: 'Uang Setoran' };
  }
  if (
    val === '__bucket:sedekah' ||
    lower === 'sedekah' ||
    lower === 'uang sedekah'
  ) {
    return { bucket: 'sedekah', category: 'Uang Sedekah' };
  }
  const clean = val.trim();
  return { bucket: 'lainnya', category: clean };
}

function getCategorySelectValue(bucket: VaultBucket, category: string): string {
  if (bucket === 'tunai_penjualan') return '__bucket:tunai_penjualan';
  if (bucket === 'sedekah') return '__bucket:sedekah';
  const clean = category.trim();
  const lower = clean.toLowerCase();
  if (lower === 'tunai penjualan' || lower === 'uang setoran' || lower === 'setoran') {
    return '__bucket:tunai_penjualan';
  }
  if (lower === 'sedekah' || lower === 'uang sedekah') {
    return '__bucket:sedekah';
  }
  return clean;
}

function sourceBadgeMeta(source: DisplayVaultRow['source']): {
  label: string;
  className: string;
} | null {
  switch (source) {
    case 'auto_sedekah_harian':
      return {
        label: 'Dari Harian',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'setoran_harian':
      return {
        label: 'Setoran',
        className: 'bg-blue-50 text-[#0040C0] border-blue-200',
      };
    case 'pinjaman':
      return {
        label: 'Pinjaman Keluar',
        className: 'bg-red-50 text-[#DC2626] border-red-200',
      };
    case 'bayar_pinjaman':
      return {
        label: 'Bayar Pinjaman',
        className: 'bg-teal-50 text-teal-700 border-teal-200',
      };
    default:
      return null;
  }
}

interface InlineDraft {
  description: string;
  catValue: string;
  masuk: string;
  keluar: string;
  notes: string;
}

export const BrankasView: React.FC<BrankasViewProps> = ({
  entries,
  transactions,
  customVaultCategories,
  selectedDate,
  selectedYear,
  fallbackActive = false,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAddCategory,
  onDeleteCategory,
  onOpenDailyDate,
  onOpenUtang,
}) => {
  // Filter: 'all' | 'tunai_penjualan' | 'sedekah' | custom category name
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const m = Number((selectedDate || '').split('-')[1]);
    return m >= 1 && m <= 12 ? m : new Date().getMonth() + 1;
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Live current local date so Tunai Penjualan moves to Uang Setoran when the day rolls over
  const [todayIso, setTodayIso] = useState<string>(() => getTodayISO());

  // Inline drafts for existing editable rows
  const [drafts, setDrafts] = useState<Record<string, InlineDraft>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [savedRowId, setSavedRowId] = useState<string | null>(null);

  // Always-visible blank inline add row (identical workflow to Laporan Harian / Keuangan Khusus)
  const [newDesc, setNewDesc] = useState<string>('');
  const [newCatValue, setNewCatValue] = useState<string>('');
  const [newMasuk, setNewMasuk] = useState<string>('');
  const [newKeluar, setNewKeluar] = useState<string>('');
  const [newNotes, setNewNotes] = useState<string>('');
  const [addingNew, setAddingNew] = useState(false);

  // Inline add new category state ('new' or entry.id)
  const [addingCatFor, setAddingCatFor] = useState<string | null>(null);
  const [customCatDraft, setCustomCatDraft] = useState('');

  // Manage custom categories modal (opened via dropdown "Hapus Kategori Tambahan...")
  const [showCatModal, setShowCatModal] = useState(false);
  const [catBusy, setCatBusy] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<DisplayVaultRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = getTodayISO();
      setTodayIso((prev) => (prev === current ? prev : current));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setDrafts({});
  }, [entries]);

  const summary = useMemo(
    () => computeVaultSummary(entries, transactions, customVaultCategories, todayIso),
    [entries, transactions, customVaultCategories, todayIso]
  );

  // Only real user-created categories, strictly deduplicated case-insensitively
  const customCategoriesList = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customVaultCategories) {
      const clean = c.trim();
      if (!isReservedVaultCategory(clean) && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    for (const key of Object.keys(summary.lainnyaByCategory)) {
      const clean = key.trim();
      if (!isReservedVaultCategory(clean) && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [customVaultCategories, summary.lainnyaByCategory]);

  // Visible category filter chips: always show built-ins if non-zero or have entries or selected
  const hasSetoranRows = useMemo(
    () => summary.allRows.some((r) => r.bucket === 'tunai_penjualan'),
    [summary.allRows]
  );
  const hasSedekahRows = useMemo(
    () => summary.allRows.some((r) => r.bucket === 'sedekah'),
    [summary.allRows]
  );
  const nonZeroCustomCategories = useMemo(
    () =>
      customCategoriesList.filter((cat) => (summary.lainnyaByCategory[cat]?.balance || 0) !== 0),
    [customCategoriesList, summary.lainnyaByCategory]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.allRows.filter((row) => {
      if (activeFilter === 'tunai_penjualan' && row.bucket !== 'tunai_penjualan') return false;
      if (activeFilter === 'sedekah' && row.bucket !== 'sedekah') return false;
      if (
        activeFilter !== 'all' &&
        activeFilter !== 'tunai_penjualan' &&
        activeFilter !== 'sedekah' &&
        (row.bucket !== 'lainnya' ||
          row.category.trim().toLowerCase() !== activeFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (directionFilter !== 'all' && row.direction !== directionFilter) return false;
      if (periodFilter === 'year' && row.year !== selectedYear) return false;
      if (periodFilter === 'month' && (row.year !== selectedYear || row.month !== selectedMonth)) {
        return false;
      }
      if (q) {
        const hay = `${row.description} ${row.notes} ${row.category} ${row.updatedByName} ${row.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    summary.allRows,
    activeFilter,
    directionFilter,
    periodFilter,
    selectedYear,
    selectedMonth,
    searchQuery,
  ]);

  const filteredTotals = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const r of filteredRows) {
      if (r.direction === 'masuk') masuk += r.amount;
      else keluar += r.amount;
    }
    return { masuk, keluar, bersih: masuk - keluar };
  }, [filteredRows]);

  const isFiltered =
    activeFilter !== 'all' ||
    directionFilter !== 'all' ||
    periodFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const showToast = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const getDraft = (entry: VaultEntry): InlineDraft => {
    const existing = drafts[entry.id];
    if (existing) return existing;
    return {
      description: entry.description,
      catValue: getCategorySelectValue(entry.bucket, entry.category),
      masuk: entry.direction === 'masuk' ? String(entry.amount) : '',
      keluar: entry.direction === 'keluar' ? String(entry.amount) : '',
      notes: entry.notes || '',
    };
  };

  const patchDraft = (entry: VaultEntry, patch: Partial<InlineDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [entry.id]: { ...getDraft(entry), ...patch },
    }));
  };

  const handleSaveInlineRow = async (
    entry: VaultEntry,
    override?: { bucket?: VaultBucket; category?: string }
  ) => {
    const draft = getDraft(entry);
    const resolved = override?.bucket
      ? {
          bucket: override.bucket,
          category: override.category || VAULT_DEFAULT_LABELS[override.bucket],
        }
      : resolveBucketFromCategoryValue(draft.catValue);
    const masukAmt = parseDigits(draft.masuk);
    const keluarAmt = parseDigits(draft.keluar);
    const direction: VaultDirection =
      keluarAmt > 0 && masukAmt === 0 ? 'keluar' : masukAmt > 0 ? 'masuk' : entry.direction;
    const amount = direction === 'masuk' ? masukAmt : keluarAmt;
    const cleanDesc = draft.description.trim() || resolved.category;
    const cleanNotes = draft.notes.trim();

    if (amount <= 0) {
      showToast('error', 'Nominal masuk atau keluar harus lebih dari Rp 0.');
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[entry.id];
        return next;
      });
      return;
    }

    const unchanged =
      cleanDesc === entry.description &&
      resolved.bucket === entry.bucket &&
      resolved.category === entry.category &&
      direction === entry.direction &&
      amount === entry.amount &&
      cleanNotes === (entry.notes || '');
    if (unchanged) return;

    setBusyRowId(entry.id);
    try {
      await onUpdateEntry(entry.id, {
        bucket: resolved.bucket,
        category: resolved.category,
        direction,
        amount,
        description: cleanDesc,
        notes: cleanNotes,
      });
      setSavedRowId(entry.id);
      window.setTimeout(() => {
        setSavedRowId((prev) => (prev === entry.id ? null : prev));
      }, 1500);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui catatan brankas.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmInlineCategory = async (targetEntry?: VaultEntry) => {
    const cleaned = customCatDraft.trim().slice(0, 60);
    if (cleaned.length < 2) {
      showToast('error', 'Nama kategori baru minimal 2 karakter.');
      return;
    }
    if (isPlaceholderOtherLabel(cleaned)) {
      showToast('error', 'Tulis nama kategori spesifik, bukan "Uang Lainnya".');
      return;
    }
    const lower = cleaned.toLowerCase();
    // Cocokkan kategori bawaan tanpa membedakan huruf besar/kecil
    if (lower === 'tunai penjualan' || lower === 'uang setoran' || lower === 'setoran') {
      setAddingCatFor(null);
      setCustomCatDraft('');
      if (targetEntry) {
        patchDraft(targetEntry, { catValue: '__bucket:tunai_penjualan' });
        await handleSaveInlineRow(targetEntry, {
          bucket: 'tunai_penjualan',
          category: 'Uang Setoran',
        });
      } else {
        setNewCatValue('__bucket:tunai_penjualan');
      }
      showToast('success', 'Kategori "Uang Setoran" sudah tersedia dan langsung dipilih.');
      return;
    }
    if (lower === 'sedekah' || lower === 'uang sedekah') {
      setAddingCatFor(null);
      setCustomCatDraft('');
      if (targetEntry) {
        patchDraft(targetEntry, { catValue: '__bucket:sedekah' });
        await handleSaveInlineRow(targetEntry, {
          bucket: 'sedekah',
          category: 'Uang Sedekah',
        });
      } else {
        setNewCatValue('__bucket:sedekah');
      }
      showToast('success', 'Kategori "Uang Sedekah" sudah tersedia dan langsung dipilih.');
      return;
    }
    try {
      const exists = customCategoriesList.find((c) => c.toLowerCase() === lower);
      const finalCat = exists || cleaned;
      if (!exists) {
        await onAddCategory(cleaned);
      }
      setAddingCatFor(null);
      setCustomCatDraft('');
      if (targetEntry) {
        patchDraft(targetEntry, { catValue: finalCat });
        await handleSaveInlineRow(targetEntry, { bucket: 'lainnya', category: finalCat });
      } else {
        setNewCatValue(finalCat);
      }
      showToast(
        'success',
        exists
          ? `Kategori "${finalCat}" sudah ada dan langsung dipilih.`
          : `Kategori "${finalCat}" ditambahkan.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan kategori baru.');
    }
  };

  const handleAddInlineRow = async () => {
    const cleanDescInput = newDesc.trim();
    if (!cleanDescInput) {
      showToast('error', 'Isi nama uang / uraian terlebih dahulu.');
      return;
    }
    if (!newCatValue || newCatValue === CUSTOM_CAT_SENTINEL || newCatValue === MANAGE_CAT_SENTINEL) {
      showToast('error', 'Pilih atau buat kategori terlebih dahulu.');
      return;
    }
    const masukAmt = parseDigits(newMasuk);
    const keluarAmt = parseDigits(newKeluar);
    const hasMasuk = masukAmt > 0;
    const hasKeluar = keluarAmt > 0;
    if (!hasMasuk && !hasKeluar) {
      showToast('error', 'Isi nominal pada kolom Masuk atau Keluar terlebih dahulu.');
      return;
    }
    const resolved = resolveBucketFromCategoryValue(newCatValue);
    if (resolved.bucket === 'lainnya' && isPlaceholderOtherLabel(resolved.category)) {
      showToast('error', 'Pilih "+ Tambah Kategori Baru..." untuk menentukan kategori uang ini.');
      return;
    }
    const cleanDesc = cleanDescInput;
    const direction: VaultDirection = hasMasuk ? 'masuk' : 'keluar';
    const amount = hasMasuk ? masukAmt : keluarAmt;

    setAddingNew(true);
    try {
      await onCreateEntry({
        bucket: resolved.bucket,
        category: resolved.category,
        direction,
        amount,
        date: selectedDate,
        description: cleanDesc,
        notes: newNotes.trim(),
        source: 'manual',
      });
      setNewDesc('');
      setNewCatValue('');
      setNewMasuk('');
      setNewKeluar('');
      setNewNotes('');
      showToast(
        'success',
        direction === 'masuk'
          ? `${cleanDesc} (${formatRupiah(amount)}) masuk ke Brankas.`
          : `${cleanDesc} (${formatRupiah(amount)}) keluar dari Brankas.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mencatat mutasi brankas.');
    } finally {
      setAddingNew(false);
    }
  };

  const handleInlineNewKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleAddInlineRow();
    }
  };

  const handleQuickOutFromRow = async (entry: VaultEntry) => {
    setBusyRowId(entry.id);
    try {
      await onCreateEntry({
        bucket: entry.bucket,
        category: entry.category,
        direction: 'keluar',
        amount: entry.amount,
        date: selectedDate,
        description: `Keluar: ${entry.description}`,
        notes: `Dikeluarkan dari catatan ${formatDateID(entry.date)}`,
        source: 'manual',
      });
      showToast(
        'success',
        `${entry.description} (${formatRupiah(entry.amount)}) berhasil dikeluarkan dari Brankas.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengeluarkan uang dari brankas.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleDeleteCategoryClick = async (name: string) => {
    setCatBusy(true);
    setCatError(null);
    try {
      await onDeleteCategory(name);
      if (activeFilter.toLowerCase() === name.toLowerCase()) {
        setActiveFilter('all');
      }
      if (newCatValue.toLowerCase() === name.toLowerCase()) {
        setNewCatValue('');
      }
      showToast('success', `Kategori "${name}" dihapus.`);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setCatBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteTarget.isVirtual) return;
    setDeleting(true);
    try {
      await onDeleteEntry(deleteTarget.id);
      setDeleteTarget(null);
      showToast('success', 'Catatan brankas berhasil dihapus.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal menghapus catatan brankas.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderCategoryOptions = (includeFallback?: string, includeEmpty = false) => {
    const seen = new Set<string>([
      'uang setoran',
      'tunai penjualan',
      'setoran',
      'uang sedekah',
      'sedekah',
      'uang lainnya',
      'lainnya',
      'lain-lain',
    ]);
    const uniqueCustom: string[] = [];
    for (const cat of customCategoriesList) {
      const clean = cat.trim();
      const lower = clean.toLowerCase();
      if (!clean || seen.has(lower)) continue;
      seen.add(lower);
      uniqueCustom.push(clean);
    }
    const cleanFallback = (includeFallback || '').trim();
    const fallbackLower = cleanFallback.toLowerCase();
    const shouldIncludeFallback =
      cleanFallback.length > 0 &&
      cleanFallback !== '__bucket:tunai_penjualan' &&
      cleanFallback !== '__bucket:sedekah' &&
      !seen.has(fallbackLower);

    return (
      <>
        {includeEmpty && <option value="">Pilih kategori...</option>}
        <option value="__bucket:tunai_penjualan">Uang Setoran</option>
        <option value="__bucket:sedekah">Uang Sedekah</option>
        {uniqueCustom.map((cat) => (
          <option key={cat.toLowerCase()} value={cat}>
            {cat}
          </option>
        ))}
        {shouldIncludeFallback && <option value={cleanFallback}>{cleanFallback}</option>}
        <option value={CUSTOM_CAT_SENTINEL}>+ Tambah Kategori Baru...</option>
        {customVaultCategories.length > 0 && (
          <option value={MANAGE_CAT_SENTINEL}>Hapus Kategori Tambahan...</option>
        )}
      </>
    );
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-[#DC2626]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {fallbackActive && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900">
          Data Brankas aktif dan tersimpan di server aplikasi. Untuk sinkronisasi langsung ke cloud
          Firestore, pemilik proyek Firebase (<strong>frzznaim@gmail.com</strong>) perlu mempublikasikan
          pembaruan <code>firestore.rules</code>.
        </div>
      )}

      {/* KPI Summary Cards — only show cards that actually have money (non-zero) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className="rounded-2xl border border-[#002B7F]/15 bg-[#002B7F] p-4 text-left text-white shadow-sm transition hover:bg-[#002366] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-blue-100">
              TOTAL UANG DI BRANKAS
            </span>
            <Landmark className="h-4 w-4 shrink-0 text-blue-200" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums sm:text-2xl">
            {formatRupiah(summary.totalBalance)}
          </p>
          <p className="mt-1 text-[11px] text-blue-200/90">
            {summary.todayTunaiPenjualan !== 0
              ? 'Termasuk tunai penjualan hari ini'
              : 'Seluruh isi brankas saat ini'}
          </p>
        </button>

        {summary.todayTunaiPenjualan !== 0 && (
          <button
            type="button"
            onClick={() => {
              if (onOpenDailyDate) onOpenDailyDate(todayIso);
            }}
            className="rounded-2xl border border-sky-200/80 bg-white p-4 text-left shadow-sm transition hover:border-sky-300 cursor-pointer"
            title={`Uang tunai Laporan Harian tanggal ${formatDateID(todayIso)} — belum menjadi Uang Setoran`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                Tunai Penjualan
              </span>
              <Banknote className="h-4 w-4 shrink-0 text-sky-600" />
            </div>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
              {formatRupiah(summary.todayTunaiPenjualan)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Hari ini · {formatShortDateID(todayIso)} (belum setoran)
            </p>
          </button>
        )}

        {summary.uangSetoran !== 0 && (
          <button
            type="button"
            onClick={() => setActiveFilter('tunai_penjualan')}
            className={`rounded-2xl border p-4 text-left shadow-sm transition cursor-pointer ${
              activeFilter === 'tunai_penjualan'
                ? 'border-[#0040C0] bg-blue-50/70 ring-1 ring-[#0040C0]'
                : 'border-slate-200/80 bg-white hover:border-blue-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0040C0]">
                Uang Setoran
              </span>
              <Wallet className="h-4 w-4 shrink-0 text-[#0040C0]" />
            </div>
            <p
              className={`mt-2 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
                summary.uangSetoran < 0 ? 'text-[#DC2626]' : 'text-slate-900'
              }`}
            >
              {formatRupiah(summary.uangSetoran)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {summary.setoranOnlyFromYesterday
                ? `Penjualan kemarin · ${formatShortDateID(getYesterdayISO(todayIso))}`
                : summary.latestSetoranDate
                  ? `Penjualan s.d. ${formatShortDateID(summary.latestSetoranDate)}`
                  : `Penjualan s.d. kemarin`}
            </p>
          </button>
        )}

        {summary.sedekah !== 0 && (
          <button
            type="button"
            onClick={() => setActiveFilter('sedekah')}
            className={`rounded-2xl border p-4 text-left shadow-sm transition cursor-pointer ${
              activeFilter === 'sedekah'
                ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                : 'border-slate-200/80 bg-white hover:border-emerald-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Uang Sedekah
              </span>
              <HeartHandshake className="h-4 w-4 shrink-0 text-emerald-600" />
            </div>
            <p
              className={`mt-2 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
                summary.sedekah < 0 ? 'text-[#DC2626]' : 'text-emerald-800'
              }`}
            >
              {formatRupiah(summary.sedekah)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Sedekah tunai terkumpul
            </p>
          </button>
        )}
      </div>

      {/* Show custom category balance cards ONLY when their balance is non-zero */}
      {nonZeroCustomCategories.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {nonZeroCustomCategories.map((cat) => {
            const info = summary.lainnyaByCategory[cat];
            const active = activeFilter.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveFilter(active ? 'all' : cat)}
                className={`rounded-xl border px-3.5 py-2.5 text-left shadow-xs transition cursor-pointer ${
                  active
                    ? 'border-[#0040C0] bg-blue-50/70 ring-1 ring-[#0040C0]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p className="text-xs font-semibold text-slate-600 leading-snug break-words">{cat}</p>
                <p
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    info.balance < 0 ? 'text-[#DC2626]' : 'text-slate-900'
                  }`}
                >
                  {formatRupiah(info.balance)}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Spreadsheet Table — Matches Laporan Harian layout, fits viewport without horizontal scroll */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2.5 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-tight">
                Daftar Uang di Brankas
              </h3>
              <p className="text-[11px] font-semibold text-[#0040C0]">
                Tanggal input baru: {formatDateID(selectedDate)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative w-48 sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama / keterangan..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-[11px] text-slate-800 outline-none focus:border-[#0040C0] focus:bg-white"
                />
              </div>
              <select
                value={directionFilter}
                onChange={(e) => setDirectionFilter(e.target.value as DirectionFilter)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0040C0] cursor-pointer"
              >
                <option value="all">Masuk &amp; Keluar</option>
                <option value="masuk">Hanya Masuk</option>
                <option value="keluar">Hanya Keluar</option>
              </select>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0040C0] cursor-pointer"
              >
                <option value="all">Semua Waktu</option>
                <option value="year">Tahun {selectedYear}</option>
                <option value="month">Per Bulan</option>
              </select>
              {periodFilter === 'month' && (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0040C0] cursor-pointer"
                >
                  {MONTH_NAMES_ID.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-[#002B7F] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Semua
            </button>
            {(hasSetoranRows || summary.uangSetoran !== 0 || activeFilter === 'tunai_penjualan') && (
              <button
                type="button"
                onClick={() => setActiveFilter('tunai_penjualan')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  activeFilter === 'tunai_penjualan'
                    ? 'bg-[#0040C0] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Uang Setoran
              </button>
            )}
            {(hasSedekahRows || summary.sedekah !== 0 || activeFilter === 'sedekah') && (
              <button
                type="button"
                onClick={() => setActiveFilter('sedekah')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  activeFilter === 'sedekah'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Uang Sedekah
              </button>
            )}
            {customCategoriesList.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  activeFilter.toLowerCase() === cat.toLowerCase()
                    ? 'bg-[#002B7F] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full table-fixed min-w-[780px] lg:min-w-0 border-collapse text-xs">
            <thead>
              <tr className="bg-[#002B7F] text-white font-semibold">
                <th className="w-[42px] border-r border-white/15 px-1.5 py-2.5 text-center">No</th>
                <th className="w-[24%] border-r border-white/15 px-2.5 py-2.5 text-left">
                  Nama Uang / Uraian
                </th>
                <th className="w-[17%] border-r border-white/15 px-2 py-2.5 text-left">
                  Kategori
                </th>
                <th className="w-[15%] border-r border-white/15 px-2 py-2.5 text-right">
                  Masuk
                </th>
                <th className="w-[15%] border-r border-white/15 px-2 py-2.5 text-right">
                  Keluar
                </th>
                <th className="w-[18%] border-r border-white/15 px-2.5 py-2.5 text-left">
                  Keterangan
                </th>
                <th className="w-[76px] px-1.5 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredRows.map((row, index) => {
                const badge = sourceBadgeMeta(row.source);
                const editableEntry =
                  !row.isVirtual &&
                  row.source !== 'pinjaman' &&
                  row.source !== 'bayar_pinjaman'
                    ? row.rawEntry || null
                    : null;

                if (editableEntry) {
                  const draft = getDraft(editableEntry);
                  const busy = busyRowId === editableEntry.id;
                  const saved = savedRowId === editableEntry.id;
                  const masukNum = parseDigits(draft.masuk);
                  const keluarNum = parseDigits(draft.keluar);

                  return (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="border-r border-slate-100 px-1.5 py-2 text-center font-medium text-slate-500 tabular-nums align-top">
                        {index + 1}
                      </td>
                      <td className="border-r border-slate-100 px-1.5 py-1.5 align-top">
                        <input
                          type="text"
                          disabled={busy}
                          value={draft.description}
                          onChange={(e) =>
                            patchDraft(editableEntry, { description: e.target.value })
                          }
                          onBlur={() => void handleSaveInlineRow(editableEntry)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-semibold text-slate-900 hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none"
                        />
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-1.5 text-[10px] text-slate-400">
                          <span className="font-medium text-slate-500">
                            {formatDateID(row.date)}
                          </span>
                          {badge && (
                            <span
                              className={`rounded border px-1 py-0 text-[9.5px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          )}
                          {row.updatedAtMs > 0 && (
                            <span className="whitespace-nowrap">
                              · {formatDateTimeWithTzID(row.updatedAtMs, row.updatedTzId, row.updatedTz)}
                            </span>
                          )}
                          <UserAvatarChip
                            uid={editableEntry.updatedBy || editableEntry.createdBy}
                            name={row.updatedByName}
                            size="xs"
                            className="min-w-0"
                            nameClassName="text-slate-500 font-medium"
                          />
                        </div>
                      </td>
                      <td className="border-r border-slate-100 px-1.5 py-1.5 align-top">
                        {addingCatFor === editableEntry.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={customCatDraft}
                              onChange={(e) => setCustomCatDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleConfirmInlineCategory(editableEntry);
                                } else if (e.key === 'Escape') {
                                  setAddingCatFor(null);
                                  setCustomCatDraft('');
                                }
                              }}
                              placeholder="Kategori baru..."
                              className="w-full min-w-0 rounded border border-[#0040C0] bg-white px-1.5 py-1 text-[11px] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleConfirmInlineCategory(editableEntry)}
                              className="shrink-0 rounded bg-[#0040C0] p-1 text-white hover:bg-[#002B7F] cursor-pointer"
                              title="Simpan kategori"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingCatFor(null);
                                setCustomCatDraft('');
                              }}
                              className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                              title="Batal"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <select
                            disabled={busy}
                            value={draft.catValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === CUSTOM_CAT_SENTINEL) {
                                setAddingCatFor(editableEntry.id);
                                setCustomCatDraft('');
                              } else if (val === MANAGE_CAT_SENTINEL) {
                                setCatError(null);
                                setShowCatModal(true);
                              } else {
                                patchDraft(editableEntry, { catValue: val });
                                const resolved = resolveBucketFromCategoryValue(val);
                                void handleSaveInlineRow(editableEntry, resolved);
                              }
                            }}
                            className="w-full rounded border border-transparent bg-transparent px-1 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none cursor-pointer"
                          >
                            {renderCategoryOptions(editableEntry.category)}
                          </select>
                        )}
                      </td>
                      <td className="border-r border-slate-100 bg-white p-0 align-top">
                        <div className="flex items-center px-1.5 focus-within:bg-blue-50/70 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#0040C0]">
                          {masukNum > 0 && (
                            <span className="select-none shrink-0 font-mono text-[11px] font-semibold text-[#0040C0]">
                              Rp
                            </span>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={busy || !draft.description.trim() || !draft.catValue}
                            value={masukNum > 0 ? masukNum.toLocaleString('id-ID') : ''}
                            placeholder="—"
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^\d]/g, '');
                              patchDraft(editableEntry, {
                                masuk: v,
                                keluar: v ? '' : draft.keluar,
                              });
                            }}
                            onBlur={() => void handleSaveInlineRow(editableEntry)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-full min-w-0 bg-transparent py-2 pl-1 text-right font-mono text-[11px] font-semibold tabular-nums text-[#0040C0] placeholder:text-slate-300 focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed"
                          />
                        </div>
                      </td>
                      <td className="border-r border-slate-100 bg-white p-0 align-top">
                        <div className="flex items-center px-1.5 focus-within:bg-red-50/50 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]">
                          {keluarNum > 0 && (
                            <span className="select-none shrink-0 font-mono text-[11px] font-semibold text-[#DC2626]">
                              Rp
                            </span>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={busy || !draft.description.trim() || !draft.catValue}
                            value={keluarNum > 0 ? keluarNum.toLocaleString('id-ID') : ''}
                            placeholder="—"
                            onChange={(e) => {
                              const v = e.target.value.replace(/[^\d]/g, '');
                              patchDraft(editableEntry, {
                                keluar: v,
                                masuk: v ? '' : draft.masuk,
                              });
                            }}
                            onBlur={() => void handleSaveInlineRow(editableEntry)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-full min-w-0 bg-transparent py-2 pl-1 text-right font-mono text-[11px] font-semibold tabular-nums text-[#DC2626] placeholder:text-slate-300 focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed"
                          />
                        </div>
                      </td>
                      <td className="border-r border-slate-100 px-1.5 py-1.5 align-top">
                        <input
                          type="text"
                          disabled={
                            busy ||
                            !draft.description.trim() ||
                            !draft.catValue ||
                            (masukNum <= 0 && keluarNum <= 0)
                          }
                          value={draft.notes}
                          placeholder="Keterangan"
                          onChange={(e) => patchDraft(editableEntry, { notes: e.target.value })}
                          onBlur={() => void handleSaveInlineRow(editableEntry)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[11px] text-slate-700 placeholder:text-slate-300 hover:border-slate-300 focus:border-[#0040C0] focus:bg-white focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-1 py-1.5 text-center align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-0.5">
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0040C0]" />
                          ) : saved ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : null}
                          {editableEntry.direction === 'masuk' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleQuickOutFromRow(editableEntry)}
                              className="rounded p-1 text-amber-700 hover:bg-amber-50 cursor-pointer"
                              title="Keluarkan uang ini dari brankas"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(row)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                // Read-only linked rows (Dari Laporan Harian / Pinjaman / Bayar Pinjaman)
                return (
                  <tr
                    key={row.id}
                    className={
                      row.isVirtual
                        ? 'bg-emerald-50/25 transition-colors hover:bg-emerald-50/50'
                        : 'bg-slate-50/40 transition-colors hover:bg-blue-50/30'
                    }
                  >
                    <td className="border-r border-slate-100 px-1.5 py-2 text-center font-medium text-slate-500 tabular-nums align-top">
                      {index + 1}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 align-top">
                      <p className="font-semibold text-slate-900 break-words">{row.description}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-400">
                        <span className="font-medium text-slate-500">
                          {formatDateID(row.date)}
                        </span>
                        {badge && (
                          <span
                            className={`rounded border px-1 py-0 text-[9.5px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        {row.updatedAtMs > 0 && (
                          <span className="whitespace-nowrap">
                            · {formatDateTimeWithTzID(row.updatedAtMs, row.updatedTzId, row.updatedTz)}
                          </span>
                        )}
                        <UserAvatarChip
                          name={row.updatedByName}
                          size="xs"
                          className="min-w-0"
                          nameClassName="text-slate-500 font-medium"
                        />
                      </div>
                    </td>
                    <td className="border-r border-slate-100 px-2 py-2 align-top">
                      <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {formatVaultSourceLabel(row.bucket, row.category)}
                      </span>
                    </td>
                    <td className="border-r border-slate-100 px-2 py-2 text-[11px] font-semibold text-[#0040C0] align-top">
                      <RupiahCell
                        value={row.direction === 'masuk' ? row.amount : 0}
                        showZeroDash
                      />
                    </td>
                    <td className="border-r border-slate-100 px-2 py-2 text-[11px] font-semibold text-[#DC2626] align-top">
                      <RupiahCell
                        value={row.direction === 'keluar' ? row.amount : 0}
                        showZeroDash
                      />
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-[11px] text-slate-600 break-words align-top">
                      {row.notes || '—'}
                    </td>
                    <td className="px-1 py-2 text-center align-top whitespace-nowrap">
                      {row.isVirtual && onOpenDailyDate ? (
                        <button
                          type="button"
                          onClick={() => onOpenDailyDate(row.date)}
                          className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          title="Buka di Laporan Harian"
                        >
                          <ExternalLink className="h-2.5 w-2.5" />
                          Harian
                        </button>
                      ) : (row.source === 'pinjaman' || row.source === 'bayar_pinjaman') &&
                        onOpenUtang ? (
                        <button
                          type="button"
                          onClick={onOpenUtang}
                          className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0040C0] hover:bg-blue-100 cursor-pointer"
                          title="Buka di menu Utang"
                        >
                          <ExternalLink className="h-2.5 w-2.5" />
                          Utang
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}

              {/* Inline Add Row (same spreadsheet input UX as Laporan Harian & Keuangan Khusus) */}
              <tr className="bg-blue-50/40">
                <td className="border-r border-slate-200/70 px-1.5 py-2 text-center font-bold text-[#0040C0]">
                  <Plus className="mx-auto h-3.5 w-3.5" />
                </td>
                <td className="border-r border-slate-200/70 px-1.5 py-1.5">
                  <input
                    type="text"
                    disabled={addingNew}
                    value={newDesc}
                    onChange={(e) => {
                      const next = e.target.value;
                      setNewDesc(next);
                      if (!next.trim()) {
                        setNewCatValue('');
                        setNewMasuk('');
                        setNewKeluar('');
                        setNewNotes('');
                        if (addingCatFor === 'new') {
                          setAddingCatFor(null);
                          setCustomCatDraft('');
                        }
                      }
                    }}
                    onKeyDown={handleInlineNewKeyDown}
                    placeholder="Nama uang (mis. Titipan Rp 2.000)"
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0040C0] focus:outline-none"
                  />
                </td>
                <td className="border-r border-slate-200/70 px-1.5 py-1.5">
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
                            void handleConfirmInlineCategory();
                          } else if (e.key === 'Escape') {
                            setAddingCatFor(null);
                            setCustomCatDraft('');
                          }
                        }}
                        placeholder="Kategori baru"
                        className="w-full min-w-0 rounded border border-[#0040C0] bg-white px-1.5 py-1 text-[11px] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleConfirmInlineCategory()}
                        className="shrink-0 rounded bg-[#0040C0] p-1 text-white hover:bg-[#002B7F] cursor-pointer"
                        title="Simpan kategori"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCatFor(null);
                          setCustomCatDraft('');
                        }}
                        className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 cursor-pointer"
                        title="Batal"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <select
                      disabled={addingNew || !newDesc.trim()}
                      value={newCatValue}
                      title={!newDesc.trim() ? 'Isi nama uang / uraian terlebih dahulu' : undefined}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === CUSTOM_CAT_SENTINEL) {
                          setAddingCatFor('new');
                          setCustomCatDraft('');
                        } else if (val === MANAGE_CAT_SENTINEL) {
                          setCatError(null);
                          setShowCatModal(true);
                        } else {
                          setNewCatValue(val);
                          if (!val) {
                            setNewMasuk('');
                            setNewKeluar('');
                            setNewNotes('');
                          }
                        }
                      }}
                      className={`w-full rounded border border-slate-300 px-1 py-1 text-[11px] font-medium focus:border-[#0040C0] focus:outline-none ${
                        !newDesc.trim()
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : !newCatValue
                            ? 'bg-white text-slate-400 cursor-pointer'
                            : 'bg-white text-slate-800 cursor-pointer'
                      }`}
                    >
                      {renderCategoryOptions(undefined, true)}
                    </select>
                  )}
                </td>
                <td className="border-r border-slate-200/70 bg-white p-0">
                  <div
                    className={`flex items-center px-1.5 ${
                      !newDesc.trim() || !newCatValue
                        ? 'bg-slate-100/90'
                        : 'focus-within:bg-blue-50/70 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#0040C0]'
                    }`}
                  >
                    <span className="select-none shrink-0 font-mono text-[11px] font-semibold text-[#0040C0]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={addingNew || !newDesc.trim() || !newCatValue}
                      title={
                        !newDesc.trim()
                          ? 'Isi nama uang / uraian terlebih dahulu'
                          : !newCatValue
                            ? 'Pilih kategori terlebih dahulu'
                            : undefined
                      }
                      value={newMasuk}
                      placeholder="0"
                      onChange={(e) => {
                        const formatted = formatDigitsInput(e.target.value);
                        setNewMasuk(formatted);
                        if (formatted) setNewKeluar('');
                        else if (parseDigits(newKeluar) <= 0) setNewNotes('');
                      }}
                      onKeyDown={handleInlineNewKeyDown}
                      className="w-full min-w-0 bg-transparent py-2 pl-1 text-right font-mono text-[11px] font-semibold tabular-nums text-[#0040C0] placeholder:text-slate-300 focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>
                </td>
                <td className="border-r border-slate-200/70 bg-white p-0">
                  <div
                    className={`flex items-center px-1.5 ${
                      !newDesc.trim() || !newCatValue
                        ? 'bg-slate-100/90'
                        : 'focus-within:bg-red-50/50 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]'
                    }`}
                  >
                    <span className="select-none shrink-0 font-mono text-[11px] font-semibold text-[#DC2626]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={addingNew || !newDesc.trim() || !newCatValue}
                      title={
                        !newDesc.trim()
                          ? 'Isi nama uang / uraian terlebih dahulu'
                          : !newCatValue
                            ? 'Pilih kategori terlebih dahulu'
                            : undefined
                      }
                      value={newKeluar}
                      placeholder="0"
                      onChange={(e) => {
                        const formatted = formatDigitsInput(e.target.value);
                        setNewKeluar(formatted);
                        if (formatted) setNewMasuk('');
                        else if (parseDigits(newMasuk) <= 0) setNewNotes('');
                      }}
                      onKeyDown={handleInlineNewKeyDown}
                      className="w-full min-w-0 bg-transparent py-2 pl-1 text-right font-mono text-[11px] font-semibold tabular-nums text-[#DC2626] placeholder:text-slate-300 focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed"
                    />
                  </div>
                </td>
                <td className="border-r border-slate-200/70 px-1.5 py-1.5">
                  <input
                    type="text"
                    disabled={
                      addingNew ||
                      !newDesc.trim() ||
                      !newCatValue ||
                      (parseDigits(newMasuk) <= 0 && parseDigits(newKeluar) <= 0)
                    }
                    title={
                      !newDesc.trim() || !newCatValue
                        ? 'Lengkapi nama uang dan kategori terlebih dahulu'
                        : parseDigits(newMasuk) <= 0 && parseDigits(newKeluar) <= 0
                          ? 'Isi nominal Masuk atau Keluar terlebih dahulu'
                          : undefined
                    }
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    onKeyDown={handleInlineNewKeyDown}
                    placeholder="Keterangan"
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-[#0040C0] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                  />
                </td>
                <td className="px-1 py-1.5 text-center whitespace-nowrap">
                  <button
                    type="button"
                    disabled={
                      addingNew || (parseDigits(newMasuk) <= 0 && parseDigits(newKeluar) <= 0)
                    }
                    onClick={() => void handleAddInlineRow()}
                    className="inline-flex items-center gap-0.5 rounded bg-[#0040C0] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#002B7F] disabled:cursor-not-allowed disabled:bg-slate-300 cursor-pointer"
                  >
                    {addingNew ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    Simpan
                  </button>
                </td>
              </tr>

              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-xs text-slate-500">
                    Belum ada catatan uang di brankas pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>

            <tfoot>
              <tr className="border-t-2 border-[#002B7F] bg-[#EEF3FB] font-bold text-slate-900">
                <td
                  colSpan={3}
                  className="border-r border-slate-200 px-3 py-2.5 text-right text-[11px] uppercase tracking-wide text-[#002B7F]"
                >
                  Total
                </td>
                <td className="border-r border-slate-200 px-2 py-2.5 text-[11px] text-[#0040C0]">
                  <RupiahCell value={filteredTotals.masuk} />
                </td>
                <td className="border-r border-slate-200 px-2 py-2.5 text-[11px] text-[#DC2626]">
                  <RupiahCell value={filteredTotals.keluar} />
                </td>
                <td colSpan={2} className="px-2.5 py-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600">
                      {isFiltered ? 'Sisa:' : 'Total Masuk - Keluar:'}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        filteredTotals.bersih < 0 ? 'text-[#DC2626]' : 'text-[#002B7F]'
                      }`}
                    >
                      {formatRupiah(filteredTotals.bersih)}
                    </span>
                  </div>
                </td>
              </tr>
              <tr className="border-t border-slate-200 bg-slate-50 text-[11px] font-semibold">
                <td colSpan={7} className="px-4 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                      {summary.todayTunaiPenjualan !== 0 && (
                        <span>
                          Tunai Penjualan (hari ini):{' '}
                          <strong className="font-mono text-sky-700">
                            {formatRupiah(summary.todayTunaiPenjualan)}
                          </strong>
                        </span>
                      )}
                      {summary.uangSetoran !== 0 && (
                        <span>
                          Uang Setoran (s.d. kemarin):{' '}
                          <strong className="font-mono text-slate-900">
                            {formatRupiah(summary.uangSetoran)}
                          </strong>
                        </span>
                      )}
                      {summary.sedekah !== 0 && (
                        <span>
                          Uang Sedekah:{' '}
                          <strong className="font-mono text-emerald-700">
                            {formatRupiah(summary.sedekah)}
                          </strong>
                        </span>
                      )}
                      {nonZeroCustomCategories.map((cat) => (
                        <span key={cat}>
                          {cat}:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatRupiah(summary.lainnyaByCategory[cat].balance)}
                          </strong>
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="uppercase tracking-wide text-slate-500">
                        TOTAL UANG DI BRANKAS:
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          summary.totalBalance < 0 ? 'text-[#DC2626]' : 'text-[#002B7F]'
                        }`}
                      >
                        {formatRupiah(summary.totalBalance)}
                      </span>
                    </div>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Manage Custom Categories Modal (only opened when picking "Hapus Kategori Tambahan..." from dropdown) */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Hapus Kategori Tambahan
              </h3>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {catError && (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
                {catError}
              </p>
            )}

            <div className="max-h-60 space-y-1.5 overflow-y-auto">
              {customVaultCategories.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                  Belum ada kategori tambahan.
                </p>
              ) : (
                customVaultCategories.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <span className="text-sm font-semibold text-slate-800">{cat}</span>
                    <button
                      type="button"
                      disabled={catBusy}
                      onClick={() => handleDeleteCategoryClick(cat)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                      title="Hapus kategori"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Entry Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus dari Brankas?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Catatan <strong>{deleteTarget.description}</strong> sebesar{' '}
              <strong>{formatRupiah(deleteTarget.amount)}</strong> akan dihapus dari brankas.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
