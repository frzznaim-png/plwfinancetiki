import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AppConfigMeta,
  AppSessionUser,
  CorporateCompany,
  CorporateDiscRate,
  DebtPaymentRecord,
  DebtRecord,
  DebtScope,
  DebtStatus,
  FinanceMenu,
  FinancialTransaction,
  LockableMenuRoute,
  MenuFinanceType,
  PaymentMethod,
  TransactionStatus,
  TransactionType,
  TrashItem,
  TrashSourceMenu,
  UserProfile,
  UserRole,
  UserWithPrivate,
  VaultBucket,
  VaultDirection,
  VaultEntry,
  VaultEntrySource,
} from '../types/finance';
import {
  DEBT_DAILY_TX_PREFIX,
  DEBT_KHUSUS_TX_PREFIX,
  DAILY_MENU_ID,
  computeDebtStatus,
  getDebtPaidAmount,
  getDebtPayments,
  getDebtRemainingAmount,
  isMonthlyDirectorTransaction,
} from '../types/finance';
import {
  buildSampleTikiTransactions,
  DAILY_MENU_DEFINITION,
  DEFAULT_TIKI_MENUS,
} from '../data/seedData';
import {
  getLocalTimeZoneId,
  getLocalTimezoneLabel,
  sanitizeId,
  slugify,
} from './formatters';
import { encodeCorpExtraNotes } from './corpExtra';

const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  'Transfer Bank',
  'Tunai / Kas',
  'QRIS',
  'Giro / Cek',
  'Tempo Korporat',
  'COD (Bayar di Tujuan)',
];

function safePaymentMethod(raw?: string): PaymentMethod {
  return ALLOWED_PAYMENT_METHODS.includes(raw as PaymentMethod)
    ? (raw as PaymentMethod)
    : 'Tunai / Kas';
}

function getTzFields(): { updatedTz: string; updatedTzId: string } {
  return {
    updatedTz: getLocalTimezoneLabel().slice(0, 20),
    updatedTzId: getLocalTimeZoneId().slice(0, 64),
  };
}

function toEpochMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === 'object' && 'toMillis' in raw) {
    const fn = (raw as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(raw);
  }
  if (raw && typeof raw === 'object' && 'seconds' in raw) {
    const sec = Number((raw as { seconds?: unknown }).seconds);
    if (Number.isFinite(sec)) return sec * 1000;
  }
  return Date.now();
}

export interface MenuInputPayload {
  name: string;
  description: string;
  type: MenuFinanceType;
  icon: string;
  color: string;
  order: number;
  isActive: boolean;
  includeInDashboard: boolean;
  categories: string[];
}

export interface TransactionInputPayload {
  menuId: string;
  type: TransactionType;
  date: string;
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
  refNo?: string;
  puNo?: string;
  recipient?: string;
  destination?: string;
  serviceType?: string;
  weightKg?: number;
  pcs?: number;
  grossCost?: number;
  surcharge?: number;
  packing?: number;
  insurance?: number;
  disc5?: number;
  disc10?: number;
}

export interface CorporateCompanyPayload {
  name: string;
  customerId: string;
  address: string;
  province: string;
  phone: string;
  contractNo: string;
  defaultDiscRate: CorporateDiscRate;
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'permission-denied') return true;
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('missing or insufficient permissions') || msg.toLowerCase().includes('permission-denied');
}

function buildOptionalCorpFields(payload: TransactionInputPayload): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (payload.companyId !== undefined) {
    const raw = payload.companyId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    if (raw) {
      out.companyId = raw;
    }
  }
  if (payload.resi !== undefined) {
    const v = payload.resi.trim().slice(0, 60);
    if (v) out.resi = v;
  }
  if (payload.recipient !== undefined) {
    const v = payload.recipient.trim().slice(0, 160);
    if (v) out.recipient = v;
  }
  if (payload.destination !== undefined) {
    const v = payload.destination.trim().toUpperCase().slice(0, 40);
    if (v) out.destination = v;
  }
  if (payload.serviceType !== undefined) {
    const v = payload.serviceType.trim().toUpperCase().slice(0, 30);
    if (v) out.serviceType = v;
  }
  if (payload.weightKg !== undefined && Number.isFinite(payload.weightKg)) {
    out.weightKg = Math.max(0, Math.min(100000, Number(payload.weightKg)));
  }
  if (payload.pcs !== undefined && Number.isFinite(payload.pcs)) {
    out.pcs = Math.max(0, Math.min(100000, Math.round(payload.pcs)));
  }
  if (payload.grossCost !== undefined && Number.isFinite(payload.grossCost)) {
    out.grossCost = Math.max(0, Math.min(999_999_999_999, Math.round(payload.grossCost)));
  }
  if (payload.disc5 !== undefined && Number.isFinite(payload.disc5)) {
    out.disc5 = Math.max(0, Math.min(999_999_999_999, Math.round(payload.disc5)));
  }
  if (payload.disc10 !== undefined && Number.isFinite(payload.disc10)) {
    out.disc10 = Math.max(0, Math.min(999_999_999_999, Math.round(payload.disc10)));
  }
  // refNo, puNo, surcharge, packing, insurance are encoded inside `notes` via
  // encodeCorpExtraNotes() and decoded by extractCorpExtra() everywhere, so we do NOT
  // emit them as top-level Firestore keys (keeps Corporate & COD compatible with both
  // latest and older published firestore.rules).
  return out;
}

