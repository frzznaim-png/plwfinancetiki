import type {
  FinancialTransaction,
  VaultBucket,
  VaultEntry,
} from '../types/finance';
import {
  formatVaultSourceLabel,
  isMonthlyDirectorTransaction,
  isSedekahExpenseTransaction,
} from '../types/finance';
import { formatDateID, getTodayISO } from './formatters';
import { computeFinancialTotals, isNonCashMethod } from './tikikuBreakdown';

const RESERVED_VAULT_CATEGORY_KEYS = new Set<string>([
  'tunai penjualan',
  'uang setoran',
  'setoran',
  'sedekah',
  'uang sedekah',
  'uang lainnya',
  'lainnya',
  'lain-lain',
]);

export function isReservedVaultCategory(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return !lower || RESERVED_VAULT_CATEGORY_KEYS.has(lower);
}

export function getYesterdayISO(todayIso: string = getTodayISO()): string {
  const [y, m, d] = todayIso.split('-').map(Number);
  if (!y || !m || !d) return todayIso;
  const dt = new Date(y, m - 1, d - 1);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface DisplayVaultRow {
  id: string;
  bucket: VaultBucket;
  category: string;
  direction: 'masuk' | 'keluar';
  amount: number;
  date: string; // YYYY-MM-DD
  year: number;
  month: number;
  description: string;
  notes: string;
  source: 'manual' | 'pinjaman' | 'bayar_pinjaman' | 'setoran_harian' | 'auto_sedekah_harian';
  linkedDebtId?: string;
  linkedPaymentId?: string;
  linkedTxId?: string;
  updatedByName: string;
  updatedAtMs: number;
  updatedTz?: string;
  updatedTzId?: string;
  isVirtual?: boolean;
  rawEntry?: VaultEntry;
}

export interface VaultPocketOption {
  value: string; // e.g., "sedekah", "tunai_penjualan", "lainnya::Titip Uang"
  bucket: VaultBucket;
  category: string;
  label: string;
  balance: number;
}

export interface VaultBalanceSummary {
  totalBalance: number;
  totalIn: number;
  totalOut: number;
  /** Saldo tunai Laporan Harian khusus hari ini saja (belum menjadi Uang Setoran) */
  todayTunaiPenjualan: number;
  /** Tanggal setoran terbaru dari hari kemarin/sebelumnya */
  latestSetoranDate: string | null;
  /** Apakah seluruh baris setoran masuk berasal hanya dari kemarin */
  setoranOnlyFromYesterday: boolean;
  /** Total Uang Setoran (hasil tunai penjualan kemarin & hari sebelumnya + mutasi manual Uang Setoran) */
  uangSetoran: number;
  uangSetoranIn: number;
  uangSetoranOut: number;
  /** Alias yang sama dengan uangSetoran untuk kompatibilitas */
  tunaiPenjualan: number;
  tunaiPenjualanIn: number;
  tunaiPenjualanOut: number;
  sedekah: number;
  sedekahIn: number;
  sedekahOut: number;
  lainnya: number;
  lainnyaIn: number;
  lainnyaOut: number;
  lainnyaByCategory: Record<string, { in: number; out: number; balance: number }>;
  allRows: DisplayVaultRow[];
  pocketOptions: VaultPocketOption[];
}

export function computeTodayCashSales(
  transactions: FinancialTransaction[],
  todayIso: string = getTodayISO()
): number {
  const dailyTxs = transactions.filter(
    (tx) => !isMonthlyDirectorTransaction(tx) && tx.date === todayIso
  );
  if (dailyTxs.length === 0) return 0;
  const totals = computeFinancialTotals(dailyTxs, { includePaidCorporate: true });
  return Math.max(0, Math.round(totals.saldoTunai));
}

export function buildVaultRows(
  entries: VaultEntry[],
  transactions: FinancialTransaction[],
  todayIso: string = getTodayISO()
): DisplayVaultRow[] {
  // Jangan masukkan setoran_harian bertanggal hari ini/ke depan ke Uang Setoran
  // karena uang tunai hari ini belum menjadi Uang Setoran sebelum berganti hari
  // (mencegah hitung ganda dengan kartu Tunai Penjualan hari ini).
  const realRows: DisplayVaultRow[] = entries
    .filter((e) => !(e.source === 'setoran_harian' && e.date && e.date >= todayIso))
    .map((e) => ({
      id: e.id,
      bucket: e.bucket,
      category:
        e.bucket === 'tunai_penjualan'
          ? 'Uang Setoran'
          : e.bucket === 'sedekah'
            ? 'Uang Sedekah'
            : e.category,
      direction: e.direction,
      amount: Math.max(0, Math.round(Number(e.amount || 0))),
      date: e.date,
      year: e.year,
      month: e.month,
      description: e.description,
      notes: e.notes || '',
      source: e.source || 'manual',
      linkedDebtId: e.linkedDebtId,
      linkedPaymentId: e.linkedPaymentId,
      updatedByName: e.updatedByName || e.createdByName || 'Pegawai TIKI',
      updatedAtMs: e.updatedAtMs || e.createdAtMs || 0,
      updatedTz: e.updatedTz,
      updatedTzId: e.updatedTzId,
      isVirtual: false,
      rawEntry: e,
    }));

  // Kumpulkan nominal setoran nyata untuk tanggal sebelum hari ini agar tidak dobel hitung
  const realSetoranByDate = new Map<string, number>();
  for (const e of entries) {
    if (
      e.bucket === 'tunai_penjualan' &&
      e.direction === 'masuk' &&
      e.source === 'setoran_harian' &&
      e.date &&
      e.date < todayIso
    ) {
      const prev = realSetoranByDate.get(e.date) || 0;
      realSetoranByDate.set(e.date, prev + Math.max(0, Math.round(Number(e.amount || 0))));
    }
  }

  // Kelompokkan transaksi harian berdasarkan tanggal
  const dailyByDate = new Map<string, FinancialTransaction[]>();
  const linkedSedekahRows: DisplayVaultRow[] = [];

  for (const tx of transactions) {
    if (isMonthlyDirectorTransaction(tx)) continue;
    const date = tx.date || '';
    if (!date) continue;

    let bucket = dailyByDate.get(date);
    if (!bucket) {
      bucket = [];
      dailyByDate.set(date, bucket);
    }
    bucket.push(tx);

    // Pengeluaran sedekah tunai masuk ke Uang Sedekah di brankas
    if (isSedekahExpenseTransaction(tx) && !isNonCashMethod(tx.paymentMethod)) {
      const amt = Math.max(0, Math.round(Number(tx.amount || 0)));
      if (amt <= 0) continue;
      const [y, m] = date.split('-').map(Number);
      const updatedAtMs =
        (tx.updatedAt && typeof tx.updatedAt.toMillis === 'function'
          ? tx.updatedAt.toMillis()
          : 0) ||
        (tx.createdAt && typeof tx.createdAt.toMillis === 'function'
          ? tx.createdAt.toMillis()
          : 0);
      linkedSedekahRows.push({
        id: `auto_sedekah_${tx.id}`,
        bucket: 'sedekah',
        category: 'Uang Sedekah',
        direction: 'masuk',
        amount: amt,
        date,
        year: Number(tx.year || y || new Date().getFullYear()),
        month: Number(tx.month || m || 1),
        description: tx.description ? `${tx.description}` : 'Sedekah (Laporan Harian)',
        notes: tx.notes || '',
        source: 'auto_sedekah_harian',
        linkedTxId: tx.id,
        updatedByName: tx.updatedByName || tx.createdByName || 'Pegawai TIKI',
        updatedAtMs,
        updatedTz: tx.updatedTz,
        updatedTzId: tx.updatedTzId,
        isVirtual: true,
      });
    }
  }

  // Untuk tanggal yang sudah lewat (date < todayIso), saldo tunai harian berubah menjadi Uang Setoran
  const linkedSetoranRows: DisplayVaultRow[] = [];
  for (const [date, dayTxs] of dailyByDate.entries()) {
    if (!date || date >= todayIso) continue;
    const totals = computeFinancialTotals(dayTxs, { includePaidCorporate: true });
    const saldoTunai = Math.max(0, Math.round(totals.saldoTunai));
    if (saldoTunai <= 0) continue;

    const alreadyRecorded = realSetoranByDate.get(date) || 0;
    const remaining = saldoTunai - alreadyRecorded;
    if (remaining <= 0) continue;

    const [y, m] = date.split('-').map(Number);
    let latestMs = 0;
    let latestName = 'Pegawai TIKI';
    let latestTz: string | undefined;
    let latestTzId: string | undefined;
    for (const tx of dayTxs) {
      const ms =
        (tx.updatedAt && typeof tx.updatedAt.toMillis === 'function'
          ? tx.updatedAt.toMillis()
          : 0) ||
        (tx.createdAt && typeof tx.createdAt.toMillis === 'function'
          ? tx.createdAt.toMillis()
          : 0);
      if (ms >= latestMs) {
        latestMs = ms;
        latestName = tx.updatedByName || tx.createdByName || latestName;
        latestTz = tx.updatedTz;
        latestTzId = tx.updatedTzId;
      }
    }

    linkedSetoranRows.push({
      id: `auto_setoran_${date}`,
      bucket: 'tunai_penjualan',
      category: 'Uang Setoran',
      direction: 'masuk',
      amount: remaining,
      date,
      year: Number(y || new Date().getFullYear()),
      month: Number(m || 1),
      description: `Setoran ${formatDateID(date)}`,
      notes: 'Dari tunai penjualan Laporan Harian',
      source: 'setoran_harian',
      updatedByName: latestName,
      updatedAtMs: latestMs,
      updatedTz: latestTz,
      updatedTzId: latestTzId,
      isVirtual: true,
    });
  }

  return [...realRows, ...linkedSedekahRows, ...linkedSetoranRows].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });
}

