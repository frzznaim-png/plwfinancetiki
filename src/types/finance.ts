import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'karyawan';

export type MenuFinanceType = 'pemasukan' | 'pengeluaran' | 'keduanya';

export type TransactionType = 'pemasukan' | 'pengeluaran';

export type PaymentMethod =
  | 'Transfer Bank'
  | 'Tunai / Kas'
  | 'QRIS'
  | 'Giro / Cek'
  | 'Tempo Korporat';

export type TransactionStatus = 'tercatat' | 'terverifikasi' | 'pending';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  branch: string;
  department: string;
  avatarUrl?: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserWithPrivate extends UserProfile {
  email?: string;
}

export interface FinanceMenu {
  id: string;
  name: string;
  slug: string;
  description: string;
  type: MenuFinanceType;
  icon: string;
  color: string;
  order: number;
  isActive: boolean;
  includeInDashboard: boolean;
  categories: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FinancialTransaction {
  id: string;
  menuId: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  year: number;
  month: number; // 1-12
  referenceNo: string;
  category: string;
  description: string;
  amount: number;
  branch: string;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  notes: string;
  companyId?: string;
  resi?: string;
  recipient?: string;
  destination?: string;
  serviceType?: string;
  weightKg?: number;
  pcs?: number;
  grossCost?: number;
  disc5?: number;
  disc10?: number;
  createdBy: string;
  createdByName: string;
  updatedBy?: string;
  updatedByName?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type CorporateDiscRate = 'none' | '5' | '10';

export interface CorporateCompany {
  id: string;
  name: string;
  customerId: string;
  address: string;
  province: string;
  phone: string;
  contractNo: string;
  defaultDiscRate: CorporateDiscRate;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const TIKI_SERVICE_OPTIONS = ['REG', 'ONS', 'SDS', 'ECO', 'TRC', 'HDS'] as const;

export interface AppConfigMeta {
  companyName: string;
  seededMenus: boolean;
  seededDemoData: boolean;
  updatedAt?: Timestamp;
}

export interface DailyNote {
  date: string; // YYYY-MM-DD
  content: string;
  updatedBy: string;
  updatedByName: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_BRANCH = 'Cabang Utama Kota Palu';

export const TIKI_BRANCHES = [DEFAULT_BRANCH] as const;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Transfer Bank',
  'Tunai / Kas',
  'QRIS',
  'Giro / Cek',
  'Tempo Korporat',
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const AVAILABLE_MENU_COLORS = [
  { label: 'Biru TIKI', value: '#0040C0' },
  { label: 'Biru Navy', value: '#1E3A8A' },
  { label: 'Merah TIKI', value: '#DC2626' },
  { label: 'Merah Tua', value: '#991B1B' },
  { label: 'Teal Operasional', value: '#0F766E' },
  { label: 'Hijau Arus Kas', value: '#15803D' },
  { label: 'Amber / Emas', value: '#B45309' },
  { label: 'Slate Korporat', value: '#334155' },
] as const;

export interface PinnedDailyItem {
  key: string;
  label: string;
  category: string;
  defaultType: TransactionType;
  aliases: string[];
}

/**
 * 6 permanent default rows displayed every day at the top of Laporan Keuangan Harian.
 * Karyawan can only edit Pemasukan, Pengeluaran, and Keterangan on these rows.
 */
export const PINNED_DAILY_ITEMS: PinnedDailyItem[] = [
  {
    key: 'modal',
    label: 'MODAL',
    category: 'Modal',
    defaultType: 'pemasukan',
    aliases: ['modal'],
  },
  {
    key: 'tikiku',
    label: 'TIKIKU',
    category: 'Tikiku',
    defaultType: 'pemasukan',
    aliases: ['tikiku', 'pemasukan tikiku'],
  },
  {
    key: 'pengiriman_corporate',
    label: 'PENGIRIMAN CORPORATE',
    category: 'Pengiriman Corporate',
    defaultType: 'pemasukan',
    aliases: ['pengiriman corporate', 'pemasukan pengiriman corporate'],
  },
  {
    key: 'uang_makan',
    label: 'UANG MAKAN',
    category: 'Uang Makan',
    defaultType: 'pengeluaran',
    aliases: ['uang makan'],
  },
  {
    key: 'income_sn',
    label: 'INCOME SN',
    category: 'Income SN',
    defaultType: 'pengeluaran',
    aliases: ['income sn', 'pembayaran income sn'],
  },
  {
    key: 'sedekah',
    label: 'SEDEKAH',
    category: 'Sedekah',
    defaultType: 'pengeluaran',
    aliases: ['sedekah'],
  },
];

/**
 * Dropdown categories for additional (non-pinned) daily rows.
 * The 6 pinned items are intentionally excluded from this dropdown.
 */
export const DAILY_EXTRA_CATEGORIES = [
  'Pengiriman Outgo',
  'Sub Agen',
  'Penerusan Langsung',
  'Bensin',
  'ATK',
  'Lain-lain',
] as const;

export const DAILY_CATEGORY_SORT_ORDER = new Map<string, number>(
  DAILY_EXTRA_CATEGORIES.map((cat, idx) => [cat.toLowerCase(), idx])
);

export function getCategorySortRank(category: string): number {
  const lower = (category || '').trim().toLowerCase();
  if (DAILY_CATEGORY_SORT_ORDER.has(lower)) {
    return DAILY_CATEGORY_SORT_ORDER.get(lower)!;
  }
  // Place unknown custom categories before 'Lain-lain'
  return DAILY_EXTRA_CATEGORIES.length - 1.5;
}

export const PINNED_CATEGORY_ALIASES = new Set<string>(
  PINNED_DAILY_ITEMS.flatMap((item) => [
    item.label.toLowerCase(),
    item.category.toLowerCase(),
    ...item.aliases.map((a) => a.toLowerCase()),
  ])
);

export function normalizeDisplayCategory(raw: string): string {
  const lower = (raw || '').trim().toLowerCase();
  const matched = PINNED_DAILY_ITEMS.find(
    (item) =>
      item.category.toLowerCase() === lower ||
      item.label.toLowerCase() === lower ||
      item.aliases.includes(lower)
  );
  return matched ? matched.category : raw || 'Lain-lain';
}

export const DAILY_ALL_CATEGORIES = [...DAILY_EXTRA_CATEGORIES] as const;

export const DAILY_MENU_ID = 'laporan-harian';

export const EXPENSE_PIE_COLORS = [
  '#DC2626',
  '#0040C0',
  '#0F766E',
  '#D97706',
  '#002B7F',
  '#6D28D9',
  '#991B1B',
  '#475569',
  '#059669',
  '#BE123C',
] as const;