export async function getAppConfigMeta(): Promise<AppConfigMeta | null> {
  const path = 'appConfig/meta';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'meta'));
    return snap.exists() ? (snap.data() as AppConfigMeta) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureDefaultMenusForAdmin(adminUid: string): Promise<boolean> {
  const metaRef = doc(db, 'appConfig', 'meta');
  try {
    const dailyRef = doc(db, 'menus', DAILY_MENU_DEFINITION.id);
    const [metaSnap, dailySnap] = await Promise.all([getDoc(metaRef), getDoc(dailyRef)]);

    // Always guarantee the primary "Laporan Keuangan Harian" menu exists even on previously seeded DBs
    if (!dailySnap.exists()) {
      await setDoc(dailyRef, {
        ...DAILY_MENU_DEFINITION,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (metaSnap.exists() && metaSnap.data().seededMenus === true) {
      return !dailySnap.exists();
    }
    const existingMenus = await getDocs(query(collection(db, 'menus'), limit(1)));
    const batch = writeBatch(db);
    if (existingMenus.empty) {
      for (const menu of DEFAULT_TIKI_MENUS) {
        batch.set(doc(db, 'menus', menu.id), {
          id: menu.id,
          name: menu.name,
          slug: menu.slug,
          description: menu.description,
          type: menu.type,
          icon: menu.icon,
          color: menu.color,
          order: menu.order,
          isActive: menu.isActive,
          includeInDashboard: menu.includeInDashboard,
          categories: menu.categories.slice(0, 25),
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.set(
      metaRef,
      {
        companyName: 'PT. TIKI IRHANA BERKAH',
        seededMenus: true,
        seededDemoData: metaSnap.exists() ? Boolean(metaSnap.data().seededDemoData) : false,
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appConfig/meta');
  }
}

export async function seedSampleTransactionsOnce(
  adminUid: string,
  adminName: string,
  year: number
): Promise<number> {
  const metaRef = doc(db, 'appConfig', 'meta');
  try {
    // Ensure default menus exist before referencing them
    await ensureDefaultMenusForAdmin(adminUid);

    const drafts = buildSampleTikiTransactions(year);
    const batch = writeBatch(db);
    for (const draft of drafts) {
      const txRef = doc(db, 'transactions', draft.id);
      batch.set(txRef, {
        id: draft.id,
        menuId: draft.menuId,
        type: draft.type,
        date: draft.date,
        year: draft.year,
        month: draft.month,
        referenceNo: draft.referenceNo,
        category: draft.category,
        description: draft.description,
        amount: draft.amount,
        branch: draft.branch,
        paymentMethod: draft.paymentMethod,
        status: draft.status,
        notes: draft.notes,
        createdBy: adminUid,
        createdByName: adminName.slice(0, 100),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(metaRef, {
      seededDemoData: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return drafts.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'transactions');
  }
}

export async function createMenu(payload: MenuInputPayload, createdByUid: string): Promise<string> {
  const slug = slugify(payload.name) || `menu-${Date.now()}`;
  const id = sanitizeId(`${slug}-${Date.now().toString(36)}`);
  const cleanCategories = payload.categories
    .map((c) => c.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 25);

  const path = `menus/${id}`;
  try {
    await setDoc(doc(db, 'menus', id), {
      id,
      name: payload.name.trim().slice(0, 60),
      slug: slug.slice(0, 60),
      description: payload.description.trim().slice(0, 220),
      type: payload.type,
      icon: payload.icon.slice(0, 40),
      color: /^#[0-9A-Fa-f]{6}$/.test(payload.color) ? payload.color : '#0040C0',
      order: Math.max(0, Math.min(999, Math.round(payload.order))),
      isActive: payload.isActive,
      includeInDashboard: payload.includeInDashboard,
      categories: cleanCategories,
      createdBy: createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMenu(menuId: string, payload: MenuInputPayload): Promise<void> {
  const slug = slugify(payload.name) || menuId;
  const cleanCategories = payload.categories
    .map((c) => c.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 25);

  const path = `menus/${menuId}`;
  try {
    await updateDoc(doc(db, 'menus', menuId), {
      name: payload.name.trim().slice(0, 60),
      slug: slug.slice(0, 60),
      description: payload.description.trim().slice(0, 220),
      type: payload.type,
      icon: payload.icon.slice(0, 40),
      color: /^#[0-9A-Fa-f]{6}$/.test(payload.color) ? payload.color : '#0040C0',
      order: Math.max(0, Math.min(999, Math.round(payload.order))),
      isActive: payload.isActive,
      includeInDashboard: payload.includeInDashboard,
      categories: cleanCategories,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMenu(menuId: string): Promise<void> {
  const path = `menus/${menuId}`;
  try {
    await deleteDoc(doc(db, 'menus', menuId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTransaction(
  payload: TransactionInputPayload,
  userUid: string,
  userName: string,
  isAdmin: boolean,
  customId?: string
): Promise<string> {
  const [y, m] = payload.date.split('-').map(Number);
  const id = sanitizeId(
    customId || `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const status: TransactionStatus = isAdmin
    ? payload.status
    : payload.status === 'terverifikasi'
      ? 'tercatat'
      : payload.status;

  const corpFields = buildOptionalCorpFields(payload);
  const packedNotes = encodeCorpExtraNotes(payload.notes, {
    refNo: payload.refNo,
    puNo: payload.puNo,
    surcharge: payload.surcharge,
    packing: payload.packing,
    insurance: payload.insurance,
  });
  const actorUid = auth.currentUser?.uid || userUid;
  const path = `transactions/${id}`;
  const pm = safePaymentMethod(payload.paymentMethod);
  const basePayload = {
    id,
    menuId: payload.menuId,
    type: payload.type,
    date: payload.date,
    year: y,
    month: m,
    referenceNo: payload.referenceNo.trim().slice(0, 60),
    category: payload.category.trim().slice(0, 80),
    description: payload.description.trim().slice(0, 240),
    amount: Math.max(1, Math.min(999_999_999_999, Math.round(payload.amount))),
    branch: (payload.branch.trim() || 'Agen Utama Kota Palu').slice(0, 80),
    paymentMethod: pm,
    status,
    notes: packedNotes,
    createdBy: actorUid,
    createdByName: (userName || 'Karyawan TIKI').trim().slice(0, 100),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const docPayload = {
    ...basePayload,
    ...corpFields,
    updatedBy: actorUid,
    updatedByName: (userName || 'Karyawan TIKI').trim().slice(0, 100),
    ...getTzFields(),
  };
  try {
    await setDoc(doc(db, 'transactions', id), docPayload);
    return id;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const safeStatus: TransactionStatus =
        docPayload.status === 'terverifikasi' ? 'tercatat' : docPayload.status;
      const fallbackPm: PaymentMethod =
        pm === 'COD (Bayar di Tujuan)' || pm === 'Tempo Korporat' ? 'Tunai / Kas' : pm;

      const candidates: Array<Record<string, unknown>> = [
        // 1. Strip tz fields & downgrade terverifikasi if needed (keeps all corporate fields & paymentMethod)
        { ...basePayload, ...corpFields, status: safeStatus },
        // 2. Same as #1, fallback paymentMethod to Tunai / Kas (piutang remains excluded by category + pending status)
        { ...basePayload, ...corpFields, status: safeStatus, paymentMethod: fallbackPm },
        // 3. Minimal payload without optional corporate metadata (full compatibility with legacy rules)
        { ...basePayload, status: safeStatus, paymentMethod: fallbackPm },
      ];

      let lastErr: unknown = error;
      for (const candidate of candidates) {
        try {
          await setDoc(doc(db, 'transactions', id), candidate);
          return id;
        } catch (retryErr) {
          lastErr = retryErr;
        }
      }
      handleFirestoreError(lastErr, OperationType.CREATE, path);
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  txId: string,
  payload: TransactionInputPayload,
  isAdmin: boolean,
  editorUid?: string,
  editorName?: string
): Promise<void> {
  const [y, m] = payload.date.split('-').map(Number);
  const path = `transactions/${txId}`;
  const actorUid = auth.currentUser?.uid || editorUid;
  const auditFields =
    actorUid
      ? {
          updatedBy: actorUid,
          updatedByName: (editorName || 'Pegawai TIKI').trim().slice(0, 100),
        }
      : {};
  const corpFields = buildOptionalCorpFields(payload);
  const packedNotes = encodeCorpExtraNotes(payload.notes, {
    refNo: payload.refNo,
    puNo: payload.puNo,
    surcharge: payload.surcharge,
    packing: payload.packing,
    insurance: payload.insurance,
  });
  const pm = safePaymentMethod(payload.paymentMethod);
  const coreUpdateBody = {
    type: payload.type,
    date: payload.date,
    year: y,
    month: m,
    referenceNo: payload.referenceNo.trim().slice(0, 60),
    category: payload.category.trim().slice(0, 80),
    description: payload.description.trim().slice(0, 240),
    amount: Math.max(1, Math.min(999_999_999_999, Math.round(payload.amount))),
    branch: (payload.branch.trim() || 'Agen Utama Kota Palu').slice(0, 80),
    paymentMethod: pm,
    status: (payload.status === 'terverifikasi' ? 'tercatat' : payload.status) as TransactionStatus,
    notes: packedNotes,
    updatedAt: serverTimestamp(),
  };
  const staffUpdateBody = {
    ...coreUpdateBody,
    ...corpFields,
    ...auditFields,
    ...getTzFields(),
  };
  const updateBody = isAdmin
    ? {
        menuId: payload.menuId,
        ...staffUpdateBody,
        status: payload.status,
      }
    : staffUpdateBody;
  try {
    await updateDoc(doc(db, 'transactions', txId), updateBody);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const fallbackPm: PaymentMethod =
        pm === 'COD (Bayar di Tujuan)' || pm === 'Tempo Korporat' ? 'Tunai / Kas' : pm;
      const candidates: Array<Record<string, unknown>> = [
        { ...coreUpdateBody, ...corpFields },
        { ...coreUpdateBody, ...corpFields, paymentMethod: fallbackPm },
        { ...coreUpdateBody, paymentMethod: fallbackPm },
      ];
      let lastErr: unknown = error;
      for (const candidate of candidates) {
        try {
          await updateDoc(doc(db, 'transactions', txId), candidate);
          return;
        } catch (retryErr) {
          lastErr = retryErr;
        }
      }
      handleFirestoreError(lastErr, OperationType.UPDATE, path);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTransactionStatus(
  txId: string,
  status: TransactionStatus,
  editorUid?: string,
  editorName?: string,
  paymentMethod?: PaymentMethod
): Promise<void> {
  const path = `transactions/${txId}`;
  const safePm = paymentMethod ? safePaymentMethod(paymentMethod) : undefined;
  const body = {
    status,
    ...(safePm ? { paymentMethod: safePm } : {}),
    ...(editorUid
      ? {
          updatedBy: editorUid,
          updatedByName: (editorName || 'Admin Finance').trim().slice(0, 100),
        }
      : {}),
    ...getTzFields(),
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'transactions', txId), body);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      if (safePm === 'COD (Bayar di Tujuan)') {
        try {
          await updateDoc(doc(db, 'transactions', txId), {
            ...body,
            paymentMethod: 'Tunai / Kas' as PaymentMethod,
          });
          return;
        } catch {
          // Fall through to clearer error below
        }
      }
      if (status === 'terverifikasi') {
        throw new Error(
          'Akun Google yang sedang terhubung belum memiliki izin Admin Cloud Firestore untuk memverifikasi/melunasi transaksi. Hubungkan akun Google Admin atau minta Admin memberikan akses Admin Cloud.'
        );
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(txId: string): Promise<void> {
  const path = `transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserWithPrivate[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const users: UserWithPrivate[] = [];
    for (const d of snap.docs) {
      const profile = d.data() as UserProfile;
      let email = '';
      try {
        const privSnap = await getDoc(doc(db, 'users', profile.uid, 'private', 'info'));
        if (privSnap.exists()) {
          email = String(privSnap.data().email || '');
        }
      } catch {
        // Ignore single private doc read errors
      }
      users.push({ ...profile, email });
    }
    return users.sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByAdmin(
  targetUid: string,
  newRole: UserRole,
  grantedByUid: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUid), {
    role: newRole,
    updatedAt: serverTimestamp(),
  });
  const adminRef = doc(db, 'admins', targetUid);
  if (newRole === 'admin') {
    batch.set(adminRef, {
      uid: targetUid,
      grantedBy: grantedByUid,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.delete(adminRef);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${targetUid}`);
  }
}

export async function updateUserDetailsByAdmin(
  targetUid: string,
  updates: { branch: string; department: string; isActive: boolean }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      branch: updates.branch.trim().slice(0, 80),
      department: updates.department.trim().slice(0, 80),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveDailyNote(
  dateISO: string,
  content: string,
  editorUid: string,
  editorName: string
): Promise<void> {
  const path = `dailyNotes/${dateISO}`;
  try {
    await setDoc(doc(db, 'dailyNotes', dateISO), {
      date: dateISO,
      content: content.slice(0, 5000),
      updatedBy: editorUid,
      updatedByName: (editorName || 'Pegawai TIKI').trim().slice(0, 100),
      ...getTzFields(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCorporateCompany(
  payload: CorporateCompanyPayload,
  createdByUid: string
): Promise<CorporateCompany> {
  const cleanName = payload.name.trim().slice(0, 160);
  const slug = slugify(cleanName).slice(0, 48) || 'company';
  const id = sanitizeId(`corp_${slug}_${Date.now().toString(36)}`);
  const path = `corporateCompanies/${id}`;
  const actorUid = auth.currentUser?.uid || createdByUid;
  const docData = {
    id,
    name: cleanName,
    customerId: payload.customerId.trim().slice(0, 60),
    address: payload.address.trim().slice(0, 240),
    province: (payload.province.trim() || 'SULAWESI TENGAH').slice(0, 80),
    phone: (payload.phone.trim() || '-').slice(0, 40),
    contractNo: (payload.contractNo.trim() || '-').slice(0, 80),
    defaultDiscRate: payload.defaultDiscRate,
    createdBy: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'corporateCompanies', id), docData);
    return {
      id,
      name: docData.name,
      customerId: docData.customerId,
      address: docData.address,
      province: docData.province,
      phone: docData.phone,
      contractNo: docData.contractNo,
      defaultDiscRate: docData.defaultDiscRate,
      createdBy: actorUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCorporateCompany(
  companyId: string,
  payload: CorporateCompanyPayload
): Promise<void> {
  const path = `corporateCompanies/${companyId}`;
  try {
    await updateDoc(doc(db, 'corporateCompanies', companyId), {
      name: payload.name.trim().slice(0, 160),
      customerId: payload.customerId.trim().slice(0, 60),
      address: payload.address.trim().slice(0, 240),
      province: (payload.province.trim() || 'SULAWESI TENGAH').slice(0, 80),
      phone: (payload.phone.trim() || '-').slice(0, 40),
      contractNo: (payload.contractNo.trim() || '-').slice(0, 80),
      defaultDiscRate: payload.defaultDiscRate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCorporateCompany(companyId: string): Promise<void> {
  const path = `corporateCompanies/${companyId}`;
  try {
    await deleteDoc(doc(db, 'corporateCompanies', companyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SharedListsData {
  customDailyCategories: string[];
  customKhususCategories: string[];
  customSubAgens: string[];
  customVaultCategories: string[];
}

async function readSharedLists(
  listsRef: ReturnType<typeof doc>
): Promise<{ exists: boolean; data: SharedListsData }> {
  const snap = await getDoc(listsRef);
  if (!snap.exists()) {
    return {
      exists: false,
      data: {
        customDailyCategories: [],
        customKhususCategories: [],
        customSubAgens: [],
        customVaultCategories: [],
      },
    };
  }
  const raw = snap.data() as Record<string, unknown>;
  return {
    exists: true,
    data: {
      customDailyCategories: Array.isArray(raw.customDailyCategories)
        ? raw.customDailyCategories.filter((c): c is string => typeof c === 'string')
        : [],
      customKhususCategories: Array.isArray(raw.customKhususCategories)
        ? raw.customKhususCategories.filter((c): c is string => typeof c === 'string')
        : [],
      customSubAgens: Array.isArray(raw.customSubAgens)
        ? raw.customSubAgens.filter((s): s is string => typeof s === 'string')
        : [],
      customVaultCategories: Array.isArray(raw.customVaultCategories)
        ? raw.customVaultCategories.filter((c): c is string => typeof c === 'string')
        : [],
    },
  };
}

export async function addCustomCategoryInFirestore(
  scope: 'daily' | 'khusus',
  name: string,
  userUid: string
): Promise<string[]> {
  const clean = name.trim().slice(0, 60);
  if (!clean) throw new Error('Nama kategori tidak boleh kosong.');
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const key = scope === 'khusus' ? 'customKhususCategories' : 'customDailyCategories';
    const current = data[key];
    const alreadyExists = current.some((c) => c.toLowerCase() === clean.toLowerCase());
    const nextList = alreadyExists ? current : [...current, clean].slice(0, 50);
    const payload: Record<string, unknown> = {
      customDailyCategories: scope === 'daily' ? nextList : data.customDailyCategories,
      customKhususCategories: scope === 'khusus' ? nextList : data.customKhususCategories,
      customSubAgens: data.customSubAgens,
      ...(data.customVaultCategories.length > 0
        ? { customVaultCategories: data.customVaultCategories }
        : {}),
      updatedBy: userUid,
      updatedAt: serverTimestamp(),
    };
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomCategoryInFirestore(
  scope: 'daily' | 'khusus',
  name: string,
  userUid: string
): Promise<string[]> {
  const clean = name.trim();
  if (!clean) throw new Error('Nama kategori tidak boleh kosong.');
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const key = scope === 'khusus' ? 'customKhususCategories' : 'customDailyCategories';
    const nextList = data[key].filter((c) => c.trim().toLowerCase() !== clean.toLowerCase());
    if (exists) {
      await updateDoc(ref, {
        customDailyCategories: scope === 'daily' ? nextList : data.customDailyCategories,
        customKhususCategories: scope === 'khusus' ? nextList : data.customKhususCategories,
        customSubAgens: data.customSubAgens,
        ...(data.customVaultCategories.length > 0
          ? { customVaultCategories: data.customVaultCategories }
          : {}),
        updatedBy: userUid,
        updatedAt: serverTimestamp(),
      });
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCustomSubAgenInFirestore(
  name: string,
  userUid: string
): Promise<string[]> {
  const clean = name.trim().slice(0, 60);
  if (!clean) throw new Error('Nama Sub Agen tidak boleh kosong.');
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const alreadyExists = data.customSubAgens.some(
      (s) => s.toLowerCase() === clean.toLowerCase()
    );
    const nextList = alreadyExists
      ? data.customSubAgens
      : [...data.customSubAgens, clean].slice(0, 50);
    const payload: Record<string, unknown> = {
      customDailyCategories: data.customDailyCategories,
      customKhususCategories: data.customKhususCategories,
      customSubAgens: nextList,
      ...(data.customVaultCategories.length > 0
        ? { customVaultCategories: data.customVaultCategories }
        : {}),
      updatedBy: userUid,
      updatedAt: serverTimestamp(),
    };
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomSubAgenInFirestore(
  name: string,
  userUid: string
): Promise<string[]> {
  const target = name.trim().toLowerCase();
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const nextList = data.customSubAgens.filter((s) => s.toLowerCase() !== target);
    const payload: Record<string, unknown> = {
      customDailyCategories: data.customDailyCategories,
      customKhususCategories: data.customKhususCategories,
      customSubAgens: nextList,
      ...(data.customVaultCategories.length > 0
        ? { customVaultCategories: data.customVaultCategories }
        : {}),
      updatedBy: userUid,
      updatedAt: serverTimestamp(),
    };
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCustomVaultCategoryInFirestore(
  name: string,
  userUid: string
): Promise<string[]> {
  const clean = name.trim().slice(0, 60);
  if (!clean) throw new Error('Nama kategori brankas tidak boleh kosong.');
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const alreadyExists = data.customVaultCategories.some(
      (c) => c.toLowerCase() === clean.toLowerCase()
    );
    const nextList = alreadyExists
      ? data.customVaultCategories
      : [...data.customVaultCategories, clean].slice(0, 50);
    const payload = {
      customDailyCategories: data.customDailyCategories,
      customKhususCategories: data.customKhususCategories,
      customSubAgens: data.customSubAgens,
      customVaultCategories: nextList,
      updatedBy: userUid,
      updatedAt: serverTimestamp(),
    };
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomVaultCategoryInFirestore(
  name: string,
  userUid: string
): Promise<string[]> {
  const target = name.trim().toLowerCase();
  const path = 'sharedMeta/lists';
  const ref = doc(db, 'sharedMeta', 'lists');
  try {
    const { exists, data } = await readSharedLists(ref);
    const nextList = data.customVaultCategories.filter((c) => c.toLowerCase() !== target);
    const payload = {
      customDailyCategories: data.customDailyCategories,
      customKhususCategories: data.customKhususCategories,
      customSubAgens: data.customSubAgens,
      customVaultCategories: nextList,
      updatedBy: userUid,
      updatedAt: serverTimestamp(),
    };
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function hydrateFirestoreVaultEntry(id: string, raw: Record<string, unknown>): VaultEntry {
  const bucketRaw = String(raw.bucket || 'lainnya');
  const bucket: VaultBucket =
    bucketRaw === 'tunai_penjualan' || bucketRaw === 'sedekah' ? bucketRaw : 'lainnya';
  const direction: VaultDirection = raw.direction === 'keluar' ? 'keluar' : 'masuk';
  const sourceRaw = String(raw.source || 'manual');
  const source: VaultEntrySource =
    sourceRaw === 'pinjaman' || sourceRaw === 'bayar_pinjaman' || sourceRaw === 'setoran_harian'
      ? sourceRaw
      : 'manual';
  const date = String(raw.date || '');
  const parts = date.split('-').map(Number);
  return {
    id: String(raw.id || id),
    bucket,
    category: String(raw.category || ''),
    direction,
    amount: Math.max(0, Math.round(Number(raw.amount || 0))),
    date,
    year: Number(raw.year || parts[0] || new Date().getFullYear()),
    month: Number(raw.month || parts[1] || 1),
    description: String(raw.description || ''),
    notes: String(raw.notes || ''),
    source,
    linkedDebtId:
      typeof raw.linkedDebtId === 'string' && raw.linkedDebtId ? raw.linkedDebtId : undefined,
    linkedPaymentId:
      typeof raw.linkedPaymentId === 'string' && raw.linkedPaymentId
        ? raw.linkedPaymentId
        : undefined,
    createdBy: String(raw.createdBy || ''),
    createdByName: String(raw.createdByName || ''),
    createdAtMs: toEpochMs(raw.createdAt),
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedByName: typeof raw.updatedByName === 'string' ? raw.updatedByName : undefined,
    updatedAtMs: toEpochMs(raw.updatedAt),
    updatedTz: typeof raw.updatedTz === 'string' ? raw.updatedTz : undefined,
    updatedTzId: typeof raw.updatedTzId === 'string' ? raw.updatedTzId : undefined,
  };
}

export interface CreateVaultEntryFirestorePayload {
  bucket: VaultBucket;
  category?: string;
  direction: VaultDirection;
  amount: number;
  date: string;
  description: string;
  notes?: string;
  source?: VaultEntrySource;
  linkedDebtId?: string;
  linkedPaymentId?: string;
}

export async function createVaultEntryInFirestore(
  payload: CreateVaultEntryFirestorePayload,
  userUid: string,
  userName: string
): Promise<VaultEntry> {
  const bucket: VaultBucket =
    payload.bucket === 'tunai_penjualan' || payload.bucket === 'sedekah'
      ? payload.bucket
      : 'lainnya';
  const defaultCat =
    bucket === 'tunai_penjualan'
      ? 'Tunai Penjualan'
      : bucket === 'sedekah'
        ? 'Sedekah'
        : 'Uang Lainnya';
  const category = (payload.category || defaultCat).trim().slice(0, 60) || defaultCat;
  const direction: VaultDirection = payload.direction === 'keluar' ? 'keluar' : 'masuk';
  const amount = Math.max(1, Math.min(999_999_999_999, Math.round(payload.amount)));
  const date = payload.date;
  const [y, m] = date.split('-').map(Number);
  const description = (payload.description || '').trim().slice(0, 240) || category;
  const notes = (payload.notes || '').trim().slice(0, 300);
  const source: VaultEntrySource = payload.source || 'manual';
  const id = sanitizeId(`vault_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const docData: Record<string, unknown> = {
    id,
    bucket,
    category,
    direction,
    amount,
    date,
    year: y,
    month: m,
    description,
    notes,
    source,
    ...(payload.linkedDebtId ? { linkedDebtId: payload.linkedDebtId } : {}),
    ...(payload.linkedPaymentId ? { linkedPaymentId: payload.linkedPaymentId } : {}),
    createdBy: userUid,
    createdByName: safeName,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'vaultEntries', id), docData);
    return {
      id,
      bucket,
      category,
      direction,
      amount,
      date,
      year: y,
      month: m,
      description,
      notes,
      source,
      linkedDebtId: payload.linkedDebtId,
      linkedPaymentId: payload.linkedPaymentId,
      createdBy: userUid,
      createdByName: safeName,
      createdAtMs: Date.now(),
      updatedBy: userUid,
      updatedByName: safeName,
      updatedAtMs: Date.now(),
      ...tz,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vaultEntries/${id}`);
  }
}

export async function updateVaultEntryInFirestore(
  id: string,
  payload: Partial<CreateVaultEntryFirestorePayload>,
  userUid: string,
  userName: string
): Promise<void> {
  const safeId = sanitizeId(id);
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const updates: Record<string, unknown> = {
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    updatedAt: serverTimestamp(),
  };
  if (payload.bucket) {
    updates.bucket =
      payload.bucket === 'tunai_penjualan' || payload.bucket === 'sedekah'
        ? payload.bucket
        : 'lainnya';
  }
  if (payload.category !== undefined) {
    updates.category = payload.category.trim().slice(0, 60) || 'Uang Lainnya';
  }
  if (payload.direction) {
    updates.direction = payload.direction === 'keluar' ? 'keluar' : 'masuk';
  }
  if (payload.amount !== undefined) {
    updates.amount = Math.max(1, Math.min(999_999_999_999, Math.round(payload.amount)));
  }
  if (payload.date) {
    const [y, m] = payload.date.split('-').map(Number);
    updates.date = payload.date;
    updates.year = y;
    updates.month = m;
  }
  if (payload.description !== undefined) {
    updates.description = payload.description.trim().slice(0, 240);
  }
  if (payload.notes !== undefined) {
    updates.notes = payload.notes.trim().slice(0, 300);
  }
  try {
    await updateDoc(doc(db, 'vaultEntries', safeId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vaultEntries/${safeId}`);
  }
}

export async function deleteVaultEntryInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'vaultEntries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vaultEntries/${safeId}`);
  }
}

export async function deleteVaultEntriesByDebtInFirestore(
  debtId: string,
  paymentId?: string
): Promise<string[]> {
  try {
    const q = query(collection(db, 'vaultEntries'), where('linkedDebtId', '==', debtId));
    const snap = await getDocs(q);
    const removed: string[] = [];
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      if (paymentId) {
        if (data.linkedPaymentId === paymentId) {
          batch.delete(d.ref);
          removed.push(d.id);
        }
      } else {
        batch.delete(d.ref);
        removed.push(d.id);
      }
    });
    if (removed.length > 0) {
      await batch.commit();
    }
    return removed;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vaultEntries[debt:${debtId}]`);
  }
}

export function hydrateFirestoreDebt(id: string, raw: Record<string, unknown>): DebtRecord {
  const statusRaw = String(raw.status || 'belum_terbayar');
  const status: DebtStatus =
    statusRaw === 'sudah_terbayar'
      ? 'sudah_terbayar'
      : statusRaw === 'sebagian'
        ? 'sebagian'
        : 'belum_terbayar';
  const paymentsRaw = Array.isArray(raw.payments) ? raw.payments : [];
  const payments: DebtPaymentRecord[] = paymentsRaw
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p) => ({
      id: String(p.id || ''),
      amount: Math.max(0, Math.round(Number(p.amount || 0))),
      paidDate: String(p.paidDate || ''),
      paymentMethod: safePaymentMethod(typeof p.paymentMethod === 'string' ? p.paymentMethod : undefined),
      txId: String(p.txId || ''),
      notes: typeof p.notes === 'string' ? p.notes : undefined,
      createdBy: String(p.createdBy || ''),
      createdByName: String(p.createdByName || ''),
      createdAtMs: toEpochMs(p.createdAtMs),
      updatedTz: typeof p.updatedTz === 'string' ? p.updatedTz : undefined,
      updatedTzId: typeof p.updatedTzId === 'string' ? p.updatedTzId : undefined,
    }));

  return {
    id: String(raw.id || id),
    scope: raw.scope === 'khusus' ? 'khusus' : 'daily',
    lenderName: String(raw.lenderName || ''),
    amount: Math.max(0, Math.round(Number(raw.amount || 0))),
    borrowDate: String(raw.borrowDate || ''),
    paymentMethod: safePaymentMethod(typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined),
    status,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    borrowTxId: String(raw.borrowTxId || ''),
    repayTxId: typeof raw.repayTxId === 'string' && raw.repayTxId ? raw.repayTxId : undefined,
    paidDate: typeof raw.paidDate === 'string' && raw.paidDate ? raw.paidDate : undefined,
    payments: payments.length > 0 ? payments : undefined,
    createdBy: String(raw.createdBy || ''),
    createdByName: String(raw.createdByName || ''),
    createdAtMs: toEpochMs(raw.createdAt),
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedByName: typeof raw.updatedByName === 'string' ? raw.updatedByName : undefined,
    updatedAtMs: toEpochMs(raw.updatedAt),
    updatedTz: typeof raw.updatedTz === 'string' ? raw.updatedTz : undefined,
    updatedTzId: typeof raw.updatedTzId === 'string' ? raw.updatedTzId : undefined,
    vaultSourceBucket:
      raw.vaultSourceBucket === 'tunai_penjualan' ||
      raw.vaultSourceBucket === 'sedekah' ||
      raw.vaultSourceBucket === 'lainnya'
        ? raw.vaultSourceBucket
        : undefined,
    vaultSourceCategory:
      typeof raw.vaultSourceCategory === 'string' && raw.vaultSourceCategory
        ? raw.vaultSourceCategory
        : undefined,
    vaultEntryId:
      typeof raw.vaultEntryId === 'string' && raw.vaultEntryId ? raw.vaultEntryId : undefined,
  };
}

export interface CreateDebtFirestorePayload {
  scope: DebtScope;
  lenderName: string;
  amount: number;
  borrowDate: string;
  paymentMethod: string;
  notes?: string;
  vaultSourceBucket?: VaultBucket;
  vaultSourceCategory?: string;
}

export async function createDebtInFirestore(
  payload: CreateDebtFirestorePayload,
  userUid: string,
  userName: string,
  branch: string
): Promise<{ debtId: string; borrowTxId: string }> {
  const cleanLender = payload.lenderName.trim().slice(0, 120);
  const amount = Math.max(1, Math.min(999_999_999_999, Math.round(payload.amount)));
  const scope: DebtScope = payload.scope === 'khusus' ? 'khusus' : 'daily';
  const borrowDate = payload.borrowDate;
  const [y, m] = borrowDate.split('-').map(Number);
  const paymentMethod = safePaymentMethod(payload.paymentMethod);
  const notes = (payload.notes || '').trim().slice(0, 300);
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const debtId = sanitizeId(`debt_${suffix}`);
  const borrowTxId = sanitizeId(
    scope === 'khusus' ? `${DEBT_KHUSUS_TX_PREFIX}${suffix}` : `${DEBT_DAILY_TX_PREFIX}${suffix}`
  );
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const safeBranch = (branch || 'Agen Utama Kota Palu').trim().slice(0, 80);

  const batch = writeBatch(db);
  batch.set(doc(db, 'transactions', borrowTxId), {
    id: borrowTxId,
    menuId: scope === 'khusus' ? 'keuangan-khusus' : DAILY_MENU_ID,
    type: 'pemasukan',
    date: borrowDate,
    year: y,
    month: m,
    referenceNo: '',
    category: 'Pinjaman / Utang',
    description: `Pinjaman dari ${cleanLender}`.slice(0, 240),
    amount,
    branch: safeBranch,
    paymentMethod,
    status: 'tercatat',
    notes,
    createdBy: userUid,
    createdByName: safeName,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'debts', debtId), {
    id: debtId,
    scope,
    lenderName: cleanLender,
    amount,
    borrowDate,
    paymentMethod,
    status: 'belum_terbayar',
    notes,
    borrowTxId,
    payments: [],
    ...(payload.vaultSourceBucket
      ? {
          vaultSourceBucket: payload.vaultSourceBucket,
          vaultSourceCategory: (payload.vaultSourceCategory || '').trim().slice(0, 60),
        }
      : {}),
    createdBy: userUid,
    createdByName: safeName,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { debtId, borrowTxId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `debts/${debtId}`);
  }
}

export async function addDebtPaymentInFirestore(
  debt: DebtRecord,
  payload: { amount: number; paidDate: string; paymentMethod: string; notes?: string },
  userUid: string,
  userName: string,
  branch: string
): Promise<void> {
  const remaining = getDebtRemainingAmount(debt);
  const payAmount = Math.max(1, Math.min(remaining > 0 ? remaining : debt.amount, Math.round(payload.amount)));
  const paidDate = payload.paidDate;
  const [y, m] = paidDate.split('-').map(Number);
  const paymentMethod = safePaymentMethod(payload.paymentMethod);
  const notes = (payload.notes || '').trim().slice(0, 240);
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const paymentId = sanitizeId(`pay_${suffix}`);
  const repayTxId = sanitizeId(
    debt.scope === 'khusus'
      ? `${DEBT_KHUSUS_TX_PREFIX}debt_pay_${suffix}`
      : `${DEBT_DAILY_TX_PREFIX}debt_pay_${suffix}`
  );
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const safeBranch = (branch || 'Agen Utama Kota Palu').trim().slice(0, 80);

  const existingPayments = getDebtPayments(debt);
  const newPayment: DebtPaymentRecord = {
    id: paymentId,
    amount: payAmount,
    paidDate,
    paymentMethod,
    txId: repayTxId,
    ...(notes ? { notes } : {}),
    createdBy: userUid,
    createdByName: safeName,
    createdAtMs: Date.now(),
    ...tz,
  };
  const nextPayments = [...existingPayments, newPayment];
  const nextPaidTotal = nextPayments.reduce((s, p) => s + p.amount, 0);
  const nextStatus = computeDebtStatus(debt.amount, nextPaidTotal);

  const batch = writeBatch(db);
  batch.set(doc(db, 'transactions', repayTxId), {
    id: repayTxId,
    menuId: debt.scope === 'khusus' ? 'keuangan-khusus' : DAILY_MENU_ID,
    type: 'pengeluaran',
    date: paidDate,
    year: y,
    month: m,
    referenceNo: '',
    category: 'Pembayaran Utang',
    description: `${nextStatus === 'sudah_terbayar' ? 'Pelunasan' : 'Cicilan'} utang ke ${debt.lenderName}`.slice(0, 240),
    amount: payAmount,
    branch: safeBranch,
    paymentMethod,
    status: 'tercatat',
    notes,
    createdBy: userUid,
    createdByName: safeName,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'debts', debt.id), {
    status: nextStatus,
    repayTxId: nextStatus === 'sudah_terbayar' ? repayTxId : debt.repayTxId || '',
    paidDate: nextStatus === 'sudah_terbayar' ? paidDate : debt.paidDate || '',
    payments: nextPayments,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `debts/${debt.id}`);
  }
}

export async function deleteDebtPaymentInFirestore(
  debt: DebtRecord,
  paymentId: string,
  userUid: string,
  userName: string
): Promise<void> {
  const existingPayments = getDebtPayments(debt);
  const target = existingPayments.find((p) => p.id === paymentId);
  if (!target) return;
  const nextPayments = existingPayments.filter((p) => p.id !== paymentId);
  const nextPaidTotal = nextPayments.reduce((s, p) => s + p.amount, 0);
  const nextStatus = computeDebtStatus(debt.amount, nextPaidTotal);
  const lastPay = nextPayments[nextPayments.length - 1];
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);

  const batch = writeBatch(db);
  if (target.txId) {
    batch.delete(doc(db, 'transactions', target.txId));
  }
  batch.update(doc(db, 'debts', debt.id), {
    status: nextStatus,
    repayTxId: nextStatus === 'sudah_terbayar' ? lastPay?.txId || '' : '',
    paidDate: nextStatus === 'sudah_terbayar' ? lastPay?.paidDate || '' : '',
    payments: nextPayments,
    updatedBy: userUid,
    updatedByName: safeName,
    ...tz,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `debts/${debt.id}`);
  }
}

export async function updateDebtStatusInFirestore(
  debt: DebtRecord,
  nextStatus: DebtStatus,
  paidDate: string | undefined,
  userUid: string,
  userName: string,
  branch: string
): Promise<void> {
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const safeBranch = (branch || 'Agen Utama Kota Palu').trim().slice(0, 80);
  const batch = writeBatch(db);

  if (nextStatus === 'sudah_terbayar') {
    const remaining = getDebtRemainingAmount(debt);
    const existingPayments = getDebtPayments(debt);
    const effectivePaidDate = paidDate || debt.paidDate || debt.borrowDate;
    const [y, m] = effectivePaidDate.split('-').map(Number);

    if (remaining > 0) {
      const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const repayTxId = sanitizeId(
        debt.scope === 'khusus'
          ? `${DEBT_KHUSUS_TX_PREFIX}debt_pay_${suffix}`
          : `${DEBT_DAILY_TX_PREFIX}debt_pay_${suffix}`
      );
      batch.set(doc(db, 'transactions', repayTxId), {
        id: repayTxId,
        menuId: debt.scope === 'khusus' ? 'keuangan-khusus' : DAILY_MENU_ID,
        type: 'pengeluaran',
        date: effectivePaidDate,
        year: y,
        month: m,
        referenceNo: '',
        category: 'Pembayaran Utang',
        description: `Pelunasan utang ke ${debt.lenderName}`.slice(0, 240),
        amount: remaining,
        branch: safeBranch,
        paymentMethod: safePaymentMethod(debt.paymentMethod),
        status: 'tercatat',
        notes: debt.notes || '',
        createdBy: userUid,
        createdByName: safeName,
        updatedBy: userUid,
        updatedByName: safeName,
        ...tz,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nextPayments: DebtPaymentRecord[] = [
        ...existingPayments,
        {
          id: sanitizeId(`pay_${suffix}`),
          amount: remaining,
          paidDate: effectivePaidDate,
          paymentMethod: safePaymentMethod(debt.paymentMethod),
          txId: repayTxId,
          createdBy: userUid,
          createdByName: safeName,
          createdAtMs: Date.now(),
          ...tz,
        },
      ];
      batch.update(doc(db, 'debts', debt.id), {
        status: 'sudah_terbayar',
        repayTxId,
        paidDate: effectivePaidDate,
        payments: nextPayments,
        updatedBy: userUid,
        updatedByName: safeName,
        ...tz,
        updatedAt: serverTimestamp(),
      });
    } else if (getDebtPaidAmount(debt) >= debt.amount) {
      batch.update(doc(db, 'debts', debt.id), {
        status: 'sudah_terbayar',
        paidDate: effectivePaidDate,
        updatedBy: userUid,
        updatedByName: safeName,
        ...tz,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const existingPayments = getDebtPayments(debt);
    const txIds = new Set<string>();
    if (debt.repayTxId) txIds.add(debt.repayTxId);
    for (const p of existingPayments) {
      if (p.txId) txIds.add(p.txId);
    }
    for (const tid of txIds) {
      batch.delete(doc(db, 'transactions', tid));
    }
    batch.update(doc(db, 'debts', debt.id), {
      status: 'belum_terbayar',
      repayTxId: '',
      paidDate: '',
      payments: [],
      updatedBy: userUid,
      updatedByName: safeName,
      ...tz,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `debts/${debt.id}`);
  }
}

export async function deleteDebtInFirestore(debt: DebtRecord): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'debts', debt.id));
  const txIds = new Set<string>();
  if (debt.borrowTxId) txIds.add(debt.borrowTxId);
  if (debt.repayTxId) txIds.add(debt.repayTxId);
  for (const p of getDebtPayments(debt)) {
    if (p.txId) txIds.add(p.txId);
  }
  for (const tid of txIds) {
    batch.delete(doc(db, 'transactions', tid));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `debts/${debt.id}`);
  }
}

// ---------- Cloud Accounts & Avatars (No passwordHash ever stored in Firestore) ----------

export interface CloudAvatarEntry {
  id: string;
  googleUid?: string;
  avatarUrl: string;
}

const VALID_RASTER_DATA_URL = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

function buildCloudAccountPayload(account: AppSessionUser): Record<string, unknown> {
  const safeId = sanitizeId(account.id);
  const safeUsername = account.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
  const hasCustomAvatar = Boolean(
    account.avatarUrl && VALID_RASTER_DATA_URL.test(account.avatarUrl) && account.avatarUrl.length <= 400_000
  );

  const payload: Record<string, unknown> = {
    id: safeId,
    username: safeUsername.length >= 3 ? safeUsername : `user_${safeId.slice(0, 12)}`,
    displayName: (account.displayName || account.username || 'Pegawai TIKI').trim().slice(0, 100),
    role: account.role === 'direktur' ? 'direktur' : account.role === 'admin' ? 'admin' : 'karyawan',
    status:
      account.status === 'approved' ||
      account.status === 'rejected' ||
      account.status === 'revoked'
        ? account.status
        : 'pending',
    hasCustomAvatar,
    branch: (account.branch || 'Agen Utama Kota Palu').trim().slice(0, 80),
    department: (account.department || 'Operasional Cabang').trim().slice(0, 80),
    createdAt: (account.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: (account.updatedAt || new Date().toISOString()).slice(0, 64),
    syncedAt: serverTimestamp(),
  };

  if (account.googleUid) payload.googleUid = account.googleUid.slice(0, 128);
  if (account.googleEmail) payload.googleEmail = account.googleEmail.slice(0, 160);
  if (account.googleAvatarUrl && account.googleAvatarUrl.length <= 500) {
    payload.googleAvatarUrl = account.googleAvatarUrl;
  }
  if (account.approvedAt) payload.approvedAt = account.approvedAt.slice(0, 64);
  if (account.approvedBy) payload.approvedBy = account.approvedBy.slice(0, 100);
  if (account.rejectedReason) payload.rejectedReason = account.rejectedReason.slice(0, 240);
  if (typeof account.isBuiltIn === 'boolean') payload.isBuiltIn = account.isBuiltIn;

  const allowedMenus = Array.isArray(account.allowedMenus)
    ? account.allowedMenus.filter((m): m is LockableMenuRoute =>
        ['dashboard', 'sub_agen', 'khusus', 'monthly', 'annual'].includes(m)
      )
    : [];
  payload.allowedMenus = allowedMenus.slice(0, 10);

  if (Array.isArray(account.menuRequests)) {
    payload.menuRequests = account.menuRequests.slice(0, 20).map((r) => ({
      route: r.route,
      status: r.status,
      requestedAt: r.requestedAt,
      ...(r.reason ? { reason: String(r.reason).slice(0, 200) } : {}),
      ...(r.decidedAt ? { decidedAt: r.decidedAt } : {}),
      ...(r.decidedBy ? { decidedBy: String(r.decidedBy).slice(0, 100) } : {}),
    }));
  }

  if (account.fullAccessRequest && typeof account.fullAccessRequest === 'object') {
    const f = account.fullAccessRequest;
    payload.fullAccessRequest = {
      status: f.status,
      requestedAt: f.requestedAt,
      ...(f.reason ? { reason: String(f.reason).slice(0, 200) } : {}),
      ...(f.decidedAt ? { decidedAt: f.decidedAt } : {}),
      ...(f.decidedBy ? { decidedBy: String(f.decidedBy).slice(0, 100) } : {}),
    };
  }

  if (account.preferences && typeof account.preferences === 'object') {
    const cleanPrefs: Record<string, unknown> = {};
    if (typeof account.preferences.defaultPaymentMethod === 'string') {
      cleanPrefs.defaultPaymentMethod = account.preferences.defaultPaymentMethod;
    }
    if (typeof account.preferences.autoSyncCorporateNotes === 'boolean') {
      cleanPrefs.autoSyncCorporateNotes = account.preferences.autoSyncCorporateNotes;
    }
    if (typeof account.preferences.weatherThemeEnabled === 'boolean') {
      cleanPrefs.weatherThemeEnabled = account.preferences.weatherThemeEnabled;
    }
    payload.preferences = cleanPrefs;
  }

  return payload;
}

export async function syncCloudAccountToFirestore(
  account: AppSessionUser,
  options?: { syncAvatar?: boolean; avatarOverride?: string | null; isCreateAllowed?: boolean }
): Promise<void> {
  const safeId = sanitizeId(account.id);
  const path = `appAccounts/${safeId}`;
  try {
    const ref = doc(db, 'appAccounts', safeId);
    const payload = buildCloudAccountPayload(account);
    if (options?.avatarOverride !== undefined) {
      payload.hasCustomAvatar = Boolean(
        options.avatarOverride &&
          VALID_RASTER_DATA_URL.test(options.avatarOverride) &&
          options.avatarOverride.length <= 400_000
      );
    }

    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data() as Record<string, unknown>;
      // Keep original createdAt immutable for security rules
      const updatePayload: Record<string, unknown> = {
        ...payload,
        createdAt:
          typeof existingData.createdAt === 'string' && existingData.createdAt
            ? existingData.createdAt
            : payload.createdAt,
      };
      delete updatePayload.id;
      await updateDoc(ref, updatePayload);
    } else if (options?.isCreateAllowed !== false) {
      await setDoc(ref, payload);
    }

    if (options?.syncAvatar) {
      const targetAvatar =
        options.avatarOverride !== undefined ? options.avatarOverride : account.avatarUrl;
      const avatarRef = doc(db, 'accountAvatars', safeId);
      if (
        targetAvatar &&
        VALID_RASTER_DATA_URL.test(targetAvatar) &&
        targetAvatar.length <= 400_000
      ) {
        const avatarPayload: Record<string, unknown> = {
          id: safeId,
          avatarUrl: targetAvatar,
          updatedAt: serverTimestamp(),
        };
        if (account.googleUid) avatarPayload.googleUid = account.googleUid.slice(0, 128);
        await setDoc(avatarRef, avatarPayload);
      } else {
        try {
          await deleteDoc(avatarRef);
        } catch {
          // Ignore missing avatar doc
        }
      }
    }
  } catch (err) {
    // Do not crash UX if rules aren't yet deployed or non-admin tries syncing an unlinked record
    console.warn(`[cloud-sync] failed syncing ${path}:`, err);
  }
}

export async function deleteCloudAccountFromFirestore(accountId: string): Promise<void> {
  const safeId = sanitizeId(accountId);
  try {
    await deleteDoc(doc(db, 'appAccounts', safeId));
  } catch (err) {
    console.warn('[cloud-sync] failed deleting appAccount:', err);
  }
  try {
    await deleteDoc(doc(db, 'accountAvatars', safeId));
  } catch {
    // Ignore missing avatar doc
  }
  try {
    await deleteDoc(doc(db, 'accountCredentials', safeId));
  } catch {
    // Ignore missing credential doc or built-in protection
  }
}

export async function fetchAllCloudAccountsForAdmin(): Promise<AppSessionUser[]> {
  try {
    const snap = await getDocs(query(collection(db, 'appAccounts'), limit(200)));
    return snap.docs.map((d) => d.data() as AppSessionUser);
  } catch (err) {
    console.warn('[cloud-sync] failed listing appAccounts:', err);
    return [];
  }
}

export async function fetchAllCloudAvatarsFromFirestore(): Promise<CloudAvatarEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'accountAvatars'), limit(200)));
    return snap.docs
      .map((d) => d.data() as Record<string, unknown>)
      .filter(
        (d) =>
          typeof d.id === 'string' &&
          typeof d.avatarUrl === 'string' &&
          VALID_RASTER_DATA_URL.test(d.avatarUrl)
      )
      .map((d) => ({
        id: String(d.id),
        googleUid: typeof d.googleUid === 'string' ? d.googleUid : undefined,
        avatarUrl: String(d.avatarUrl),
      }));
  } catch (err) {
    console.warn('[cloud-sync] failed listing accountAvatars:', err);
    return [];
  }
}

// ---------- Cloud Trash / Riwayat Hapus (5-day retention + atomic restore) ----------

const TRASH_RETENTION_MS = 5 * 24 * 60 * 60 * 1000;

function stripFirestoreValues(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripFirestoreValues(item))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    if ('toMillis' in value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'createdAt' || k === 'updatedAt' || k === 'syncedAt') continue;
      const cleaned = stripFirestoreValues(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return undefined;
}

function classifyTxSource(tx: FinancialTransaction): {
  sourceMenu: TrashSourceMenu;
  sourceLabel: string;
} {
  const idLower = (tx.id || '').toLowerCase();
  const catLower = (tx.category || '').trim().toLowerCase();
  const descLower = (tx.description || '').trim().toLowerCase();
  const isPinnedCorp =
    idLower.startsWith('daily_pin_') && idLower.endsWith('_pengiriman_corporate');
  const isPinnedCod =
    idLower.startsWith('daily_pin_') && idLower.endsWith('_pengiriman_cod');

  if (
    !isPinnedCorp &&
    (catLower === 'pengiriman corporate' ||
      catLower === 'pemasukan pengiriman corporate' ||
      descLower === 'pengiriman corporate' ||
      descLower === 'pemasukan pengiriman corporate')
  ) {
    return { sourceMenu: 'corporate', sourceLabel: 'Pengiriman Corporate' };
  }
  if (
    !isPinnedCod &&
    (catLower === 'pengiriman cod' ||
      catLower === 'pemasukan pengiriman cod' ||
      descLower === 'pengiriman cod' ||
      descLower === 'pemasukan pengiriman cod')
  ) {
    return { sourceMenu: 'cod', sourceLabel: 'Pengiriman COD' };
  }
  if (isMonthlyDirectorTransaction(tx)) {
    return { sourceMenu: 'khusus', sourceLabel: 'Keuangan Khusus' };
  }
  return { sourceMenu: 'daily', sourceLabel: 'Laporan Harian' };
}

export async function deleteTransactionToTrashInFirestore(
  tx: FinancialTransaction,
  userUid: string,
  userName: string
): Promise<string> {
  const nowMs = Date.now();
  const tz = getTzFields();
  const trashId = sanitizeId(
    `trash_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const { sourceMenu, sourceLabel } = classifyTxSource(tx);
  const cleanSnap = (stripFirestoreValues(tx) || {}) as Record<string, unknown>;

  const trashDoc: Record<string, unknown> = {
    id: trashId,
    entityType: 'transaction',
    sourceMenu,
    sourceLabel,
    entityId: tx.id,
    dateISO: (tx.date || '').slice(0, 10),
    title: String(tx.description || tx.category || 'Transaksi').slice(0, 240),
    category: String(tx.category || '').slice(0, 80),
    amount: Math.max(0, Math.round(Number(tx.amount || 0))),
    txType: tx.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
    paymentMethod: String(tx.paymentMethod || '').slice(0, 60),
    notes: String(tx.notes || '').slice(0, 500),
    snapshot: cleanSnap,
    deletedBy: userUid,
    deletedByName: (userName || 'Pegawai TIKI').trim().slice(0, 100),
    deletedAtMs: nowMs,
    deletedTz: tz.updatedTz,
    deletedTzId: tz.updatedTzId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (tx.resi) trashDoc.resi = tx.resi.slice(0, 60);

  const batch = writeBatch(db);
  batch.set(doc(db, 'trashItems', trashId), trashDoc);
  batch.delete(doc(db, 'transactions', tx.id));

  try {
    await batch.commit();
    return trashId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `trashItems/${trashId}`);
  }
}

export async function deleteDebtToTrashInFirestore(
  debt: DebtRecord,
  relatedTxs: FinancialTransaction[],
  userUid: string,
  userName: string
): Promise<string> {
  const nowMs = Date.now();
  const tz = getTzFields();
  const trashId = sanitizeId(
    `trash_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const txIds = new Set<string>();
  if (debt.borrowTxId) txIds.add(debt.borrowTxId);
  if (debt.repayTxId) txIds.add(debt.repayTxId);
  for (const p of getDebtPayments(debt)) {
    if (p.txId) txIds.add(p.txId);
  }
  const matchedRelated = relatedTxs
    .filter((t) => txIds.has(t.id))
    .map((t) => (stripFirestoreValues(t) || {}) as Record<string, unknown>);

  const trashDoc: Record<string, unknown> = {
    id: trashId,
    entityType: 'debt',
    sourceMenu: debt.scope === 'khusus' ? 'khusus' : 'utang',
    sourceLabel: debt.scope === 'khusus' ? 'Utang Keuangan Khusus' : 'Utang Harian',
    entityId: debt.id,
    dateISO: (debt.borrowDate || '').slice(0, 10),
    title: String(debt.lenderName || 'Pinjaman / Utang').slice(0, 240),
    category: debt.scope === 'khusus' ? 'Utang Khusus' : 'Utang Harian',
    amount: Math.max(0, Math.round(Number(debt.amount || 0))),
    txType: 'pemasukan',
    paymentMethod: String(debt.paymentMethod || '').slice(0, 60),
    notes: String(debt.notes || '').slice(0, 500),
    snapshot: (stripFirestoreValues(debt) || {}) as Record<string, unknown>,
    relatedSnapshots: matchedRelated,
    deletedBy: userUid,
    deletedByName: (userName || 'Pegawai TIKI').trim().slice(0, 100),
    deletedAtMs: nowMs,
    deletedTz: tz.updatedTz,
    deletedTzId: tz.updatedTzId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'trashItems', trashId), trashDoc);
  batch.delete(doc(db, 'debts', debt.id));
  for (const tid of txIds) {
    batch.delete(doc(db, 'transactions', tid));
  }

  try {
    await batch.commit();
    return trashId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `trashItems/${trashId}`);
  }
}

export function hydrateTrashItemFromFirestore(id: string, raw: Record<string, unknown>): TrashItem {
  const sourceMenuRaw = String(raw.sourceMenu || 'daily');
  const sourceMenu: TrashSourceMenu =
    sourceMenuRaw === 'corporate' ||
    sourceMenuRaw === 'cod' ||
    sourceMenuRaw === 'khusus' ||
    sourceMenuRaw === 'utang'
      ? sourceMenuRaw
      : 'daily';
  return {
    id: String(raw.id || id),
    entityType: raw.entityType === 'debt' ? 'debt' : 'transaction',
    sourceMenu,
    sourceLabel: String(raw.sourceLabel || 'Laporan Harian'),
    entityId: String(raw.entityId || ''),
    dateISO: String(raw.dateISO || ''),
    title: String(raw.title || 'Data'),
    category: typeof raw.category === 'string' ? raw.category : undefined,
    amount: Math.max(0, Math.round(Number(raw.amount || 0))),
    txType: raw.txType === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
    paymentMethod: typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    resi: typeof raw.resi === 'string' ? raw.resi : undefined,
    snapshot:
      raw.snapshot && typeof raw.snapshot === 'object'
        ? (raw.snapshot as Record<string, unknown>)
        : {},
    relatedSnapshots: Array.isArray(raw.relatedSnapshots)
      ? (raw.relatedSnapshots as Record<string, unknown>[])
      : undefined,
    deletedBy: String(raw.deletedBy || ''),
    deletedByName: String(raw.deletedByName || ''),
    deletedAtMs: Number(raw.deletedAtMs || 0),
    deletedTz: typeof raw.deletedTz === 'string' ? raw.deletedTz : undefined,
    deletedTzId: typeof raw.deletedTzId === 'string' ? raw.deletedTzId : undefined,
    restoredBy: typeof raw.restoredBy === 'string' ? raw.restoredBy : undefined,
    restoredByName: typeof raw.restoredByName === 'string' ? raw.restoredByName : undefined,
    restoredAtMs: typeof raw.restoredAtMs === 'number' ? raw.restoredAtMs : undefined,
    restoredTz: typeof raw.restoredTz === 'string' ? raw.restoredTz : undefined,
    restoredTzId: typeof raw.restoredTzId === 'string' ? raw.restoredTzId : undefined,
  };
}

export async function fetchTrashItemsFromFirestore(canSeeKhusus: boolean): Promise<TrashItem[]> {
  try {
    const q = canSeeKhusus
      ? query(collection(db, 'trashItems'), limit(300))
      : query(
          collection(db, 'trashItems'),
          where('sourceMenu', 'in', ['daily', 'corporate', 'cod', 'utang']),
          limit(300)
        );
    const snap = await getDocs(q);
    const cutoff = Date.now() - TRASH_RETENTION_MS;
    return snap.docs
      .map((d) => hydrateTrashItemFromFirestore(d.id, d.data() as Record<string, unknown>))
      .filter((item) => item.restoredAtMs || item.deletedAtMs >= cutoff)
      .sort((a, b) => b.deletedAtMs - a.deletedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trashItems');
  }
}

function sanitizeRestoredTxDoc(
  raw: Record<string, unknown>,
  restoreAudit: Record<string, unknown>
): Record<string, unknown> {
  const date = typeof raw.date === 'string' ? raw.date : '';
  const [y, m] = date.split('-').map(Number);
  const id = sanitizeId(String(raw.id || `tx_${Date.now().toString(36)}`));
  const out: Record<string, unknown> = {
    id,
    menuId: sanitizeId(String(raw.menuId || DAILY_MENU_ID)),
    type: raw.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
    date,
    year: Number.isFinite(raw.year) ? Number(raw.year) : y || new Date().getFullYear(),
    month: Number.isFinite(raw.month) ? Number(raw.month) : m || 1,
    referenceNo: String(raw.referenceNo || '').slice(0, 60),
    category: String(raw.category || 'Lain-lain').slice(0, 80),
    description: String(raw.description || raw.category || 'Transaksi').slice(0, 240),
    amount: Math.max(1, Math.min(999_999_999_999, Math.round(Number(raw.amount || 1)))),
    branch: String(raw.branch || 'Agen Utama Kota Palu').slice(0, 80),
    paymentMethod: safePaymentMethod(typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined),
    status:
      raw.status === 'terverifikasi' || raw.status === 'pending' ? raw.status : 'tercatat',
    notes: String(raw.notes || '').slice(0, 400),
    createdBy: sanitizeId(String(raw.createdBy || restoreAudit.restoredBy || 'restored')),
    createdByName: String(raw.createdByName || restoreAudit.restoredByName || 'Pegawai TIKI').slice(0, 100),
    ...restoreAudit,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  for (const key of ['companyId', 'resi', 'refNo', 'puNo', 'recipient', 'destination', 'serviceType', 'updatedBy', 'updatedByName', 'updatedTz', 'updatedTzId']) {
    if (typeof raw[key] === 'string') out[key] = raw[key];
  }
  for (const key of ['weightKg', 'pcs', 'grossCost', 'surcharge', 'packing', 'insurance', 'disc5', 'disc10']) {
    if (typeof raw[key] === 'number' && Number.isFinite(raw[key])) out[key] = raw[key];
  }
  return out;
}

export async function restoreTrashItemInFirestore(
  item: TrashItem,
  userUid: string,
  userName: string
): Promise<TrashItem> {
  const nowMs = Date.now();
  const tz = getTzFields();
  const safeName = (userName || 'Pegawai TIKI').trim().slice(0, 100);
  const restoreAudit = {
    restoredBy: userUid,
    restoredByName: safeName,
    restoredAtMs: nowMs,
    restoredTz: tz.updatedTz,
    restoredTzId: tz.updatedTzId,
  };

  const runRestoreBatch = async (downgradeVerified: boolean): Promise<void> => {
    const batch = writeBatch(db);
    if (item.entityType === 'debt') {
      const snap = item.snapshot || {};
      const debtId = sanitizeId(item.entityId || String(snap.id || ''));
      const debtDoc: Record<string, unknown> = {
        id: debtId,
        scope: snap.scope === 'khusus' ? 'khusus' : 'daily',
        lenderName: String(snap.lenderName || item.title || 'Pinjaman').slice(0, 120),
        amount: Math.max(1, Math.min(999_999_999_999, Math.round(Number(snap.amount || item.amount || 1)))),
        borrowDate: String(snap.borrowDate || item.dateISO || '').slice(0, 10),
        paymentMethod: safePaymentMethod(typeof snap.paymentMethod === 'string' ? snap.paymentMethod : undefined),
        status:
          snap.status === 'sudah_terbayar' || snap.status === 'sebagian'
            ? snap.status
            : 'belum_terbayar',
        notes: String(snap.notes || '').slice(0, 300),
        borrowTxId: sanitizeId(String(snap.borrowTxId || `${DEBT_DAILY_TX_PREFIX}${debtId}`)),
        payments: Array.isArray(snap.payments) ? snap.payments : [],
        createdBy: sanitizeId(String(snap.createdBy || userUid)),
        createdByName: String(snap.createdByName || safeName).slice(0, 100),
        ...restoreAudit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof snap.repayTxId === 'string' && snap.repayTxId) {
        debtDoc.repayTxId = sanitizeId(snap.repayTxId);
      }
      if (typeof snap.paidDate === 'string' && snap.paidDate) {
        debtDoc.paidDate = snap.paidDate.slice(0, 10);
      }
      batch.set(doc(db, 'debts', debtId), debtDoc);

      for (const rSnap of item.relatedSnapshots || []) {
        const rTx = sanitizeRestoredTxDoc(rSnap, restoreAudit);
        if (downgradeVerified && rTx.status === 'terverifikasi') rTx.status = 'tercatat';
        batch.set(doc(db, 'transactions', String(rTx.id)), rTx);
      }
    } else {
      const txDoc = sanitizeRestoredTxDoc(item.snapshot || {}, restoreAudit);
      if (downgradeVerified && txDoc.status === 'terverifikasi') txDoc.status = 'tercatat';
      batch.set(doc(db, 'transactions', String(txDoc.id)), txDoc);
    }

    batch.update(doc(db, 'trashItems', item.id), {
      ...restoreAudit,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  try {
    await runRestoreBatch(false);
    return { ...item, ...restoreAudit };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await runRestoreBatch(true);
        return { ...item, ...restoreAudit };
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.WRITE, `trashItems/${item.id}`);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, `trashItems/${item.id}`);
  }
}

export async function deleteTrashPermanentInFirestore(trashId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'trashItems', trashId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trashItems/${trashId}`);
  }
}

export async function emptyTrashInFirestore(items: TrashItem[]): Promise<number> {
  const targets = items.filter((i) => !i.restoredAtMs);
  if (targets.length === 0) return 0;
  const batch = writeBatch(db);
  for (const item of targets.slice(0, 450)) {
    batch.delete(doc(db, 'trashItems', item.id));
  }
  try {
    await batch.commit();
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'trashItems');
  }
}

export interface FinanceStoreSummary {
  transactions: number;
  debts: number;
  companies: number;
  dailyNotes: number;
  trashItems: number;
  categories: number;
  subAgens: number;
}

export interface FailedSyncItem {
  path: string;
  id: string;
  reason: string;
}

export interface SyncBackupToFirestoreResult {
  pushedTransactions: number;
  pushedDebts: number;
  pushedCompanies: number;
  pushedNotes: number;
  pushedTrash: number;
  mergedLists: boolean;
  skippedExisting: number;
  failedCount: number;
  failedItems: FailedSyncItem[];
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_CLOUD_BRANCH = 'Agen Utama Kota Palu';

function normalizeBranchValue(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return DEFAULT_CLOUD_BRANCH;
  return s.replace(/Cabang Utama Kota Palu/gi, DEFAULT_CLOUD_BRANCH).slice(0, 80);
}

function asRecordMap(raw: unknown): Record<string, Record<string, unknown>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = v as Record<string, unknown>;
    }
  }
  return out;
}

function dedupeStringList(lists: unknown[][], maxItems = 50, maxLen = 60): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim().slice(0, maxLen);
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
      if (out.length >= maxItems) return out;
    }
  }
  return out;
}

function cleanValidId(raw: unknown, fallback = ''): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  const cleaned = s.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned && VALID_DOC_ID_RE.test(cleaned) ? cleaned : fallback;
}

export function summarizeBackupFinanceStore(
  financeStore: Record<string, unknown> | null | undefined
): FinanceStoreSummary {
  if (!financeStore || typeof financeStore !== 'object') {
    return {
      transactions: 0,
      debts: 0,
      companies: 0,
      dailyNotes: 0,
      trashItems: 0,
      categories: 0,
      subAgens: 0,
    };
  }
  const txMap = asRecordMap(financeStore.transactions);
  const debtMap = asRecordMap(financeStore.debts);
  const companyMap = asRecordMap(financeStore.corporateCompanies);
  const noteMap = asRecordMap(financeStore.dailyNotes);
  const trashMap = asRecordMap(financeStore.trashItems);
  const dailyCats = Array.isArray(financeStore.customDailyCategories)
    ? financeStore.customDailyCategories.filter((c) => typeof c === 'string' && c.trim())
    : [];
  const khususCats = Array.isArray(financeStore.customKhususCategories)
    ? financeStore.customKhususCategories.filter((c) => typeof c === 'string' && c.trim())
    : [];
  const subAgens = Array.isArray(financeStore.customSubAgens)
    ? financeStore.customSubAgens.filter((c) => typeof c === 'string' && c.trim())
    : [];
  return {
    transactions: Object.keys(txMap).length,
    debts: Object.keys(debtMap).length,
    companies: Object.keys(companyMap).length,
    dailyNotes: Object.keys(noteMap).length,
    trashItems: Object.keys(trashMap).length,
    categories: dailyCats.length + khususCats.length,
    subAgens: subAgens.length,
  };
}

function normalizeSnapshotBranch(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const copy: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  if (typeof copy.branch === 'string') {
    copy.branch = normalizeBranchValue(copy.branch);
  }
  return copy;
}

export async function syncBackupFinanceStoreToFirestore(
  financeStore: Record<string, unknown>,
  adminUid: string,
  adminName: string
): Promise<SyncBackupToFirestoreResult> {
  const safeUid = cleanValidId(adminUid);
  if (!safeUid) {
    throw new Error('UID akun Google tidak valid untuk sinkronisasi Cloud Firestore.');
  }
  const safeName = (adminName || 'Admin TIKI').trim().slice(0, 100) || 'Admin TIKI';
  const tz = getTzFields();
  const nowMs = Date.now();

  const txMap = asRecordMap(financeStore.transactions);
  const debtMap = asRecordMap(financeStore.debts);
  const companyMap = asRecordMap(financeStore.corporateCompanies);
  const noteMap = asRecordMap(financeStore.dailyNotes);
  const trashMap = asRecordMap(financeStore.trashItems);

  const [existingTxSnap, existingDebtSnap, existingCompanySnap, existingNoteSnap, existingTrashSnap, existingListsSnap] =
    await Promise.all([
      getDocs(query(collection(db, 'transactions'), limit(500))),
      getDocs(query(collection(db, 'debts'), limit(500))),
      getDocs(query(collection(db, 'corporateCompanies'), limit(500))),
      getDocs(query(collection(db, 'dailyNotes'), limit(500))),
      getDocs(query(collection(db, 'trashItems'), limit(500))),
      getDoc(doc(db, 'sharedMeta', 'lists')),
    ]);

  const existingTxIds = new Set(existingTxSnap.docs.map((d) => d.id));
  const existingDebtIds = new Set(existingDebtSnap.docs.map((d) => d.id));
  const existingCompanyIds = new Set(existingCompanySnap.docs.map((d) => d.id));
  const existingNoteIds = new Set(existingNoteSnap.docs.map((d) => d.id));
  const existingTrashIds = new Set(existingTrashSnap.docs.map((d) => d.id));

  const ops: { path: string; id: string; data: Record<string, unknown>; kind: keyof Omit<SyncBackupToFirestoreResult, 'mergedLists' | 'skippedExisting' | 'failedCount' | 'failedItems'> }[] = [];
  let skippedExisting = 0;

  // 1. Corporate companies
  for (const [key, raw] of Object.entries(companyMap)) {
    const id = cleanValidId(raw.id || key);
    if (!id) continue;
    if (existingCompanyIds.has(id)) {
      skippedExisting += 1;
      continue;
    }
    const name = String(raw.name || '').trim().slice(0, 160);
    if (name.length < 2) continue;
    const disc = raw.defaultDiscRate === '5' || raw.defaultDiscRate === '10' ? raw.defaultDiscRate : 'none';
    ops.push({
      path: 'corporateCompanies',
      id,
      kind: 'pushedCompanies',
      data: {
        id,
        name,
        customerId: String(raw.customerId || '').trim().slice(0, 60),
        address: String(raw.address || '').trim().slice(0, 240),
        province: String(raw.province || '').trim().slice(0, 80),
        phone: String(raw.phone || '').trim().slice(0, 40),
        contractNo: String(raw.contractNo || '').trim().slice(0, 80),
        defaultDiscRate: disc,
        createdBy: safeUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  // 2. Transactions
  for (const [key, raw] of Object.entries(txMap)) {
    const id = cleanValidId(raw.id || key);
    if (!id) continue;
    if (existingTxIds.has(id)) {
      skippedExisting += 1;
      continue;
    }
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';
    const amount = Number(raw.amount);
    const description = String(raw.description || '').trim().slice(0, 240);
    const category = String(raw.category || '').trim().slice(0, 80);
    if (!VALID_DATE_RE.test(date) || !Number.isFinite(amount) || amount <= 0 || description.length < 2 || !category) {
      continue;
    }
    const [yrStr, moStr] = date.split('-');
    const year = Math.min(2100, Math.max(2000, Number(raw.year) || Number(yrStr)));
    const month = Math.min(12, Math.max(1, Number(raw.month) || Number(moStr)));
    const rawMenuId = cleanValidId(raw.menuId, 'laporan-harian');
    const menuId = ['laporan-harian', 'keuangan-khusus', 'corporate'].includes(rawMenuId)
      ? rawMenuId
      : 'laporan-harian';
    const type: TransactionType = raw.type === 'pengeluaran' ? 'pengeluaran' : 'pemasukan';
    const status: TransactionStatus =
      raw.status === 'terverifikasi' || raw.status === 'pending' ? raw.status : 'tercatat';
    const packedNotes = encodeCorpExtraNotes(String(raw.notes || ''), {
      refNo: typeof raw.refNo === 'string' ? raw.refNo : undefined,
      puNo: typeof raw.puNo === 'string' ? raw.puNo : undefined,
      surcharge: raw.surcharge !== undefined && Number.isFinite(Number(raw.surcharge)) ? Number(raw.surcharge) : undefined,
      packing: raw.packing !== undefined && Number.isFinite(Number(raw.packing)) ? Number(raw.packing) : undefined,
      insurance: raw.insurance !== undefined && Number.isFinite(Number(raw.insurance)) ? Number(raw.insurance) : undefined,
    });
    const docData: Record<string, unknown> = {
      id,
      menuId,
      type,
      date,
      year,
      month,
      referenceNo: String(raw.referenceNo || '').trim().slice(0, 60),
      category,
      description,
      amount: Math.min(999_999_999_999, Math.round(amount)),
      branch: normalizeBranchValue(raw.branch),
      paymentMethod: safePaymentMethod(typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined),
      status,
      notes: packedNotes,
      createdBy: cleanValidId(raw.createdBy, safeUid),
      createdByName: String(raw.createdByName || safeName).trim().slice(0, 100) || safeName,
      updatedBy: cleanValidId(raw.updatedBy, safeUid),
      updatedByName: String(raw.updatedByName || safeName).trim().slice(0, 100) || safeName,
      updatedTz: String(raw.updatedTz || tz.updatedTz).slice(0, 20),
      updatedTzId: String(raw.updatedTzId || tz.updatedTzId).slice(0, 64),
      restoredBy: safeUid,
      restoredByName: safeName,
      restoredAtMs: Number.isFinite(Number(raw.restoredAtMs)) ? Number(raw.restoredAtMs) : nowMs,
      restoredTz: tz.updatedTz,
      restoredTzId: tz.updatedTzId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof raw.companyId === 'string') {
      const cid = cleanValidId(raw.companyId);
      docData.companyId = cid;
    }
    if (typeof raw.resi === 'string') docData.resi = raw.resi.trim().slice(0, 60);
    if (typeof raw.recipient === 'string') docData.recipient = raw.recipient.trim().slice(0, 160);
    if (typeof raw.destination === 'string') docData.destination = raw.destination.trim().toUpperCase().slice(0, 40);
    if (typeof raw.serviceType === 'string') docData.serviceType = raw.serviceType.trim().toUpperCase().slice(0, 30);
    for (const [k, maxVal, round] of [
      ['weightKg', 100_000, false],
      ['pcs', 100_000, true],
      ['grossCost', 999_999_999_999, true],
      ['disc5', 999_999_999_999, true],
      ['disc10', 999_999_999_999, true],
    ] as const) {
      if (raw[k] !== undefined && Number.isFinite(Number(raw[k]))) {
        const n = Math.max(0, Math.min(maxVal, Number(raw[k])));
        docData[k] = round ? Math.round(n) : n;
      }
    }
    ops.push({ path: 'transactions', id, kind: 'pushedTransactions', data: docData });
  }

  // 3. Debts
  for (const [key, raw] of Object.entries(debtMap)) {
    const id = cleanValidId(raw.id || key);
    if (!id) continue;
    if (existingDebtIds.has(id)) {
      skippedExisting += 1;
      continue;
    }
    const lenderName = String(raw.lenderName || '').trim().slice(0, 120);
    const amount = Number(raw.amount);
    const borrowDate = typeof raw.borrowDate === 'string' ? raw.borrowDate.trim() : '';
    const borrowTxId = cleanValidId(raw.borrowTxId);
    if (lenderName.length < 2 || !Number.isFinite(amount) || amount <= 0 || !VALID_DATE_RE.test(borrowDate) || !borrowTxId) {
      continue;
    }
    const scope: DebtScope = raw.scope === 'khusus' ? 'khusus' : 'daily';
    const status: DebtStatus =
      raw.status === 'sudah_terbayar' || raw.status === 'sebagian' ? raw.status : 'belum_terbayar';
    const docData: Record<string, unknown> = {
      id,
      scope,
      lenderName,
      amount: Math.min(999_999_999_999, Math.round(amount)),
      borrowDate,
      paymentMethod: safePaymentMethod(typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined),
      status,
      borrowTxId,
      createdBy: cleanValidId(raw.createdBy, safeUid),
      createdByName: String(raw.createdByName || safeName).trim().slice(0, 100) || safeName,
      updatedBy: cleanValidId(raw.updatedBy, safeUid),
      updatedByName: String(raw.updatedByName || safeName).trim().slice(0, 100) || safeName,
      updatedTz: String(raw.updatedTz || tz.updatedTz).slice(0, 20),
      updatedTzId: String(raw.updatedTzId || tz.updatedTzId).slice(0, 64),
      restoredBy: safeUid,
      restoredByName: safeName,
      restoredAtMs: Number.isFinite(Number(raw.restoredAtMs)) ? Number(raw.restoredAtMs) : nowMs,
      restoredTz: tz.updatedTz,
      restoredTzId: tz.updatedTzId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof raw.notes === 'string') docData.notes = raw.notes.slice(0, 300);
    if (typeof raw.repayTxId === 'string') docData.repayTxId = cleanValidId(raw.repayTxId);
    if (typeof raw.paidDate === 'string' && (raw.paidDate === '' || VALID_DATE_RE.test(raw.paidDate))) {
      docData.paidDate = raw.paidDate;
    }
    if (Array.isArray(raw.payments)) {
      docData.payments = raw.payments.slice(0, 100);
    }
    ops.push({ path: 'debts', id, kind: 'pushedDebts', data: docData });
  }

  // 4. Daily notes
  for (const [key, raw] of Object.entries(noteMap)) {
    const date = typeof raw.date === 'string' && VALID_DATE_RE.test(raw.date) ? raw.date : key;
    if (!VALID_DATE_RE.test(date)) continue;
    if (existingNoteIds.has(date)) {
      skippedExisting += 1;
      continue;
    }
    ops.push({
      path: 'dailyNotes',
      id: date,
      kind: 'pushedNotes',
      data: {
        date,
        content: String(raw.content || '').slice(0, 5000),
        updatedBy: safeUid,
        updatedByName: String(raw.updatedByName || safeName).trim().slice(0, 100) || safeName,
        updatedTz: String(raw.updatedTz || tz.updatedTz).slice(0, 20),
        updatedTzId: String(raw.updatedTzId || tz.updatedTzId).slice(0, 64),
        updatedAt: serverTimestamp(),
      },
    });
  }

  // 5. Trash items
  for (const [key, raw] of Object.entries(trashMap)) {
    const id = cleanValidId(raw.id || key);
    if (!id) continue;
    if (existingTrashIds.has(id)) {
      skippedExisting += 1;
      continue;
    }
    const entityType = raw.entityType === 'debt' ? 'debt' : 'transaction';
    const sourceMenu: TrashSourceMenu =
      raw.sourceMenu === 'corporate' ||
      raw.sourceMenu === 'cod' ||
      raw.sourceMenu === 'khusus' ||
      raw.sourceMenu === 'utang'
        ? raw.sourceMenu
        : 'daily';
    const title = String(raw.title || 'Data Terhapus').trim().slice(0, 240) || 'Data Terhapus';
    const entityId = String(raw.entityId || id).trim().slice(0, 128) || id;
    const sourceLabel = String(raw.sourceLabel || 'Laporan Harian').trim().slice(0, 80) || 'Laporan Harian';
    const docData: Record<string, unknown> = {
      id,
      entityType,
      sourceMenu,
      sourceLabel,
      entityId,
      dateISO: typeof raw.dateISO === 'string' && raw.dateISO.length <= 10 ? raw.dateISO : '',
      title,
      amount: Number.isFinite(Number(raw.amount)) ? Math.max(0, Math.min(999_999_999_999, Math.round(Number(raw.amount)))) : 0,
      txType: raw.txType === 'pengeluaran' ? 'pengeluaran' : 'pemasukan',
      snapshot: normalizeSnapshotBranch(raw.snapshot),
      deletedBy: safeUid,
      deletedByName: String(raw.deletedByName || safeName).trim().slice(0, 100) || safeName,
      deletedAtMs: Number.isFinite(Number(raw.deletedAtMs)) ? Number(raw.deletedAtMs) : nowMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof raw.category === 'string') docData.category = raw.category.slice(0, 80);
    if (typeof raw.paymentMethod === 'string') docData.paymentMethod = raw.paymentMethod.slice(0, 60);
    if (typeof raw.notes === 'string') docData.notes = raw.notes.slice(0, 500);
    if (typeof raw.resi === 'string') docData.resi = raw.resi.slice(0, 60);
    if (typeof raw.deletedTz === 'string') docData.deletedTz = raw.deletedTz.slice(0, 20);
    if (typeof raw.deletedTzId === 'string') docData.deletedTzId = raw.deletedTzId.slice(0, 64);
    if (Array.isArray(raw.relatedSnapshots)) {
      docData.relatedSnapshots = raw.relatedSnapshots.slice(0, 100).map((s) => normalizeSnapshotBranch(s));
    }
    if (typeof raw.restoredBy === 'string' && raw.restoredBy.trim()) {
      docData.restoredBy = cleanValidId(raw.restoredBy, safeUid);
    }
    if (typeof raw.restoredByName === 'string' && raw.restoredByName.trim()) {
      docData.restoredByName = raw.restoredByName.trim().slice(0, 100);
    }
    if (Number.isFinite(Number(raw.restoredAtMs))) {
      docData.restoredAtMs = Number(raw.restoredAtMs);
    }
    if (typeof raw.restoredTz === 'string') docData.restoredTz = raw.restoredTz.slice(0, 20);
    if (typeof raw.restoredTzId === 'string') docData.restoredTzId = raw.restoredTzId.slice(0, 64);
    ops.push({ path: 'trashItems', id, kind: 'pushedTrash', data: docData });
  }

  const result: SyncBackupToFirestoreResult = {
    pushedTransactions: 0,
    pushedDebts: 0,
    pushedCompanies: 0,
    pushedNotes: 0,
    pushedTrash: 0,
    mergedLists: false,
    skippedExisting,
    failedCount: 0,
    failedItems: [],
  };

  // Commit in chunks of 350 to stay comfortably under Firestore's 500-op batch limit
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, op.path, op.id), op.data);
    }
    try {
      await batch.commit();
      for (const op of chunk) {
        result[op.kind] += 1;
      }
    } catch {
      // Fallback per-document so one rejected doc never blocks the rest
      for (const op of chunk) {
        try {
          await setDoc(doc(db, op.path, op.id), op.data);
          result[op.kind] += 1;
        } catch (err) {
          if (
            op.path === 'transactions' &&
            isPermissionDeniedError(err) &&
            op.data.paymentMethod === 'COD (Bayar di Tujuan)'
          ) {
            try {
              await setDoc(doc(db, op.path, op.id), {
                ...op.data,
                paymentMethod: 'Tunai / Kas',
              });
              result[op.kind] += 1;
              continue;
            } catch (retryErr) {
              const reason = retryErr instanceof Error ? retryErr.message : String(retryErr);
              console.error(`Gagal kirim ${op.path}/${op.id} (retry compat) ke Firestore:`, retryErr);
              result.failedCount += 1;
              result.failedItems.push({ path: op.path, id: op.id, reason });
              continue;
            }
          }
          const reason = err instanceof Error ? err.message : String(err);
          console.error(`Gagal kirim ${op.path}/${op.id} ke Firestore:`, err);
          result.failedCount += 1;
          result.failedItems.push({ path: op.path, id: op.id, reason });
        }
      }
    }
  }

  // 6. Merge sharedMeta/lists
  const existingLists = existingListsSnap.exists()
    ? (existingListsSnap.data() as Record<string, unknown>)
    : {};
  const mergedDaily = dedupeStringList([
    Array.isArray(existingLists.customDailyCategories) ? existingLists.customDailyCategories : [],
    Array.isArray(financeStore.customDailyCategories) ? financeStore.customDailyCategories : [],
  ]);
  const mergedKhusus = dedupeStringList([
    Array.isArray(existingLists.customKhususCategories) ? existingLists.customKhususCategories : [],
    Array.isArray(financeStore.customKhususCategories) ? financeStore.customKhususCategories : [],
  ]);
  const mergedSubAgens = dedupeStringList([
    Array.isArray(existingLists.customSubAgens) ? existingLists.customSubAgens : [],
    Array.isArray(financeStore.customSubAgens) ? financeStore.customSubAgens : [],
  ]);
  if (mergedDaily.length > 0 || mergedKhusus.length > 0 || mergedSubAgens.length > 0) {
    try {
      await setDoc(doc(db, 'sharedMeta', 'lists'), {
        customDailyCategories: mergedDaily,
        customKhususCategories: mergedKhusus,
        customSubAgens: mergedSubAgens,
        updatedBy: safeUid,
        updatedAt: serverTimestamp(),
      });
      result.mergedLists = true;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('Gagal kirim sharedMeta/lists ke Firestore:', err);
      result.failedCount += 1;
      result.failedItems.push({ path: 'sharedMeta', id: 'lists', reason });
    }
  }

  return result;
}

export function sortMenus(menus: FinanceMenu[]): FinanceMenu[] {
  return [...menus].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function sortTransactionsDesc(txs: FinancialTransaction[]): FinancialTransaction[] {
  return [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

// Keep unused imports guard clean if needed
export { orderBy, where };