export function computeVaultSummary(
  entries: VaultEntry[],
  transactions: FinancialTransaction[],
  customVaultCategories: string[] = [],
  todayIso: string = getTodayISO()
): VaultBalanceSummary {
  const allRows = buildVaultRows(entries, transactions, todayIso);
  const todayTunaiPenjualan = computeTodayCashSales(transactions, todayIso);
  const yesterdayIso = getYesterdayISO(todayIso);

  let uangSetoranIn = 0;
  let uangSetoranOut = 0;
  let sedekahIn = 0;
  let sedekahOut = 0;
  let lainnyaIn = 0;
  let lainnyaOut = 0;
  let latestSetoranDate: string | null = null;
  const setoranInDates = new Set<string>();

  const lainnyaByCategory: Record<string, { in: number; out: number; balance: number }> = {};
  const seenLower = new Map<string, string>();

  for (const rawCat of customVaultCategories) {
    const clean = rawCat.trim();
    if (isReservedVaultCategory(clean)) continue;
    const lower = clean.toLowerCase();
    if (seenLower.has(lower)) continue;
    seenLower.set(lower, clean);
    lainnyaByCategory[clean] = { in: 0, out: 0, balance: 0 };
  }

  for (const row of allRows) {
    const amt = Math.max(0, Math.round(Number(row.amount || 0)));
    if (row.bucket === 'tunai_penjualan') {
      if (row.direction === 'masuk') {
        uangSetoranIn += amt;
        if (row.date) {
          setoranInDates.add(row.date);
          if (!latestSetoranDate || row.date > latestSetoranDate) {
            latestSetoranDate = row.date;
          }
        }
      } else {
        uangSetoranOut += amt;
      }
    } else if (row.bucket === 'sedekah') {
      if (row.direction === 'masuk') sedekahIn += amt;
      else sedekahOut += amt;
    } else {
      if (row.direction === 'masuk') lainnyaIn += amt;
      else lainnyaOut += amt;
      const cat = (row.category || '').trim();
      if (isReservedVaultCategory(cat)) continue;
      const lower = cat.toLowerCase();
      let targetKey = seenLower.get(lower);
      if (!targetKey) {
        targetKey = cat;
        seenLower.set(lower, targetKey);
        lainnyaByCategory[targetKey] = { in: 0, out: 0, balance: 0 };
      }
      if (row.direction === 'masuk') lainnyaByCategory[targetKey].in += amt;
      else lainnyaByCategory[targetKey].out += amt;
      lainnyaByCategory[targetKey].balance =
        lainnyaByCategory[targetKey].in - lainnyaByCategory[targetKey].out;
    }
  }

  const uangSetoran = uangSetoranIn - uangSetoranOut;
  const sedekah = sedekahIn - sedekahOut;
  const lainnya = lainnyaIn - lainnyaOut;
  const totalIn = uangSetoranIn + sedekahIn + lainnyaIn + todayTunaiPenjualan;
  const totalOut = uangSetoranOut + sedekahOut + lainnyaOut;
  const totalBalance = totalIn - totalOut;
  const setoranOnlyFromYesterday =
    setoranInDates.size === 1 && setoranInDates.has(yesterdayIso);

  const pocketOptions: VaultPocketOption[] = [
    {
      value: 'sedekah',
      bucket: 'sedekah',
      category: 'Uang Sedekah',
      label: formatVaultSourceLabel('sedekah', 'Uang Sedekah'),
      balance: sedekah,
    },
    {
      value: 'tunai_penjualan',
      bucket: 'tunai_penjualan',
      category: 'Uang Setoran',
      label: formatVaultSourceLabel('tunai_penjualan', 'Uang Setoran'),
      balance: uangSetoran,
    },
  ];

  const sortedOtherKeys = Object.keys(lainnyaByCategory).sort((a, b) =>
    a.localeCompare(b, 'id')
  );
  for (const key of sortedOtherKeys) {
    pocketOptions.push({
      value: `lainnya::${key}`,
      bucket: 'lainnya',
      category: key,
      label: key,
      balance: lainnyaByCategory[key].balance,
    });
  }

  return {
    totalBalance,
    totalIn,
    totalOut,
    todayTunaiPenjualan,
    latestSetoranDate,
    setoranOnlyFromYesterday,
    uangSetoran,
    uangSetoranIn,
    uangSetoranOut,
    tunaiPenjualan: uangSetoran,
    tunaiPenjualanIn: uangSetoranIn,
    tunaiPenjualanOut: uangSetoranOut,
    sedekah,
    sedekahIn,
    sedekahOut,
    lainnya,
    lainnyaIn,
    lainnyaOut,
    lainnyaByCategory,
    allRows,
    pocketOptions,
  };
}

