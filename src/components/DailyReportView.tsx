import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Plus,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Trash2,
  Clock,
  Lock,
  Check,
  Loader2,
  AlertCircle,
  Pin,
  RotateCcw,
  StickyNote,
  ArrowRight,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DAILY_EXTRA_CATEGORIES,
  DAILY_MENU_ID,
  DEFAULT_BRANCH,
  PINNED_CATEGORY_ALIASES,
  PINNED_DAILY_ITEMS,
  getCategorySortRank,
  type DailyNote,
  type FinanceMenu,
  type FinancialTransaction,
  type PinnedDailyItem,
  type TransactionStatus,
  type TransactionType,
} from '../types/finance';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  formatTimeOnlyID,
  getTodayISO,
} from '../lib/formatters';
import {
  downloadDailyReportAsJpg,
  type DailyReportJpgRow,
} from '../lib/dailyReportJpg';
import {
  computeFinancialTotals,
  formatTikikuNotes,
  isCorporateTransaction,
  parseTikikuNotes,
  type TikikuBreakdown,
} from '../lib/tikikuBreakdown';
import { saveDailyNote, type TransactionInputPayload } from '../lib/firestoreService';
import { RupiahCell } from './RupiahCell';

interface DailyReportViewProps {
  selectedDate: string;
  onChangeDate: (isoDate: string) => void;
  dailyMenu: FinanceMenu | null;
  transactions: FinancialTransaction[];
  currentUserId: string;
  currentUserName: string;
  defaultBranch: string;
  isAdmin: boolean;
  onCreateRow: (payload: TransactionInputPayload, customId?: string) => Promise<void>;
  onUpdateRow: (txId: string, payload: TransactionInputPayload) => Promise<void>;
  onDeleteRow: (tx: FinancialTransaction) => Promise<void>;
  onUpdateStatus: (txId: string, status: TransactionStatus) => Promise<void>;
  onOpenCorporate: () => void;
}

interface RowDraft {
  description: string;
  category: string;
  pemasukan: string;
  pengeluaran: string;
  notes: string;
  branch: string;
}