export function parseVaultPocketValue(val: string): {
  bucket: VaultBucket;
  category: string;
  label: string;
} {
  if (val === 'sedekah') {
    return { bucket: 'sedekah', category: 'Uang Sedekah', label: 'Uang Sedekah' };
  }
  if (val === 'tunai_penjualan') {
    return {
      bucket: 'tunai_penjualan',
      category: 'Uang Setoran',
      label: 'Uang Setoran',
    };
  }
  if (val.startsWith('lainnya::')) {
    const cat = val.slice('lainnya::'.length).trim();
    return { bucket: 'lainnya', category: cat, label: cat };
  }
  return { bucket: 'lainnya', category: '', label: '' };
}

export function computeDailyCashSalesSummary(
  dateIso: string,
  transactions: FinancialTransaction[],
  entries: VaultEntry[]
): {
  tunaiIn: number;
  tunaiOut: number;
  saldoTunai: number;
  alreadyDeposited: number;
  remainingToDeposit: number;
} {
  const dailyTxs = transactions.filter(
    (tx) => !isMonthlyDirectorTransaction(tx) && tx.date === dateIso
  );
  const totals = computeFinancialTotals(dailyTxs, { includePaidCorporate: true });
  const alreadyDeposited = entries
    .filter(
      (e) =>
        e.bucket === 'tunai_penjualan' &&
        e.direction === 'masuk' &&
        e.source === 'setoran_harian' &&
        e.date === dateIso
    )
    .reduce((sum, e) => sum + Math.max(0, Math.round(Number(e.amount || 0))), 0);
  const remainingToDeposit = Math.max(0, totals.saldoTunai - alreadyDeposited);
  return {
    tunaiIn: totals.tunaiIn,
    tunaiOut: totals.tunaiOut,
    saldoTunai: totals.saldoTunai,
    alreadyDeposited,
    remainingToDeposit,
  };
}