function shiftDateISO(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function parseDigits(str: string): number {
  const cleaned = str.replace(/[^\d]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

function formatInputDigits(str: string): string {
  const num = parseDigits(str);
  return num > 0 ? num.toLocaleString('id-ID') : '';
}

function buildPinnedDocId(dateISO: string, key: string): string {
  return `daily_pin_${dateISO.replace(/-/g, '')}_${key}`;
}

function toDraft(tx: FinancialTransaction): RowDraft {
  return {
    description: tx.description,
    category: tx.category,
    pemasukan: tx.type === 'pemasukan' ? String(tx.amount) : '',
    pengeluaran: tx.type === 'pengeluaran' ? String(tx.amount) : '',
    notes: tx.notes || '',
    branch: tx.branch || DEFAULT_BRANCH,
  };
}

function emptyPinnedDraft(item: PinnedDailyItem, defaultBranch: string): RowDraft {
  return {
    description: item.label,
    category: item.category,
    pemasukan: '',
    pengeluaran: '',
    notes: '',
    branch: defaultBranch || DEFAULT_BRANCH,
  };
}

export function DailyReportView({
  selectedDate,
  onChangeDate,
  dailyMenu,
  transactions,
  currentUserId,
  currentUserName,
  defaultBranch,
  isAdmin,
  onCreateRow,
  onUpdateRow,
  onDeleteRow,
  onUpdateStatus,
  onOpenCorporate,
}: DailyReportViewProps) {
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<FinancialTransaction | null>(null);
  const [confirmResetLabel, setConfirmResetLabel] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingJpg, setExportingJpg] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [tikikuBreakdown, setTikikuBreakdown] = useState<TikikuBreakdown>({
    tunai: 0,
    transfer: 0,
    qris: 0,
  });
  const tikikuRef = useRef<TikikuBreakdown>({ tunai: 0, transfer: 0, qris: 0 });

  // Live collaborative daily notes (strictly excluded from calculations/recap)
  const [dailyNoteText, setDailyNoteText] = useState('');
  const [dailyNoteMeta, setDailyNoteMeta] = useState<DailyNote | null>(null);
  const [noteDirty, setNoteDirty] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const noteDirtyRef = useRef(false);

  // Blank inline row ("+ Tambah Baris Baru") state
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<string>(DAILY_EXTRA_CATEGORIES[0]);
  const [newPemasukan, setNewPemasukan] = useState('');
  const [newPengeluaran, setNewPengeluaran] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [addingNew, setAddingNew] = useState(false);

  useEffect(() => {
    noteDirtyRef.current = false;
    setNoteDirty(false);
    setNoteSaved(false);
    const noteRef = doc(db, 'dailyNotes', selectedDate);
    const unsubscribe = onSnapshot(
      noteRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as DailyNote;
          setDailyNoteMeta(data);
          if (!noteDirtyRef.current) {
            setDailyNoteText(data.content || '');
          }
        } else {
          setDailyNoteMeta(null);
          if (!noteDirtyRef.current) {
            setDailyNoteText('');
          }
        }
      },
      () => {
        // Ignore transient read error on date switch
      }
    );
    return () => unsubscribe();
  }, [selectedDate]);

  const handleSaveDailyNote = async () => {
    const trimmed = dailyNoteText.trim();
    const savedContent = (dailyNoteMeta?.content || '').trim();
    if (trimmed === savedContent) {
      noteDirtyRef.current = false;
      setNoteDirty(false);
      return;
    }

    setRowError(null);
    setNoteSaving(true);
    try {
      await saveDailyNote(selectedDate, dailyNoteText, currentUserId, currentUserName);
      noteDirtyRef.current = false;
      setNoteDirty(false);
      setNoteSaved(true);
      window.setTimeout(() => setNoteSaved(false), 1800);
    } catch {
      setRowError('Gagal menyimpan catatan harian. Periksa koneksi atau izin akses Anda.');
    } finally {
      setNoteSaving(false);
    }
  };

  // Category dropdown excludes the 6 pinned daily items and includes Lain-lain
  const categoryOptions = useMemo(() => {
    const custom = (dailyMenu?.categories || []).filter(
      (c) => !PINNED_CATEGORY_ALIASES.has(c.trim().toLowerCase())
    );
    const set = new Set<string>([...DAILY_EXTRA_CATEGORIES, ...custom]);
    return Array.from(set);
  }, [dailyMenu]);

  // All transactions matching the selected date
  const dateTransactions = useMemo(() => {
    return transactions
      .filter((tx) => tx.date === selectedDate)
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return ta - tb || a.id.localeCompare(b.id);
      });
  }, [transactions, selectedDate]);

  // All corporate entries on selectedDate (managed on the Pengiriman Corporate menu)
  const dailyCorporateSummary = useMemo(() => {
    const corpTxs = dateTransactions.filter((tx) => isCorporateTransaction(tx));
    let total = 0;
    let paid = 0;
    let unpaid = 0;
    let latestTx: FinancialTransaction | null = null;
    let latestMs = 0;

    for (const tx of corpTxs) {
      if (tx.type === 'pemasukan') {
        total += tx.amount;
        if (tx.status === 'terverifikasi') paid += tx.amount;
        else unpaid += tx.amount;
      }
      const ms = tx.updatedAt?.toMillis?.() ?? tx.createdAt?.toMillis?.() ?? 0;
      if (ms >= latestMs) {
        latestMs = ms;
        latestTx = tx;
      }
    }

    return {
      items: corpTxs,
      count: corpTxs.length,
      total,
      paid,
      unpaid,
      latestTx,
    };
  }, [dateTransactions]);

  // Match the 6 pinned default slots (excluding individual corporate rows from extraRows so they never duplicate)
  const { pinnedSlots, extraRows } = useMemo(() => {
    const claimedIds = new Set<string>();
    const slots = PINNED_DAILY_ITEMS.map((item) => {
      const deterministicId = buildPinnedDocId(selectedDate, item.key);
      let matched = dateTransactions.find((tx) => tx.id === deterministicId);
      if (!matched) {
        matched = dateTransactions.find((tx) => {
          if (claimedIds.has(tx.id)) return false;
          const descLower = tx.description.trim().toLowerCase();
          return descLower === item.label.toLowerCase() || item.aliases.includes(descLower);
        });
      }
      if (matched) claimedIds.add(matched.id);
      return {
        item,
        docId: deterministicId,
        tx: matched || null,
      };
    });

    const others = dateTransactions.filter(
      (tx) => !claimedIds.has(tx.id) && !isCorporateTransaction(tx)
    );
    return { pinnedSlots: slots, extraRows: others };
  }, [dateTransactions, selectedDate]);

  useEffect(() => {
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  const handlePrintSorted = () => {
    setIsPrinting(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  // Canonical category-grouped structure used automatically during Print
  const groupedExtraForPrint = useMemo(() => {
    const sorted = [...extraRows].sort((a, b) => {
      const catA = drafts[a.id]?.category || a.category;
      const catB = drafts[b.id]?.category || b.category;
      const ra = getCategorySortRank(catA);
      const rb = getCategorySortRank(catB);
      if (ra !== rb) return ra - rb;
      const catCmp = catA.localeCompare(catB, 'id');
      if (catCmp !== 0) return catCmp;
      return a.description.localeCompare(b.description, 'id');
    });

    const groups: Array<{
      category: string;
      items: Array<{ tx: FinancialTransaction; displayNo: number }>;
      totalIn: number;
      totalOut: number;
    }> = [];

    let seq = pinnedSlots.length + 1;
    const map = new Map<string, FinancialTransaction[]>();
    for (const tx of sorted) {
      const cat = (drafts[tx.id]?.category || tx.category || 'Lain-lain').trim();
      const list = map.get(cat) || [];
      list.push(tx);
      map.set(cat, list);
    }

    for (const [category, list] of map.entries()) {
      let totalIn = 0;
      let totalOut = 0;
      const items = list.map((tx) => {
        const draft = drafts[tx.id];
        const inVal = draft ? parseDigits(draft.pemasukan) : tx.type === 'pemasukan' ? tx.amount : 0;
        const outVal = draft ? parseDigits(draft.pengeluaran) : tx.type === 'pengeluaran' ? tx.amount : 0;
        totalIn += inVal;
        totalOut += outVal;
        return { tx, displayNo: seq++ };
      });
      groups.push({ category, items, totalIn, totalOut });
    }
    return groups;
  }, [extraRows, drafts, pinnedSlots.length]);

  // Sync drafts smoothly when date or live snapshot changes
  useEffect(() => {
    const tikikuSlot = pinnedSlots.find((s) => s.item.key === 'tikiku');
    if (savingKey !== 'pin:tikiku') {
      const nextBreakdown = tikikuSlot?.tx
        ? parseTikikuNotes(
            tikikuSlot.tx.notes,
            tikikuSlot.tx.type === 'pemasukan' ? tikikuSlot.tx.amount : 0
          )
        : { tunai: 0, transfer: 0, qris: 0 };
      tikikuRef.current = nextBreakdown;
      setTikikuBreakdown(nextBreakdown);
    }

    setDrafts((prev) => {
      const next: Record<string, RowDraft> = {};
      for (const slot of pinnedSlots) {
        const key = `pin:${slot.item.key}`;
        if (savingKey === key && prev[key]) {
          next[key] = prev[key];
        } else if (slot.tx) {
          next[key] = {
            ...toDraft(slot.tx),
            description: slot.item.label,
            category: slot.item.category,
          };
        } else {
          next[key] = emptyPinnedDraft(slot.item, defaultBranch);
        }
      }
      for (const tx of extraRows) {
        next[tx.id] =
          savingKey === tx.id && prev[tx.id] ? prev[tx.id] : toDraft(tx);
      }
      return next;
    });
  }, [pinnedSlots, extraRows, savingKey, defaultBranch]);

  const totals = useMemo(() => {
    const fin = computeFinancialTotals(dateTransactions);
    let latestTx: FinancialTransaction | null = null;
    let latestMillis = 0;

    for (const tx of dateTransactions) {
      const ms = tx.updatedAt?.toMillis?.() ?? tx.createdAt?.toMillis?.() ?? 0;
      if (ms >= latestMillis) {
        latestMillis = ms;
        latestTx = tx;
      }
    }

    return {
      pemasukan: fin.pemasukanDiterima,
      pengeluaran: fin.pengeluaran,
      saldo: fin.saldoKas,
      saldoTunai: fin.saldoTunai,
      saldoNonTunai: fin.saldoNonTunai,
      tikikuTransfer: fin.tikikuTransfer,
      tikikuQris: fin.tikikuQris,
      corporateTotal: fin.corporateTotal,
      corporatePaid: fin.corporatePaid,
      corporateUnpaid: fin.corporateUnpaid,
      count: dateTransactions.length,
      latestTx,
    };
  }, [dateTransactions]);

  const setDraftField = (key: string, field: keyof RowDraft, value: string, fallback?: RowDraft) => {
    setDrafts((prev) => {
      const current = prev[key] || fallback || {
        description: '',
        category: DAILY_EXTRA_CATEGORIES[0],
        pemasukan: '',
        pengeluaran: '',
        notes: '',
        branch: defaultBranch || DEFAULT_BRANCH,
      };
      const updated = { ...current, [field]: value };
      if (field === 'pemasukan' && parseDigits(value) > 0) {
        updated.pengeluaran = '';
      } else if (field === 'pengeluaran' && parseDigits(value) > 0) {
        updated.pemasukan = '';
      }
      return { ...prev, [key]: updated };
    });
  };

  const updateTikikuChannel = (
    item: PinnedDailyItem,
    channel: keyof TikikuBreakdown,
    rawValue: string
  ) => {
    const num = parseDigits(rawValue);
    const next: TikikuBreakdown = {
      ...tikikuRef.current,
      [channel]: num,
    };
    tikikuRef.current = next;
    setTikikuBreakdown(next);

    const sum = next.tunai + next.transfer + next.qris;
    const key = `pin:${item.key}`;
    setDrafts((prev) => {
      const current = prev[key] || emptyPinnedDraft(item, defaultBranch);
      return {
        ...prev,
        [key]: {
          ...current,
          pemasukan: sum > 0 ? String(sum) : '',
          pengeluaran: sum > 0 ? '' : current.pengeluaran,
          notes: formatTikikuNotes(next),
        },
      };
    });
  };

  const commitPinnedSlot = async (
    item: PinnedDailyItem,
    deterministicId: string,
    existingTx: FinancialTransaction | null,
    overrideDraft?: RowDraft
  ) => {
    const key = `pin:${item.key}`;
    const draft = overrideDraft || drafts[key];
    if (!draft) return;

    const inVal = parseDigits(draft.pemasukan);
    const outVal = parseDigits(draft.pengeluaran);
    const nextType: TransactionType = inVal > 0 ? 'pemasukan' : outVal > 0 ? 'pengeluaran' : item.defaultType;
    const nextAmount = inVal > 0 ? inVal : outVal;

    // Nothing entered yet on an empty pinned row -> skip write
    if (!existingTx && nextAmount <= 0) {
      return;
    }

    // If user cleared the amount on an existing saved pinned row, revert draft cleanly
    if (existingTx && nextAmount <= 0) {
      setRowError(`Gunakan tombol reset untuk mengosongkan nilai "${item.label}".`);
      setDrafts((prev) => ({
        ...prev,
        [key]: {
          ...toDraft(existingTx),
          description: item.label,
          category: item.category,
        },
      }));
      return;
    }

    // Skip no-op write if unchanged
    if (existingTx) {
      const unchanged =
        nextType === existingTx.type &&
        nextAmount === existingTx.amount &&
        draft.notes.trim() === (existingTx.notes || '') &&
        item.category === existingTx.category &&
        item.label === existingTx.description;
      if (unchanged) return;
    }

    setRowError(null);
    setSavingKey(key);
    try {
      const isCorpPin = item.key === 'pengiriman_corporate';
      const payload: TransactionInputPayload = {
        menuId: existingTx?.menuId || dailyMenu?.id || DAILY_MENU_ID,
        type: nextType,
        date: selectedDate,
        referenceNo: existingTx?.referenceNo || '',
        category: item.category,
        description: item.label,
        amount: nextAmount,
        branch: existingTx?.branch || defaultBranch || DEFAULT_BRANCH,
        paymentMethod: existingTx?.paymentMethod || (isCorpPin ? 'Tempo Korporat' : 'Tunai / Kas'),
        status: existingTx?.status || (isCorpPin ? 'pending' : isAdmin ? 'terverifikasi' : 'tercatat'),
        notes: draft.notes.trim(),
      };
      if (existingTx) {
        await onUpdateRow(existingTx.id, payload);
      } else {
        await onCreateRow(payload, deterministicId);
      }
      setSavedKey(key);
      window.setTimeout(() => {
        setSavedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      setRowError(`Gagal menyimpan baris "${item.label}". Periksa izin akses Anda.`);
    } finally {
      setSavingKey(null);
    }
  };

  const commitExtraRowUpdate = async (tx: FinancialTransaction) => {
    const draft = drafts[tx.id];
    if (!draft) return;

    const cleanDesc = draft.description.trim();
    const inVal = parseDigits(draft.pemasukan);
    const outVal = parseDigits(draft.pengeluaran);
    const nextType: TransactionType = inVal > 0 ? 'pemasukan' : 'pengeluaran';
    const nextAmount = inVal > 0 ? inVal : outVal;

    const unchanged =
      cleanDesc === tx.description &&
      draft.category === tx.category &&
      draft.notes.trim() === (tx.notes || '') &&
      draft.branch === tx.branch &&
      nextType === tx.type &&
      nextAmount === tx.amount;

    if (unchanged) return;

    if (cleanDesc.length < 2) {
      setRowError('Nama pengeluaran / pemasukan minimal 2 karakter.');
      setDrafts((prev) => ({ ...prev, [tx.id]: toDraft(tx) }));
      return;
    }
    if (nextAmount <= 0) {
      setRowError('Isi salah satu nominal pada kolom Pemasukan atau Pengeluaran.');
      setDrafts((prev) => ({ ...prev, [tx.id]: toDraft(tx) }));
      return;
    }

    setRowError(null);
    setSavingKey(tx.id);
    try {
      await onUpdateRow(tx.id, {
        menuId: tx.menuId,
        type: nextType,
        date: tx.date,
        referenceNo: tx.referenceNo || '',
        category: draft.category || 'Lain-lain',
        description: cleanDesc,
        amount: nextAmount,
        branch: draft.branch || tx.branch,
        paymentMethod: tx.paymentMethod,
        status: tx.status,
        notes: draft.notes.trim(),
      });
      setSavedKey(tx.id);
      window.setTimeout(() => {
        setSavedKey((curr) => (curr === tx.id ? null : curr));
      }, 1800);
    } catch {
      setRowError('Gagal menyimpan perubahan baris. Periksa izin akses Anda.');
      setDrafts((prev) => ({ ...prev, [tx.id]: toDraft(tx) }));
    } finally {
      setSavingKey(null);
    }
  };

  const handlePinnedKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    item: PinnedDailyItem,
    docId: string,
    tx: FinancialTransaction | null
  ) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      void commitPinnedSlot(item, docId, tx);
    }
  };

  const handleExtraKeyDown = (e: KeyboardEvent<HTMLInputElement>, tx: FinancialTransaction) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      void commitExtraRowUpdate(tx);
    }
  };

  const handleAddNewRow = async () => {
    setRowError(null);
    const cleanDesc = newDesc.trim();
    const inVal = parseDigits(newPemasukan);
    const outVal = parseDigits(newPengeluaran);

    if (cleanDesc.length < 2) {
      setRowError('Isi kolom "Nama Pengeluaran / Pemasukan" terlebih dahulu.');
      return;
    }
    if (inVal <= 0 && outVal <= 0) {
      setRowError('Masukkan nominal di kolom Pemasukan atau Pengeluaran.');
      return;
    }

    const type: TransactionType = inVal > 0 ? 'pemasukan' : 'pengeluaran';
    const amount = inVal > 0 ? inVal : outVal;

    setAddingNew(true);
    try {
      await onCreateRow({
        menuId: dailyMenu?.id || DAILY_MENU_ID,
        type,
        date: selectedDate,
        referenceNo: '',
        category: newCategory || 'Lain-lain',
        description: cleanDesc,
        amount,
        branch: DEFAULT_BRANCH,
        paymentMethod: 'Tunai / Kas',
        status: isAdmin ? 'terverifikasi' : 'tercatat',
        notes: newNotes.trim(),
      });
      setNewDesc('');
      setNewPemasukan('');
      setNewPengeluaran('');
      setNewNotes('');
    } catch {
      setRowError('Gagal menambahkan baris baru ke database.');
    } finally {
      setAddingNew(false);
    }
  };

  const handleNewKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleAddNewRow();
    }
  };

  const handleExportJPG = async () => {
    setRowError(null);
    setExportingJpg(true);
    try {
      const pinnedExport: DailyReportJpgRow[] = pinnedSlots.map((slot, idx) => {
        if (slot.item.key === 'pengiriman_corporate') {
          const cLatest = dailyCorporateSummary.latestTx;
          const corpNote =
            dailyCorporateSummary.count > 0
              ? `${dailyCorporateSummary.count} pengiriman · Rincian di menu Pengiriman Corporate`
              : 'Input rincian pengiriman hari ini pada menu Pengiriman Corporate';
          return {
            no: idx + 1,
            name: slot.item.label,
            category: 'Tagihan Tempo',
            pemasukan: dailyCorporateSummary.total,
            pengeluaran: 0,
            notes: corpNote,
            updatedTimeLabel: cLatest ? formatTimeOnlyID(cLatest.updatedAt || cLatest.createdAt) : '',
            updatedByLabel: cLatest ? cLatest.updatedByName || cLatest.createdByName : '',
            isPinned: true,
            isVerified: false,
            isCorporate: true,
          };
        }

        const key = `pin:${slot.item.key}`;
        const draft = drafts[key];
        const tx = slot.tx;
        const pemasukan = draft
          ? parseDigits(draft.pemasukan)
          : tx && tx.type === 'pemasukan'
            ? tx.amount
            : 0;
        const pengeluaran = draft
          ? parseDigits(draft.pengeluaran)
          : tx && tx.type === 'pengeluaran'
            ? tx.amount
            : 0;
        const notes = draft ? draft.notes.trim() : tx?.notes || '';
        return {
          no: idx + 1,
          name: slot.item.label,
          category: 'Default Harian',
          pemasukan,
          pengeluaran,
          notes,
          updatedTimeLabel: tx ? formatTimeOnlyID(tx.updatedAt || tx.createdAt) : '',
          updatedByLabel: tx ? tx.updatedByName || tx.createdByName : '',
          isPinned: true,
          isVerified: tx?.status === 'terverifikasi',
          isCorporate: false,
        };
      });

      const extraExport: DailyReportJpgRow[] = extraRows.map((tx, idx) => {
        const draft = drafts[tx.id];
        const pemasukan = draft
          ? parseDigits(draft.pemasukan)
          : tx.type === 'pemasukan'
            ? tx.amount
            : 0;
        const pengeluaran = draft
          ? parseDigits(draft.pengeluaran)
          : tx.type === 'pengeluaran'
            ? tx.amount
            : 0;
        const nextCat = draft ? draft.category || tx.category : tx.category;
        const nextName = draft ? draft.description.trim() || tx.description : tx.description;
        return {
          no: pinnedSlots.length + idx + 1,
          name: nextName,
          category: nextCat,
          pemasukan,
          pengeluaran,
          notes: draft ? draft.notes.trim() : tx.notes || '',
          updatedTimeLabel: formatTimeOnlyID(tx.updatedAt || tx.createdAt),
          updatedByLabel: tx.updatedByName || tx.createdByName,
          isPinned: false,
          isVerified: tx.status === 'terverifikasi',
          isCorporate: isCorporateTransaction({
            id: tx.id,
            description: nextName,
            category: nextCat,
          }),
        };
      });

      const rows = [...pinnedExport, ...extraExport];
      const totalPemasukan = rows
        .filter((r) => !r.isCorporate)
        .reduce((sum, r) => sum + r.pemasukan, 0);
      const corporateTotal = rows
        .filter((r) => r.isCorporate)
        .reduce((sum, r) => sum + r.pemasukan, 0);
      const totalPengeluaran = rows.reduce((sum, r) => sum + r.pengeluaran, 0);
      const saldoBersih = totalPemasukan - totalPengeluaran;
      const tikikuSlot = pinnedSlots.find((s) => s.item.key === 'tikiku');
      const liveTikiku =
        tikikuSlot && drafts['pin:tikiku']
          ? parseTikikuNotes(
              drafts['pin:tikiku'].notes,
              parseDigits(drafts['pin:tikiku'].pemasukan)
            )
          : tikikuBreakdown;
      const tikikuTransfer = liveTikiku.transfer;
      const tikikuQris = liveTikiku.qris;
      const saldoNonTunai = tikikuTransfer + tikikuQris;
      const saldoTunai = saldoBersih - saldoNonTunai;

      await downloadDailyReportAsJpg({
        dateISO: selectedDate,
        rows,
        totalPemasukan,
        totalPengeluaran,
        saldoBersih,
        saldoTunai,
        saldoNonTunai,
        tikikuTransfer,
        tikikuQris,
        corporateTotal,
        latestUpdateLabel: totals.latestTx
          ? formatDateTimeID(totals.latestTx.updatedAt || totals.latestTx.createdAt)
          : '',
        latestUpdatedBy: totals.latestTx
          ? totals.latestTx.updatedByName || totals.latestTx.createdByName
          : '',
        dailyNote: dailyNoteText,
      });
    } catch {
      setRowError('Gagal membuat file gambar JPG laporan harian.');
    } finally {
      setExportingJpg(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDeleteTx) return;
    setDeletingId(confirmDeleteTx.id);
    try {
      await onDeleteRow(confirmDeleteTx);
      setConfirmDeleteTx(null);
      setConfirmResetLabel(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Control Bar + Live Last Update Metadata */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-[#0040C0]">Spreadsheet Live Update</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">{DEFAULT_BRANCH}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {totals.latestTx ? (
                <>
                  Update terakhir{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatDateTimeID(totals.latestTx.updatedAt || totals.latestTx.createdAt)} WIB
                  </strong>{' '}
                  oleh{' '}
                  <strong className="font-semibold text-slate-800">
                    {totals.latestTx.updatedByName || totals.latestTx.createdByName}
                  </strong>
                </>
              ) : (
                'Belum ada input pada tanggal ini'
              )}
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Laporan Keuangan Harian — {formatDateID(selectedDate)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
              className="p-2 hover:bg-slate-100 text-slate-700 cursor-pointer border-r border-slate-200"
              title="Hari sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              aria-label="Pilih tanggal laporan harian"
              className="px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white focus:outline-none tabular-nums cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
              className="p-2 hover:bg-slate-100 text-slate-700 cursor-pointer border-l border-slate-200"
              title="Hari berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onChangeDate(getTodayISO())}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Hari Ini
          </button>

          <button
            type="button"
            disabled={exportingJpg}
            onClick={() => void handleExportJPG()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {exportingJpg ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {exportingJpg ? 'Mengunduh...' : 'Unduh JPG'}
          </button>
          <button
            type="button"
            onClick={handlePrintSorted}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {rowError && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{rowError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRowError(null)}
            className="underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Daily Summary KPI Row (5 cards: Tagihan Corporate separated from cash & non-cash balances) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pemasukan Diterima</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-[#0040C0] mt-1">
            {formatRupiah(totals.pemasukan)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
            Tanpa corporate · {totals.count} baris
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Total Pengeluaran</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-[#DC2626] mt-1">
            {formatRupiah(totals.pengeluaran)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
            Saldo Kas: {formatRupiah(totals.saldo)}
          </p>
        </div>
        <div className="bg-white border border-emerald-200/80 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-emerald-800">Saldo Tunai</p>
          <p
            className={`text-base xl:text-lg font-bold font-mono tabular-nums mt-1 ${
              totals.saldoTunai >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
            }`}
          >
            {formatRupiah(totals.saldoTunai)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            Kas fisik di tangan
          </p>
        </div>
        <div className="bg-white border border-indigo-200/80 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-indigo-800">Saldo Non-Tunai</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-indigo-900 mt-1">
            {formatRupiah(totals.saldoNonTunai)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
            Tf: {formatRupiah(totals.tikikuTransfer)} · QRIS: {formatRupiah(totals.tikikuQris)}
          </p>
        </div>
        <div className="bg-amber-50/60 border border-amber-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-semibold text-amber-800">Tagihan Corporate</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatRupiah(totals.corporateTotal)}
          </p>
          <p className="text-[11px] text-amber-800/80 mt-0.5 truncate">
            Tempo · terpisah dari saldo
          </p>
        </div>
      </div>

      {/* Live Spreadsheet Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto lg:overflow-x-visible">
          <table className="w-full min-w-[780px] lg:min-w-0 lg:table-fixed text-xs border-collapse">
            <thead>
              <tr className="bg-[#002B7F] text-white font-semibold">
                <th className="text-center px-1.5 py-2.5 w-[4%] border-r border-white/15">No</th>
                <th className="text-left px-2.5 py-2.5 w-[20%] border-r border-white/15">
                  Nama Pengeluaran / Pemasukan
                </th>
                <th className="text-left px-2.5 py-2.5 w-[14%] border-r border-white/15">
                  Kategori
                </th>
                <th className="text-right px-2 py-2.5 w-[13%] border-r border-white/15">
                  Pemasukan (Rp)
                </th>
                <th className="text-right px-2 py-2.5 w-[13%] border-r border-white/15">
                  Pengeluaran (Rp)
                </th>
                <th className="text-left px-2.5 py-2.5 w-[16%] border-r border-white/15">
                  Keterangan
                </th>
                <th className="text-left px-2 py-2.5 w-[12%] border-r border-white/15">
                  Jam & Pengupdate
                </th>
                <th className="text-center px-1.5 py-2.5 w-[8%] no-print">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {/* 6 Pinned Default Daily Rows (MODAL is #1) */}
              {pinnedSlots.map(({ item, docId, tx }, idx) => {
                const key = `pin:${item.key}`;
                const draft = drafts[key] || emptyPinnedDraft(item, defaultBranch);
                const locked = !isAdmin && tx?.status === 'terverifikasi';
                const canReset = Boolean(tx && (isAdmin || (!locked && tx.createdBy === currentUserId)));
                const isSaving = savingKey === key;
                const isSaved = savedKey === key;
                const isCorpPin = item.key === 'pengiriman_corporate';

                return (
                  <tr
                    key={key}
                    className={`transition-colors ${
                      tx?.status === 'terverifikasi'
                        ? 'bg-emerald-50/35 hover:bg-emerald-50/55'
                        : isCorpPin
                          ? 'bg-amber-50/40 hover:bg-amber-50/65'
                          : 'bg-slate-50/60 hover:bg-blue-50/30'
                    }`}
                  >
                    <td className="px-1.5 py-2 text-center font-mono font-semibold text-slate-600 border-r border-slate-100 tabular-nums">
                      {idx + 1}
                    </td>

                    {/* Pinned Locked Name */}
                    <td className="px-2.5 py-2 border-r border-slate-100">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900 tracking-tight min-w-0">
                        <Pin
                          className={`w-3 h-3 shrink-0 ${
                            isCorpPin ? 'text-amber-600' : 'text-[#0040C0]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                    </td>

                    {/* Pinned Locked Category Label */}
                    <td className="px-2.5 py-2 border-r border-slate-100 truncate">
                      {isCorpPin ? (
                        <div className="leading-tight">
                          <span className="text-amber-800 font-semibold text-[11px]">
                            Tagihan Tempo
                          </span>
                          <div className="text-[10px] text-amber-700/80">
                            Terpisah dari saldo
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic">Default Harian</span>
                      )}
                    </td>

                    {isCorpPin ? (
                      <>
                        <td
                          colSpan={4}
                          onClick={onOpenCorporate}
                          title="Klik untuk membuka menu Pengiriman Corporate pada tanggal ini"
                          className="px-3.5 py-2.5 border-r border-amber-200/70 bg-amber-50/70 hover:bg-amber-100/70 transition-colors cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-amber-900">
                              Input rincian pengiriman hari ini pada menu Pengiriman Corporate
                            </span>
                            {dailyCorporateSummary.count > 0 && (
                              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-800 tabular-nums shrink-0">
                                <span>{formatRupiah(dailyCorporateSummary.total)}</span>
                                <span className="font-sans text-[10px] font-medium text-amber-700/90">
                                  ({dailyCorporateSummary.count} pengiriman)
                                </span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-1.5 py-1.5 text-center whitespace-nowrap no-print bg-amber-50/70">
                          <button
                            type="button"
                            onClick={onOpenCorporate}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <span>Buka</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </>
                    ) : (
                    <>
                    {/* Pemasukan (Rp) — auto-summed for TIKIKU from Tunai + Transfer + QRIS */}
                    <td className="p-0 border-r border-slate-100 bg-white align-middle">
                      {item.key === 'tikiku' ? (
                        <div
                          title="Otomatis dihitung dari rincian Tunai + Transfer + QRIS di kolom Keterangan"
                          className="w-full px-2 py-2 flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums font-semibold text-[#0040C0] bg-blue-50/35 whitespace-nowrap"
                        >
                          {parseDigits(draft.pemasukan) > 0 ? (
                            <>
                              <span className="shrink-0">Rp</span>
                              <span className="text-right">{formatInputDigits(draft.pemasukan)}</span>
                            </>
                          ) : (
                            <span className="w-full text-right text-slate-300 font-normal">—</span>
                          )}
                        </div>
                      ) : (
                        <div
                          className={`flex items-center px-2 bg-transparent focus-within:ring-1 focus-within:ring-inset ${
                            isCorpPin
                              ? 'bg-amber-50/30 focus-within:bg-amber-50/70 focus-within:ring-amber-600'
                              : 'focus-within:bg-blue-50/70 focus-within:ring-[#0040C0]'
                          }`}
                        >
                          {parseDigits(draft.pemasukan) > 0 && (
                            <span
                              className={`font-mono text-[11px] font-semibold shrink-0 select-none ${
                                isCorpPin ? 'text-amber-700' : 'text-[#0040C0]'
                              }`}
                            >
                              Rp
                            </span>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={locked}
                            value={formatInputDigits(draft.pemasukan)}
                            placeholder="—"
                            onChange={(e) =>
                              setDraftField(
                                key,
                                'pemasukan',
                                e.target.value,
                                emptyPinnedDraft(item, defaultBranch)
                              )
                            }
                            onBlur={() => void commitPinnedSlot(item, docId, tx)}
                            onKeyDown={(e) => handlePinnedKeyDown(e, item, docId, tx)}
                            className={`w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold placeholder:text-slate-300 focus:outline-none ${
                              isCorpPin
                                ? 'text-amber-700 disabled:text-amber-700/80'
                                : 'text-[#0040C0] disabled:text-[#0040C0]/80'
                            }`}
                          />
                        </div>
                      )}
                    </td>

                    {/* Editable Pengeluaran (Rp) */}
                    <td className="p-0 border-r border-slate-100 bg-white align-middle">
                      <div className="flex items-center px-2 bg-transparent focus-within:bg-red-50/60 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]">
                        {parseDigits(draft.pengeluaran) > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#DC2626] shrink-0 select-none">
                            Rp
                          </span>
                        )}
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={locked || (item.key === 'tikiku' && parseDigits(draft.pemasukan) > 0)}
                          value={formatInputDigits(draft.pengeluaran)}
                          placeholder="—"
                          onChange={(e) =>
                            setDraftField(
                              key,
                              'pengeluaran',
                              e.target.value,
                              emptyPinnedDraft(item, defaultBranch)
                            )
                          }
                          onBlur={() => void commitPinnedSlot(item, docId, tx)}
                          onKeyDown={(e) => handlePinnedKeyDown(e, item, docId, tx)}
                          className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#DC2626] placeholder:text-slate-300 focus:outline-none disabled:text-[#DC2626]/80"
                        />
                      </div>
                    </td>

                    {/* Editable Keterangan (3 payment channel inputs for TIKIKU) */}
                    <td className="p-0 border-r border-slate-100 bg-white align-middle">
                      {item.key === 'tikiku' ? (
                        <div className="px-2 py-1.5 space-y-1">
                          {(
                            [
                              { id: 'tunai', label: 'Tunai' },
                              { id: 'transfer', label: 'Transfer' },
                              { id: 'qris', label: 'QRIS' },
                            ] as const
                          ).map((ch) => (
                            <div key={ch.id} className="flex items-center gap-1">
                              <label className="text-[10px] font-semibold text-slate-500 w-10 shrink-0">
                                {ch.label}
                              </label>
                              <div className="flex items-center w-full min-w-0 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50/70 focus-within:bg-white focus-within:border-[#0040C0]">
                                <span
                                  className={`font-mono text-[10px] shrink-0 select-none ${
                                    tikikuBreakdown[ch.id] > 0 ? 'text-slate-600' : 'text-slate-300'
                                  }`}
                                >
                                  Rp
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  disabled={locked}
                                  value={
                                    tikikuBreakdown[ch.id] > 0
                                      ? tikikuBreakdown[ch.id].toLocaleString('id-ID')
                                      : ''
                                  }
                                  placeholder="0"
                                  onChange={(e) =>
                                    updateTikikuChannel(item, ch.id, e.target.value)
                                  }
                                  onBlur={() => {
                                    const b = tikikuRef.current;
                                    const sum = b.tunai + b.transfer + b.qris;
                                    const latestDraft: RowDraft = {
                                      ...draft,
                                      pemasukan: sum > 0 ? String(sum) : '',
                                      pengeluaran: sum > 0 ? '' : draft.pengeluaran,
                                      notes: formatTikikuNotes(b),
                                    };
                                    void commitPinnedSlot(item, docId, tx, latestDraft);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-full min-w-0 pl-1 text-[11px] font-mono tabular-nums text-right bg-transparent text-slate-800 placeholder:text-slate-300 focus:outline-none disabled:opacity-60"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={locked}
                          maxLength={400}
                          value={draft.notes}
                          placeholder="Isi keterangan..."
                          onChange={(e) =>
                            setDraftField(
                              key,
                              'notes',
                              e.target.value,
                              emptyPinnedDraft(item, defaultBranch)
                            )
                          }
                          onBlur={() => void commitPinnedSlot(item, docId, tx)}
                          onKeyDown={(e) => handlePinnedKeyDown(e, item, docId, tx)}
                          className="w-full px-2.5 py-2.5 bg-transparent text-slate-700 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0] disabled:bg-slate-50/60 disabled:text-slate-500"
                        />
                      )}
                    </td>

                    {/* Jam & Siapa Pengupdate */}
                    <td className="px-2 py-2 border-r border-slate-100 whitespace-nowrap overflow-hidden">
                      {isSaving ? (
                        <span className="inline-flex items-center gap-1 text-[#0040C0] font-medium">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Menyimpan...
                        </span>
                      ) : isSaved ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Check className="w-3 h-3" />
                          Tersimpan
                        </span>
                      ) : tx ? (
                        <div className="leading-tight min-w-0">
                          <div className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums truncate">
                            {formatTimeOnlyID(tx.updatedAt || tx.createdAt)} WIB
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {tx.updatedByName || tx.createdByName}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum diisi</span>
                      )}
                    </td>

                    {/* Aksi (Verify for Admin / Reset value) */}
                    <td className="px-2 py-2 text-center whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        {tx && isAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateStatus(
                                tx.id,
                                tx.status === 'terverifikasi' ? 'tercatat' : 'terverifikasi'
                              )
                            }
                            title={
                              tx.status === 'terverifikasi'
                                ? 'Terverifikasi (klik untuk buka kunci)'
                                : 'Verifikasi & kunci baris'
                            }
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              tx.status === 'terverifikasi'
                                ? 'text-emerald-700 hover:bg-emerald-100'
                                : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-100'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        ) : locked ? (
                          <span
                            className="p-1 text-emerald-700 inline-flex"
                            title="Sudah diverifikasi bagian Finance"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : null}

                        {canReset && tx && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmResetLabel(item.label);
                              setConfirmDeleteTx(tx);
                            }}
                            title={`Reset nilai ${item.label}`}
                            className="p-1 rounded text-slate-400 hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    </>
                    )}
                  </tr>
                );
              })}

              {/* Section Separator Row before Additional Transactions */}
              {extraRows.length > 0 && !isPrinting && (
                <tr className="bg-slate-100/80 border-t border-slate-200">
                  <td
                    colSpan={8}
                    className="px-3 py-1.5 text-[11px] font-semibold text-slate-500"
                  >
                    Transaksi Tambahan Lainnya
                  </td>
                </tr>
              )}

              {/* Additional Dynamic Rows (grouped & sorted by category automatically on Print) */}
              {(isPrinting
                ? groupedExtraForPrint.flatMap((group) => [
                    { kind: 'group' as const, group },
                    ...group.items.map((item) => ({
                      kind: 'row' as const,
                      tx: item.tx,
                      displayNo: item.displayNo,
                    })),
                  ])
                : extraRows.map((tx, idx) => ({
                    kind: 'row' as const,
                    tx,
                    displayNo: pinnedSlots.length + idx + 1,
                  }))
              ).map((entry) => {
                if (entry.kind === 'group') {
                  const { group } = entry;
                  return (
                    <tr
                      key={`group:${group.category}`}
                      className="bg-indigo-50/90 border-t border-b border-indigo-200 font-bold text-[#002B7F]"
                    >
                      <td
                        colSpan={3}
                        className="px-3 py-1.5 text-[11px] uppercase tracking-wide border-r border-indigo-200/70"
                      >
                        Kategori: {group.category} ({group.items.length} baris)
                      </td>
                      <td className="px-2 py-1.5 text-[11px] text-[#0040C0] border-r border-indigo-200/70">
                        <RupiahCell value={group.totalIn} showZeroDash />
                      </td>
                      <td className="px-2 py-1.5 text-[11px] text-[#DC2626] border-r border-indigo-200/70">
                        <RupiahCell value={group.totalOut} showZeroDash />
                      </td>
                      <td colSpan={3} className="px-2.5 py-1.5 text-[10px] font-medium text-slate-500">
                        Subtotal kategori
                      </td>
                    </tr>
                  );
                }

                const { tx, displayNo } = entry;
                const draft = drafts[tx.id] || toDraft(tx);
                const locked = !isAdmin && tx.status === 'terverifikasi';
                const canEdit =
                  isAdmin ||
                  (!locked && (tx.createdBy === currentUserId || tx.menuId === DAILY_MENU_ID));
                const canDelete =
                  isAdmin || (!locked && tx.createdBy === currentUserId);
                const isSaving = savingKey === tx.id;
                const isSaved = savedKey === tx.id;
                const isCorpExtra = isCorporateTransaction({
                  id: tx.id,
                  description: draft.description || tx.description,
                  category: draft.category || tx.category,
                });

                return (
                  <Fragment key={tx.id}>
                  <tr
                    className={`transition-colors ${
                      tx.status === 'terverifikasi'
                        ? 'bg-emerald-50/30 hover:bg-emerald-50/50'
                        : isCorpExtra
                          ? 'bg-amber-50/35 hover:bg-amber-50/60'
                          : 'bg-white hover:bg-blue-50/30'
                    }`}
                  >
                    <td className="px-2.5 py-2 text-center font-mono text-slate-500 border-r border-slate-100 tabular-nums">
                      {displayNo}
                    </td>

                    <td className="p-0 border-r border-slate-100">
                      <input
                        type="text"
                        disabled={!canEdit}
                        maxLength={240}
                        value={draft.description}
                        onChange={(e) => setDraftField(tx.id, 'description', e.target.value)}
                        onBlur={() => void commitExtraRowUpdate(tx)}
                        onKeyDown={(e) => handleExtraKeyDown(e, tx)}
                        className="w-full px-3 py-2.5 bg-transparent text-slate-900 font-medium focus:bg-blue-50/60 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0] disabled:text-slate-600"
                      />
                    </td>

                    <td className="p-0 border-r border-slate-100">
                      <select
                        disabled={!canEdit}
                        value={draft.category}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setDraftField(tx.id, 'category', nextVal);
                          const inVal = parseDigits(draft.pemasukan);
                          const outVal = parseDigits(draft.pengeluaran);
                          const nextType: TransactionType = inVal > 0 ? 'pemasukan' : 'pengeluaran';
                          const nextAmount = inVal > 0 ? inVal : outVal;
                          if (nextVal !== tx.category && nextAmount > 0) {
                            setSavingKey(tx.id);
                            void onUpdateRow(tx.id, {
                              menuId: tx.menuId,
                              type: nextType,
                              date: tx.date,
                              referenceNo: tx.referenceNo || '',
                              category: nextVal,
                              description: draft.description.trim() || tx.description,
                              amount: nextAmount,
                              branch: draft.branch || tx.branch,
                              paymentMethod: tx.paymentMethod,
                              status: tx.status,
                              notes: draft.notes.trim(),
                            })
                              .then(() => {
                                setSavedKey(tx.id);
                                window.setTimeout(() => {
                                  setSavedKey((curr) => (curr === tx.id ? null : curr));
                                }, 1800);
                              })
                              .finally(() => setSavingKey(null));
                          }
                        }}
                        className="w-full px-2.5 py-2.5 bg-transparent text-slate-800 focus:bg-blue-50/60 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0] cursor-pointer disabled:cursor-default disabled:text-slate-600"
                      >
                        {categoryOptions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        {!categoryOptions.includes(draft.category) && (
                          <option value={draft.category}>{draft.category}</option>
                        )}
                      </select>
                    </td>

                    <td className="p-0 border-r border-slate-100">
                      <div className="flex items-center px-2 bg-transparent focus-within:bg-blue-50/60 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#0040C0]">
                        {parseDigits(draft.pemasukan) > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#0040C0] shrink-0 select-none">
                            Rp
                          </span>
                        )}
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!canEdit}
                          value={formatInputDigits(draft.pemasukan)}
                          placeholder="—"
                          onChange={(e) => setDraftField(tx.id, 'pemasukan', e.target.value)}
                          onBlur={() => void commitExtraRowUpdate(tx)}
                          onKeyDown={(e) => handleExtraKeyDown(e, tx)}
                          className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#0040C0] placeholder:text-slate-300 focus:outline-none disabled:text-[#0040C0]/80"
                        />
                      </div>
                    </td>

                    <td className="p-0 border-r border-slate-100">
                      <div className="flex items-center px-2 bg-transparent focus-within:bg-red-50/50 focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]">
                        {parseDigits(draft.pengeluaran) > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#DC2626] shrink-0 select-none">
                            Rp
                          </span>
                        )}
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!canEdit}
                          value={formatInputDigits(draft.pengeluaran)}
                          placeholder="—"
                          onChange={(e) => setDraftField(tx.id, 'pengeluaran', e.target.value)}
                          onBlur={() => void commitExtraRowUpdate(tx)}
                          onKeyDown={(e) => handleExtraKeyDown(e, tx)}
                          className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#DC2626] placeholder:text-slate-300 focus:outline-none disabled:text-[#DC2626]/80"
                        />
                      </div>
                    </td>

                    <td className="p-0 border-r border-slate-100">
                      <input
                        type="text"
                        disabled={!canEdit}
                        maxLength={400}
                        value={draft.notes}
                        placeholder="Tambahkan keterangan..."
                        onChange={(e) => setDraftField(tx.id, 'notes', e.target.value)}
                        onBlur={() => void commitExtraRowUpdate(tx)}
                        onKeyDown={(e) => handleExtraKeyDown(e, tx)}
                        className="w-full px-3 py-2.5 bg-transparent text-slate-700 placeholder:text-slate-300 focus:bg-blue-50/60 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0] disabled:text-slate-500"
                      />
                    </td>

                    <td className="px-2 py-2 border-r border-slate-100 whitespace-nowrap overflow-hidden">
                      {isSaving ? (
                        <span className="inline-flex items-center gap-1 text-[#0040C0] font-medium">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Menyimpan...
                        </span>
                      ) : isSaved ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Check className="w-3 h-3" />
                          Tersimpan
                        </span>
                      ) : (
                        <div className="leading-tight min-w-0">
                          <div className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums truncate">
                            {formatTimeOnlyID(tx.updatedAt || tx.createdAt)} WIB
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {tx.updatedByName || tx.createdByName}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="px-2 py-2 text-center whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateStatus(
                                tx.id,
                                tx.status === 'terverifikasi' ? 'tercatat' : 'terverifikasi'
                              )
                            }
                            title={
                              tx.status === 'terverifikasi'
                                ? 'Terverifikasi (klik untuk buka kunci)'
                                : 'Verifikasi & kunci baris'
                            }
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              tx.status === 'terverifikasi'
                                ? 'text-emerald-700 hover:bg-emerald-100'
                                : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-100'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        ) : locked ? (
                          <span
                            className="p-1 text-emerald-700 inline-flex"
                            title="Sudah diverifikasi bagian Finance"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : null}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmResetLabel(null);
                              setConfirmDeleteTx(tx);
                            }}
                            title="Hapus baris"
                            className="p-1 rounded text-slate-400 hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  </Fragment>
                );
              })}

              {/* Inline Add New Row (Dropdown excludes the 6 pinned items and includes Lain-lain) */}
              <tr className="bg-blue-50/40 border-t-2 border-[#0040C0]/25 no-print">
                <td className="px-2.5 py-2.5 text-center font-bold text-[#0040C0] border-r border-slate-200">
                  <Plus className="w-4 h-4 mx-auto" />
                </td>
                <td className="p-0 border-r border-slate-200">
                  <input
                    type="text"
                    maxLength={240}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    placeholder="Tambah baris transaksi lain..."
                    className="w-full px-3 py-2.5 bg-white/85 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0]"
                  />
                </td>
                <td className="p-0 border-r border-slate-200">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-2.5 py-2.5 bg-white/85 text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0] cursor-pointer"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-0 border-r border-slate-200">
                  <div className="flex items-center px-2 bg-white/85 focus-within:bg-white focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#0040C0]">
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 select-none ${
                        parseDigits(newPemasukan) > 0 ? 'text-[#0040C0]' : 'text-slate-300'
                      }`}
                    >
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatInputDigits(newPemasukan)}
                      onChange={(e) => {
                        setNewPemasukan(e.target.value);
                        if (parseDigits(e.target.value) > 0) setNewPengeluaran('');
                      }}
                      onKeyDown={handleNewKeyDown}
                      placeholder="0"
                      className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#0040C0] placeholder:text-slate-300 focus:outline-none"
                    />
                  </div>
                </td>
                <td className="p-0 border-r border-slate-200">
                  <div className="flex items-center px-2 bg-white/85 focus-within:bg-white focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#DC2626]">
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 select-none ${
                        parseDigits(newPengeluaran) > 0 ? 'text-[#DC2626]' : 'text-slate-300'
                      }`}
                    >
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatInputDigits(newPengeluaran)}
                      onChange={(e) => {
                        setNewPengeluaran(e.target.value);
                        if (parseDigits(e.target.value) > 0) setNewPemasukan('');
                      }}
                      onKeyDown={handleNewKeyDown}
                      placeholder="0"
                      className="w-full min-w-0 py-2.5 pl-1 bg-transparent text-right font-mono text-[11px] tabular-nums font-semibold text-[#DC2626] placeholder:text-slate-300 focus:outline-none"
                    />
                  </div>
                </td>
                <td className="p-0 border-r border-slate-200">
                  <input
                    type="text"
                    maxLength={400}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    onKeyDown={handleNewKeyDown}
                    placeholder="Keterangan singkat..."
                    className="w-full px-3 py-2.5 bg-white/85 text-slate-700 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#0040C0]"
                  />
                </td>
                <td className="px-2 py-2 border-r border-slate-200 text-[11px] font-medium text-slate-500 truncate">
                  Kota Palu
                </td>
                <td className="px-1.5 py-1.5 text-center">
                  <button
                    type="button"
                    disabled={addingNew}
                    onClick={() => void handleAddNewRow()}
                    className="w-full py-2 px-1.5 rounded-md bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    {addingNew ? '...' : 'Tambah'}
                  </button>
                </td>
              </tr>
            </tbody>

            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td
                  colSpan={3}
                  className="px-3 py-3 text-right uppercase tracking-wide text-[11px] text-slate-600 border-r border-slate-200 truncate"
                >
                  Total Harian ({formatDateID(selectedDate)})
                </td>
                <td className="px-2 py-3 text-[11px] font-mono tabular-nums text-[#0040C0] border-r border-slate-200 whitespace-nowrap">
                  <div className="flex items-center justify-between gap-1">
                    <span className="shrink-0">Rp</span>
                    <span className="text-right">{totals.pemasukan.toLocaleString('id-ID')}</span>
                  </div>
                </td>
                <td className="px-2 py-3 text-[11px] font-mono tabular-nums text-[#DC2626] border-r border-slate-200 whitespace-nowrap">
                  <div className="flex items-center justify-between gap-1">
                    <span className="shrink-0">Rp</span>
                    <span className="text-right">{totals.pengeluaran.toLocaleString('id-ID')}</span>
                  </div>
                </td>
                <td colSpan={3} className="px-2.5 py-2.5 text-left text-[11px] font-mono tabular-nums whitespace-nowrap">
                  <div className="space-y-0.5 leading-snug">
                    <div>
                      <span className="font-sans font-semibold text-slate-600 mr-1.5">Saldo Tunai:</span>
                      <span className={totals.saldoTunai >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'}>
                        {formatRupiah(totals.saldoTunai)}
                      </span>
                    </div>
                    <div>
                      <span className="font-sans font-semibold text-slate-600 mr-1.5">Saldo Non-Tunai:</span>
                      <span className="text-indigo-900">
                        {formatRupiah(totals.saldoNonTunai)}
                      </span>
                      <span className="font-sans font-normal text-[10px] text-slate-500 ml-1">
                        (Tf + QRIS)
                      </span>
                    </div>
                    <div>
                      <span className="font-sans font-semibold text-amber-800 mr-1.5">Tagihan Corp:</span>
                      <span className="text-amber-700">
                        {formatRupiah(totals.corporateTotal)}
                      </span>
                      <span className="font-sans font-normal text-[10px] text-amber-700/80 ml-1">
                        (Terpisah)
                      </span>
                    </div>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Collaborative Daily Notes / Scratchpad (Excluded from Totals & Recap) */}
      <div className="bg-amber-50/45 border border-amber-200/90 rounded-xl p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <StickyNote className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Catatan / Notes Harian</span>
            </div>
            <p className="text-[11px] text-amber-900/75">
              Hanya sebagai catatan rincian (contoh: beberapa transaksi transfer/QRIS) — tidak masuk ke perhitungan rekapitulasi.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 no-print">
            {noteSaving ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0040C0]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Menyimpan...
              </span>
            ) : noteSaved ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <Check className="w-3 h-3" />
                Tersimpan
              </span>
            ) : dailyNoteMeta?.updatedAt ? (
              <span className="text-[11px] text-amber-900/70 tabular-nums">
                Update {formatTimeOnlyID(dailyNoteMeta.updatedAt)} WIB · {dailyNoteMeta.updatedByName}
              </span>
            ) : null}

            <button
              type="button"
              disabled={noteSaving || !noteDirty}
              onClick={() => void handleSaveDailyNote()}
              className="px-3 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Simpan Notes
            </button>
          </div>
        </div>

        <textarea
          rows={6}
          maxLength={5000}
          value={dailyNoteText}
          onChange={(e) => {
            setDailyNoteText(e.target.value);
            noteDirtyRef.current = true;
            setNoteDirty(true);
            setNoteSaved(false);
          }}
          onBlur={() => void handleSaveDailyNote()}
          placeholder={
            '1. Via TF Rp 90.000\n2. Via TF Rp 87.000\n3. Via QRIS Rp 89.000\n4. Via QRIS Rp 70.000\n5. Pengiriman Corporate Rp 26.000\n6. Pengiriman Corporate Rp 260.000'
          }
          className="w-full rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 resize-y"
        />
      </div>

      {/* TIKI Tagline Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold tracking-tight text-[#002B7F]">#PaketmuDuniaku</span>
        <span className="font-medium text-slate-600">TIKI Lebih Mudah Kirim Paket</span>
      </div>

      {/* Delete / Reset Confirmation Modal */}
      {confirmDeleteTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]">
          <div className="bg-white w-full max-w-md rounded-xl border border-slate-200 shadow-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-2">
              {confirmResetLabel
                ? `Reset Nilai "${confirmResetLabel}"?`
                : 'Hapus Baris Laporan Harian?'}
            </h3>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              {confirmResetLabel ? (
                <>
                  Nilai <span className="font-mono font-semibold text-slate-900">{formatRupiah(confirmDeleteTx.amount)}</span> akan dikosongkan. Baris default <span className="font-semibold text-slate-900">{confirmResetLabel}</span> tetap ter-pin dan siap diisi ulang.
                </>
              ) : (
                <>
                  Hapus <span className="font-semibold text-slate-900">&ldquo;{confirmDeleteTx.description}&rdquo;</span> ({confirmDeleteTx.category}) senilai{' '}
                  <span className="font-mono font-semibold text-slate-900">{formatRupiah(confirmDeleteTx.amount)}</span>? Rekap bulanan, tahunan, dan dashboard akan otomatis diperbarui.
                </>
              )}
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteTx(null);
                  setConfirmResetLabel(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingId === confirmDeleteTx.id}
                onClick={() => void executeDelete()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {deletingId === confirmDeleteTx.id
                  ? 'Memproses...'
                  : confirmResetLabel
                    ? 'Ya, Kosongkan'
                    : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
