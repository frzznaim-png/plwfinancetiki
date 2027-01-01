import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const COOKIE_NAME = 'tiki_plw_session';
const SESSION_IDLE_MS = 6 * 60 * 60 * 1000; // 6 hours
const TRASH_RETENTION_MS = 5 * 24 * 60 * 60 * 1000; // 5 days
const DEFAULT_BRANCH = 'Agen Utama Kota Palu';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '.data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const FINANCE_FILE = path.join(DATA_DIR, 'finance.json');
const FIREBASE_CONFIG_FILE = path.join(__dirname, 'firebase-applet-config.json');

type Role = 'direktur' | 'admin' | 'karyawan';
type AccountStatus = 'pending' | 'approved' | 'rejected' | 'revoked';
const LOCKABLE_MENUS = ['dashboard', 'sub_agen', 'khusus', 'monthly', 'annual'] as const;
type LockableMenuRoute = (typeof LOCKABLE_MENUS)[number];

interface MenuAccessRequest {
  route: LockableMenuRoute;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reason?: string;
  decidedAt?: string;
  decidedBy?: string;
}

interface FullAccessRequest {
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reason?: string;
  decidedAt?: string;
  decidedBy?: string;
}

interface FinanceStore {
  transactions: Record<string, Record<string, unknown>>;
  corporateCompanies: Record<string, Record<string, unknown>>;
  dailyNotes: Record<string, Record<string, unknown>>;
  customDailyCategories: string[];
  customKhususCategories: string[];
  customSubAgens: string[];
  customVaultCategories: string[];
  debts: Record<string, Record<string, unknown>>;
  vaultEntries: Record<string, Record<string, unknown>>;
  trashItems: Record<string, Record<string, unknown>>;
  updatedAt: number;
}

interface AccountPreferences {
  defaultPaymentMethod?: 'Transfer Bank' | 'Tunai / Kas' | 'QRIS' | 'Giro / Cek' | 'Tempo Korporat';
  autoSyncCorporateNotes?: boolean;
  weatherThemeEnabled?: boolean;
}

interface AccountRecord {
  id: string;
  username: string; // lowercase canonical
  displayName: string;
  role: Role;
  status: AccountStatus;
  passwordHash: string; // salt:scryptHex
  googleUid?: string;
  googleEmail?: string;
  googleAvatarUrl?: string;
  avatarUrl?: string;
  branch: string;
  department: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedReason?: string;
  isBuiltIn?: boolean;
  allowedMenus?: LockableMenuRoute[];
  menuRequests?: MenuAccessRequest[];
  fullAccessRequest?: FullAccessRequest;
  preferences?: AccountPreferences;
}

interface SessionRecord {
  tokenHash: string;
  accountId: string;
  username: string;
  role: Role;
  createdAt: number;
  lastActiveAt: number;
}

interface PublicAccount {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  status: AccountStatus;
  googleUid?: string;
  googleEmail?: string;
  googleAvatarUrl?: string;
  avatarUrl?: string;
  branch: string;
  department: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedReason?: string;
  isBuiltIn?: boolean;
  allowedMenus?: LockableMenuRoute[];
  menuRequests?: MenuAccessRequest[];
  fullAccessRequest?: FullAccessRequest;
  preferences?: AccountPreferences;
}

// Precomputed salted scrypt hashes (salt:hex) so plaintext passwords never appear in source.
const BUILT_IN_DIREKTUR_HASH =
  '2d07a96014ce8dbfe2aad851818d73ee:33fa6fd9a5d767c507d3abb4b8737edb6f86d4b8cfeb5fa7cc9b4fa4b27bbc5412f94cac7e19bf564e49e6b75d111a53765d9229e13ad891c34f50f5b90fd445';
const BUILT_IN_NAIM_HASH =
  'bcc090c8966bead80d6901ef5901877f:b8775a09299cd7b687bea8271d9d185eaba9487c4bc186ce554397018d14013c86bbeb00827e1f2ab308453c7d449ca63eaf0b25bf7f34c6de0cbe7e8c341a32';

let firebaseApiKey = '';
let firebaseProjectId = '';
let firebaseDatabaseId = '(default)';
try {
  const cfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8')) as {
    apiKey?: string;
    projectId?: string;
    firestoreDatabaseId?: string;
  };
  firebaseApiKey = String(cfg.apiKey || '');
  firebaseProjectId = String(cfg.projectId || '');
  if (typeof cfg.firestoreDatabaseId === 'string' && cfg.firestoreDatabaseId.trim()) {
    firebaseDatabaseId = cfg.firestoreDatabaseId.trim();
  }
} catch {
  console.warn('[auth] Could not read firebase-applet-config.json');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuf.length);
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function loadJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const nowIso = () => new Date().toISOString();

function getBuiltInAccounts(): AccountRecord[] {
  const direkturEnvPw = (process.env.DIREKTUR_PASSWORD || '').trim();
  const naimEnvPw = (process.env.NAIM_PASSWORD || '').trim();
  const ts = nowIso();
  return [
    {
      id: 'builtin_direktur',
      username: 'plw.direktur',
      displayName: 'Direktur TIKI PLW',
      role: 'direktur',
      status: 'approved',
      passwordHash: direkturEnvPw ? hashPassword(direkturEnvPw) : BUILT_IN_DIREKTUR_HASH,
      branch: 'Agen Utama Kota Palu',
      department: 'Direksi',
      createdAt: ts,
      updatedAt: ts,
      approvedAt: ts,
      approvedBy: 'system',
      isBuiltIn: true,
    },
    {
      id: 'builtin_naim',
      username: 'plw.naim',
      displayName: 'Naim (Admin Penuh)',
      role: 'admin',
      status: 'approved',
      passwordHash: naimEnvPw ? hashPassword(naimEnvPw) : BUILT_IN_NAIM_HASH,
      branch: 'Agen Utama Kota Palu',
      department: 'Manajemen Keuangan',
      createdAt: ts,
      updatedAt: ts,
      approvedAt: ts,
      approvedBy: 'plw.direktur',
      isBuiltIn: true,
    },
  ];
}

let accounts: AccountRecord[] = [];
let sessions: Record<string, SessionRecord> = {};

function initStore() {
  ensureDataDir();
  const loadedAccounts = loadJson<AccountRecord[]>(ACCOUNTS_FILE, []);
  const direkturEnvPw = (process.env.DIREKTUR_PASSWORD || '').trim();
  const naimEnvPw = (process.env.NAIM_PASSWORD || '').trim();
  const builtIns = getBuiltInAccounts().map((bi) => {
    const saved = loadedAccounts.find((a) => a.id === bi.id || a.username === bi.username);
    if (!saved) return bi;
    const hasEnvOverride =
      (bi.id === 'builtin_direktur' && Boolean(direkturEnvPw)) ||
      (bi.id === 'builtin_naim' && Boolean(naimEnvPw));
    return {
      ...bi,
      username: typeof saved.username === 'string' && saved.username.trim() ? saved.username.trim().toLowerCase() : bi.username,
      displayName: typeof saved.displayName === 'string' && saved.displayName.trim() ? saved.displayName.trim().slice(0, 100) : bi.displayName,
      passwordHash: hasEnvOverride
        ? bi.passwordHash
        : typeof saved.passwordHash === 'string' && saved.passwordHash.includes(':')
          ? saved.passwordHash
          : bi.passwordHash,
      branch: typeof saved.branch === 'string' && saved.branch.trim() ? saved.branch.trim().slice(0, 80) : bi.branch,
      department: typeof saved.department === 'string' && saved.department.trim() ? saved.department.trim().slice(0, 80) : bi.department,
      avatarUrl: typeof saved.avatarUrl === 'string' ? saved.avatarUrl : bi.avatarUrl,
      googleUid: saved.googleUid || bi.googleUid,
      googleEmail: saved.googleEmail || bi.googleEmail,
      googleAvatarUrl:
        typeof saved.googleAvatarUrl === 'string' ? saved.googleAvatarUrl : bi.googleAvatarUrl,
      preferences: saved.preferences && typeof saved.preferences === 'object' ? saved.preferences : bi.preferences,
      createdAt: saved.createdAt || bi.createdAt,
      updatedAt: saved.updatedAt || bi.updatedAt,
    };
  });
  const registered = loadedAccounts.filter((a) => !a.isBuiltIn);
  accounts = [...builtIns, ...registered];
  writeJsonAtomic(ACCOUNTS_FILE, accounts);

  const loadedSessions = loadJson<Record<string, SessionRecord>>(SESSIONS_FILE, {});
  const now = Date.now();
  const activeSessions: Record<string, SessionRecord> = {};
  for (const [key, sess] of Object.entries(loadedSessions)) {
    if (now - sess.lastActiveAt <= SESSION_IDLE_MS) {
      activeSessions[key] = sess;
    }
  }
  sessions = activeSessions;
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

function saveAccounts() {
  writeJsonAtomic(ACCOUNTS_FILE, accounts);
}

function saveSessions() {
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

function toPublicAccount(acc: AccountRecord): PublicAccount {
  return {
    id: acc.id,
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
    status: acc.status,
    googleUid: acc.googleUid,
    googleEmail: acc.googleEmail,
    googleAvatarUrl: acc.googleAvatarUrl,
    avatarUrl: acc.avatarUrl,
    branch:
      typeof acc.branch === 'string' &&
      acc.branch.trim().toLowerCase() === 'cabang utama kota palu'
        ? 'Agen Utama Kota Palu'
        : acc.branch,
    department: acc.department,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
    approvedAt: acc.approvedAt,
    approvedBy: acc.approvedBy,
    rejectedReason: acc.rejectedReason,
    isBuiltIn: acc.isBuiltIn,
    allowedMenus: Array.isArray(acc.allowedMenus) ? acc.allowedMenus : [],
    menuRequests: Array.isArray(acc.menuRequests) ? acc.menuRequests : [],
    fullAccessRequest:
      acc.fullAccessRequest && typeof acc.fullAccessRequest === 'object'
        ? acc.fullAccessRequest
        : undefined,
    preferences: acc.preferences && typeof acc.preferences === 'object' ? acc.preferences : undefined,
  };
}

function countPendingAccounts(): number {
  return accounts.filter((a) => !a.isBuiltIn && a.status === 'pending').length;
}

function countPendingMenuRequests(): number {
  let count = 0;
  for (const a of accounts) {
    if (a.isBuiltIn || a.status !== 'approved' || !Array.isArray(a.menuRequests)) continue;
    for (const r of a.menuRequests) {
      if (r.status === 'pending') count += 1;
    }
  }
  return count;
}

function countPendingFullAccessRequests(): number {
  return accounts.filter(
    (a) =>
      !a.isBuiltIn &&
      a.status === 'approved' &&
      a.role === 'karyawan' &&
      a.fullAccessRequest?.status === 'pending'
  ).length;
}

function countPendingTotal(): number {
  return countPendingAccounts() + countPendingMenuRequests() + countPendingFullAccessRequests();
}

function isLockableMenu(val: unknown): val is LockableMenuRoute {
  return typeof val === 'string' && (LOCKABLE_MENUS as readonly string[]).includes(val);
}

function canUserAccessRoute(acc: AccountRecord, route: string): boolean {
  if (acc.role === 'direktur' || acc.role === 'admin') return true;
  if (
    route === 'daily' ||
    route === 'corporate' ||
    route === 'utang' ||
    route === 'settings' ||
    route === 'guide'
  ) {
    return true;
  }
  return Array.isArray(acc.allowedMenus) && acc.allowedMenus.includes(route as LockableMenuRoute);
}

// Persistent server-side finance datastore (automatic sync fallback when Google Cloud Auth isn't linked on this domain)
let financeStore: FinanceStore = {
  transactions: {},
  corporateCompanies: {},
  dailyNotes: {},
  customDailyCategories: [],
  customKhususCategories: [],
  customSubAgens: [],
  customVaultCategories: [],
  debts: {},
  vaultEntries: {},
  trashItems: {},
  updatedAt: Date.now(),
};

function sanitizeStringList(raw: unknown, maxItems = 120, maxLen = 60): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function getRequestTzMeta(req: Request): { updatedTzId: string; updatedTz: string } {
  const rawId = typeof req.headers['x-user-timezone'] === 'string' ? req.headers['x-user-timezone'].trim() : '';
  const rawLabel =
    typeof req.headers['x-user-timezone-label'] === 'string'
      ? req.headers['x-user-timezone-label'].trim()
      : '';
  const validId = /^[A-Za-z0-9_+\-/]{2,64}$/.test(rawId) ? rawId : 'Asia/Makassar';
  const validLabel = /^[A-Za-z0-9+\-: ]{2,16}$/.test(rawLabel)
    ? rawLabel
    : validId === 'Asia/Jakarta' || validId === 'Asia/Pontianak'
      ? 'WIB'
      : validId === 'Asia/Jayapura'
        ? 'WIT'
        : 'WITA';
  return { updatedTzId: validId, updatedTz: validLabel };
}

function isFutureDateBeyondTolerance(dateStr: string): boolean {
  // Allow up to UTC+14 (tomorrow relative to UTC) so WITA/WIT users never hit false rejections
  const maxAllowed = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return dateStr > maxAllowed;
}

const LEGACY_CORP_NOTE_START = '--- Pengiriman Corporate (Otomatis) ---';
const LEGACY_CORP_NOTE_END = '--- Akhir Pengiriman Corporate ---';
const CORP_NOTE_LINE_REGEX = /^Pengiriman Corporate\s+(Perusahaan\s+.+?)\s+Resi\s+(.+?)\s+(?:sebesar\s+)?(Rp\s+[\d.]+)$/i;
const COD_NOTE_LINE_REGEX = /^Pengiriman COD\s+((?:Tujuan|Penerima)\s+.+?)\s+Resi\s+(.+?)\s+(?:sebesar\s+)?(Rp\s+[\d.]+)$/i;

function isServerCorporateShipmentTx(tx: Record<string, unknown>): boolean {
  const idLower = String(tx.id || '').toLowerCase();
  if (idLower.startsWith('daily_pin_') && idLower.endsWith('_pengiriman_corporate')) {
    return false;
  }
  const catLower = String(tx.category || '').trim().toLowerCase();
  if (catLower === 'pengiriman corporate' || catLower === 'pemasukan pengiriman corporate') {
    return true;
  }
  const descLower = String(tx.description || '').trim().toLowerCase();
  return descLower === 'pengiriman corporate' || descLower === 'pemasukan pengiriman corporate';
}

function isServerCodShipmentTx(tx: Record<string, unknown>): boolean {
  const idLower = String(tx.id || '').toLowerCase();
  if (idLower.startsWith('daily_pin_') && idLower.endsWith('_pengiriman_cod')) {
    return false;
  }
  const catLower = String(tx.category || '').trim().toLowerCase();
  if (catLower === 'pengiriman cod' || catLower === 'pemasukan pengiriman cod') {
    return true;
  }
  const descLower = String(tx.description || '').trim().toLowerCase();
  return descLower === 'pengiriman cod' || descLower === 'pemasukan pengiriman cod';
}

function resolveCorporateCompanyLabel(tx: Record<string, unknown>): string {
  const companyId = typeof tx.companyId === 'string' ? tx.companyId.trim() : '';
  const companyDoc = companyId ? financeStore.corporateCompanies[companyId] : undefined;
  const rawName = String(companyDoc?.name || tx.description || '').trim();
  const cleaned = rawName
    .replace(/^pengiriman\s+corporate\s*/i, '')
    .replace(/^perusahaan\s+/i, '')
    .trim();
  return cleaned ? `Perusahaan ${cleaned}` : 'Perusahaan -';
}

function resolveCodRecipientLabel(tx: Record<string, unknown>): string {
  const rawName = String(tx.destination || tx.description || tx.recipient || '').trim();
  const cleaned = rawName
    .replace(/^pengiriman\s+cod\s*/i, '')
    .replace(/^(?:tujuan|penerima)\s+/i, '')
    .trim();
  return cleaned ? `Tujuan ${cleaned}` : 'Tujuan -';
}

function buildCorporateNoteLines(dateISO: string): string[] {
  const items = Object.values(financeStore.transactions)
    .filter((tx) => String(tx.date || '') === dateISO && isServerCorporateShipmentTx(tx))
    .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));
  return items.map((tx) => {
    const companyPart = resolveCorporateCompanyLabel(tx);
    const resiPart = String(tx.resi || tx.referenceNo || '').trim() || '-';
    const amt = Math.max(0, Math.round(Number(tx.amount || 0)));
    return `Pengiriman Corporate ${companyPart} Resi ${resiPart} sebesar Rp ${amt.toLocaleString('id-ID')}`;
  });
}

function buildCodNoteLines(dateISO: string): string[] {
  const items = Object.values(financeStore.transactions)
    .filter((tx) => String(tx.date || '') === dateISO && isServerCodShipmentTx(tx))
    .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));
  return items.map((tx) => {
    const recipientPart = resolveCodRecipientLabel(tx);
    const resiPart = String(tx.resi || tx.referenceNo || '').trim() || '-';
    const amt = Math.max(0, Math.round(Number(tx.amount || 0)));
    return `Pengiriman COD ${recipientPart} Resi ${resiPart} sebesar Rp ${amt.toLocaleString('id-ID')}`;
  });
}

function stripCorporateNoteLines(content: string): string {
  const escapedStart = LEGACY_CORP_NOTE_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedEnd = LEGACY_CORP_NOTE_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withoutLegacy = content.replace(
    new RegExp(`\\n?${escapedStart}[\\s\\S]*?${escapedEnd}\\n?`, 'g'),
    '\n'
  );
  const manualLines = withoutLegacy
    .split(/\r?\n/)
    .filter(
      (line) =>
        !CORP_NOTE_LINE_REGEX.test(line.trim()) && !COD_NOTE_LINE_REGEX.test(line.trim())
    );
  while (manualLines.length > 0 && manualLines[0].trim() === '') manualLines.shift();
  while (manualLines.length > 0 && manualLines[manualLines.length - 1].trim() === '') manualLines.pop();
  return manualLines.join('\n').trim();
}

function mergeManualNoteWithCorporate(manualContent: string, dateISO: string): string {
  const manualClean = stripCorporateNoteLines(manualContent);
  const lockedLines = [...buildCorporateNoteLines(dateISO), ...buildCodNoteLines(dateISO)];
  if (lockedLines.length === 0) return manualClean.slice(0, 5000);
  const block = lockedLines.join('\n');
  if (!manualClean) return block.slice(0, 5000);
  const maxManual = Math.max(0, 5000 - block.length - 1);
  return `${block}\n${manualClean.slice(0, maxManual)}`;
}

function syncCorporateToDailyNote(
  dateISO: string,
  actor?: { id: string; googleUid?: string; displayName: string },
  tzMeta?: { updatedTz: string; updatedTzId: string },
  broadcast = true
): Record<string, unknown> | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const existing = financeStore.dailyNotes[dateISO] as Record<string, unknown> | undefined;
  const currentContent = typeof existing?.content === 'string' ? existing.content : '';
  const merged = mergeManualNoteWithCorporate(currentContent, dateISO);
  if (merged === currentContent) return null;

  if (!merged && !existing) return null;

  const note: Record<string, unknown> = {
    date: dateISO,
    content: merged,
    updatedBy: actor ? actor.googleUid || actor.id : String(existing?.updatedBy || 'system'),
    updatedByName: actor ? actor.displayName : String(existing?.updatedByName || 'Sistem Corporate'),
    updatedTz: tzMeta?.updatedTz || String(existing?.updatedTz || 'WITA'),
    updatedTzId: tzMeta?.updatedTzId || String(existing?.updatedTzId || 'Asia/Makassar'),
    updatedAtMs: Date.now(),
  };
  financeStore.dailyNotes[dateISO] = note;
  saveFinanceStore();

  if (broadcast) {
    broadcastLiveEvent('note:updated', {
      note,
      actorId: actor?.id || 'system',
      actorName: actor?.displayName || 'Sistem Corporate',
      updatedAt: financeStore.updatedAt,
    });
  }
  return note;
}

function initFinanceStore() {
  ensureDataDir();
  const loaded = loadJson<Partial<FinanceStore>>(FINANCE_FILE, {});
  financeStore = {
    transactions:
      loaded.transactions && typeof loaded.transactions === 'object' ? loaded.transactions : {},
    corporateCompanies:
      loaded.corporateCompanies && typeof loaded.corporateCompanies === 'object'
        ? loaded.corporateCompanies
        : {},
    dailyNotes: loaded.dailyNotes && typeof loaded.dailyNotes === 'object' ? loaded.dailyNotes : {},
    customDailyCategories: sanitizeStringList(loaded.customDailyCategories),
    customKhususCategories: sanitizeStringList(loaded.customKhususCategories),
    customSubAgens: sanitizeStringList(loaded.customSubAgens),
    customVaultCategories: sanitizeStringList(loaded.customVaultCategories),
    debts: loaded.debts && typeof loaded.debts === 'object' ? loaded.debts : {},
    vaultEntries:
      loaded.vaultEntries && typeof loaded.vaultEntries === 'object' ? loaded.vaultEntries : {},
    trashItems:
      loaded.trashItems && typeof loaded.trashItems === 'object' ? loaded.trashItems : {},
    updatedAt: typeof loaded.updatedAt === 'number' ? loaded.updatedAt : Date.now(),
  };
  // Ensure existing corporate shipment dates are synced cleanly into dailyNotes
  const corpDates = new Set<string>();
  for (const tx of Object.values(financeStore.transactions)) {
    if (
      (isServerCorporateShipmentTx(tx) || isServerCodShipmentTx(tx)) &&
      typeof tx.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
    ) {
      corpDates.add(tx.date);
    }
  }
  for (const d of corpDates) {
    const existing = financeStore.dailyNotes[d] as Record<string, unknown> | undefined;
    const cur = typeof existing?.content === 'string' ? existing.content : '';
    const merged = mergeManualNoteWithCorporate(cur, d);
    if (merged !== cur) {
      financeStore.dailyNotes[d] = {
        date: d,
        content: merged,
        updatedBy: String(existing?.updatedBy || 'system'),
        updatedByName: String(existing?.updatedByName || 'Sistem Corporate'),
        updatedTz: String(existing?.updatedTz || 'WITA'),
        updatedTzId: String(existing?.updatedTzId || 'Asia/Makassar'),
        updatedAtMs: Date.now(),
      };
    }
  }
  purgeExpiredTrashItems(false);
  writeJsonAtomic(FINANCE_FILE, financeStore);
}

function purgeExpiredTrashItems(shouldBroadcast = false): number {
  if (!financeStore?.trashItems) return 0;
  const now = Date.now();
  let removed = 0;
  for (const [id, item] of Object.entries(financeStore.trashItems)) {
    const deletedAtMs = Number(item?.deletedAtMs || 0);
    // Only auto-purge un-restored or all expired trash items older than 5 days
    if (deletedAtMs > 0 && now - deletedAtMs >= TRASH_RETENTION_MS) {
      delete financeStore.trashItems[id];
      removed += 1;
    }
  }
  if (removed > 0) {
    saveFinanceStore();
    if (shouldBroadcast) {
      broadcastLiveEvent('trash:updated', {
        actorId: 'system',
        actorName: 'Sistem',
        updatedAt: financeStore.updatedAt,
      });
    }
  }
  return removed;
}

function saveFinanceStore() {
  financeStore.updatedAt = Date.now();
  writeJsonAtomic(FINANCE_FILE, financeStore);
}

function sanitizeSafeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function revokeSessionsForAccount(accountId: string) {
  let changed = false;
  for (const [tokenHash, sess] of Object.entries(sessions)) {
    if (sess.accountId === accountId) {
      delete sessions[tokenHash];
      changed = true;
    }
  }
  if (changed) saveSessions();
}

function pruneExpiredSessions() {
  const now = Date.now();
  let changed = false;
  for (const [tokenHash, sess] of Object.entries(sessions)) {
    if (now - sess.lastActiveAt > SESSION_IDLE_MS) {
      delete sessions[tokenHash];
      changed = true;
    }
  }
  if (changed) saveSessions();
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return req.secure || proto === 'https';
}

function setSessionCookie(req: Request, res: Response, rawToken: string) {
  const maxAgeSec = Math.floor(SESSION_IDLE_MS / 1000);
  const secure = isHttpsRequest(req);
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const secure = isHttpsRequest(req);
  const attrs = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getActiveSession(req: Request): { session: SessionRecord; account: AccountRecord; expired?: boolean } | null {
  const cookies = parseCookies(req);
  const rawToken = cookies[COOKIE_NAME];
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const sess = sessions[tokenHash];
  if (!sess) return null;
  const now = Date.now();
  if (now - sess.lastActiveAt > SESSION_IDLE_MS) {
    delete sessions[tokenHash];
    saveSessions();
    return { session: sess, account: null as unknown as AccountRecord, expired: true };
  }
  const account = accounts.find((a) => a.id === sess.accountId);
  if (!account || account.status !== 'approved') {
    delete sessions[tokenHash];
    saveSessions();
    return null;
  }
  return { session: sess, account };
}

function checkCsrf(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  const xrw = String(req.headers['x-requested-with'] || '');
  if (xrw === 'XMLHttpRequest') {
    next();
    return;
  }
  const origin = String(req.headers.origin || '');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to deny
    }
  }
  res.status(403).json({ error: 'Permintaan tidak diizinkan (CSRF check gagal).' });
}

interface VerifiedGoogleUser {
  localId: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
  photoUrl?: string;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedGoogleUser | null> {
  if (!firebaseApiKey || !idToken || idToken.length > 8192) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email) return null;
    return {
      localId: u.localId,
      email: u.email,
      emailVerified: Boolean(u.emailVerified),
      displayName: u.displayName,
      photoUrl: u.photoUrl,
    };
  } catch {
    return null;
  }
}

// ---------- Cloud Firestore REST Helpers (caller-scoped Bearer idToken, zero IAM required) ----------
function firestoreBaseUrl(): string | null {
  if (!firebaseProjectId || !firebaseDatabaseId) return null;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents`;
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map((item) => decodeFirestoreValue(item)) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields;
    if (!fields || typeof fields !== 'object') return {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(fv);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(docObj: unknown): Record<string, unknown> | null {
  if (!docObj || typeof docObj !== 'object') return null;
  const fields = (docObj as { fields?: Record<string, unknown> }).fields;
  if (!fields || typeof fields !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    const decoded = decodeFirestoreValue(v);
    if (decoded !== undefined) out[k] = decoded;
  }
  return out;
}

function isSafeRasterAvatarDataUrl(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.length >= 24 &&
    raw.length <= 400_000 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(raw)
  );
}

async function fetchFirestoreDocWithToken(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<Record<string, unknown> | null> {
  const base = firestoreBaseUrl();
  if (!base || !idToken || !/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return null;
  try {
    const resp = await fetch(`${base}/${collectionName}/${encodeURIComponent(docId)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return decodeFirestoreDoc(json);
  } catch {
    return null;
  }
}

async function queryFirestoreAccountsByGoogleUid(
  googleUid: string,
  idToken: string
): Promise<Record<string, unknown>[]> {
  const base = firestoreBaseUrl();
  if (!base || !idToken || !googleUid) return [];
  try {
    const resp = await fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'appAccounts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'googleUid' },
              op: 'EQUAL',
              value: { stringValue: googleUid },
            },
          },
          limit: 5,
        },
      }),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{ document?: unknown }>;
    if (!Array.isArray(rows)) return [];
    return rows
      .map((r) => decodeFirestoreDoc(r.document))
      .filter((d): d is Record<string, unknown> => Boolean(d));
  } catch {
    return [];
  }
}

async function listFirestoreCollectionWithToken(
  collectionName: string,
  idToken: string,
  pageSize = 200
): Promise<{ ok: boolean; status: number; docs: Record<string, unknown>[]; errorDetail?: string }> {
  const base = firestoreBaseUrl();
  if (!base || !idToken) {
    return { ok: false, status: 500, docs: [], errorDetail: 'Missing Firestore config or token' };
  }
  const safeLimit = Math.min(300, Math.max(1, pageSize));
  try {
    // Use :runQuery so Firestore Enterprise evaluates rules identically to the JS SDK limit() query
    const resp = await fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          limit: safeLimit,
        },
      }),
    });
    if (!resp.ok) {
      let errorDetail = '';
      try {
        const errText = await resp.text();
        errorDetail = errText.slice(0, 300);
        console.warn(`[cloud-sync] runQuery ${collectionName} failed (${resp.status}):`, errorDetail);
      } catch {
        // Ignore body parse error
      }
      return { ok: false, status: resp.status, docs: [], errorDetail };
    }
    const rows = (await resp.json()) as Array<{ document?: unknown }>;
    const rawDocs = Array.isArray(rows) ? rows.map((r) => r.document).filter(Boolean) : [];
    const docs = rawDocs
      .map((d) => decodeFirestoreDoc(d))
      .filter((d): d is Record<string, unknown> => Boolean(d));
    return { ok: true, status: 200, docs };
  } catch (err) {
    const errorDetail = err instanceof Error ? err.message : String(err);
    console.warn(`[cloud-sync] runQuery ${collectionName} exception:`, errorDetail);
    return { ok: false, status: 502, docs: [], errorDetail };
  }
}

function isValidScryptHash(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.length === 161 &&
    /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(raw)
  );
}

function isBuiltInAccountId(accountId: string): boolean {
  return accountId === 'builtin_direktur' || accountId === 'builtin_naim';
}

async function upsertRegistrationAppAccountWithToken(
  account: AccountRecord,
  idToken: string
): Promise<boolean> {
  const base = firestoreBaseUrl();
  if (!base || !idToken || !account.googleUid || isBuiltInAccountId(account.id)) return false;
  const fields: Record<string, unknown> = {
    id: { stringValue: account.id },
    username: { stringValue: account.username },
    displayName: { stringValue: account.displayName },
    role: { stringValue: 'karyawan' },
    status: { stringValue: 'pending' },
    googleUid: { stringValue: account.googleUid },
    hasCustomAvatar: { booleanValue: false },
    branch: { stringValue: account.branch },
    department: { stringValue: account.department },
    createdAt: { stringValue: account.createdAt },
    updatedAt: { stringValue: account.updatedAt },
    isBuiltIn: { booleanValue: false },
    allowedMenus: { arrayValue: {} },
  };
  if (account.googleEmail) {
    fields.googleEmail = { stringValue: account.googleEmail };
  }
  if (account.googleAvatarUrl) {
    fields.googleAvatarUrl = { stringValue: account.googleAvatarUrl };
  }
  try {
    const resp = await fetch(`${base}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `projects/${firebaseProjectId}/databases/${firebaseDatabaseId}/documents/appAccounts/${account.id}`,
              fields,
            },
            updateTransforms: [{ fieldPath: 'syncedAt', setToServerValue: 'REQUEST_TIME' }],
          },
        ],
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

async function upsertAccountCredentialWithToken(
  account: AccountRecord,
  idToken: string
): Promise<boolean> {
  const base = firestoreBaseUrl();
  if (
    !base ||
    !idToken ||
    account.isBuiltIn ||
    isBuiltInAccountId(account.id) ||
    !account.googleUid ||
    !isValidScryptHash(account.passwordHash)
  ) {
    return false;
  }
  try {
    const resp = await fetch(`${base}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `projects/${firebaseProjectId}/databases/${firebaseDatabaseId}/documents/accountCredentials/${account.id}`,
              fields: {
                id: { stringValue: account.id },
                googleUid: { stringValue: account.googleUid },
                passwordHash: { stringValue: account.passwordHash },
              },
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          },
        ],
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

async function fetchAccountCredentialWithToken(
  accountId: string,
  expectedGoogleUid: string,
  idToken: string
): Promise<{ passwordHash: string; updatedAtMs: number } | null> {
  if (!accountId || !expectedGoogleUid || !idToken || isBuiltInAccountId(accountId)) return null;
  const doc = await fetchFirestoreDocWithToken('accountCredentials', accountId, idToken);
  if (!doc) return null;
  if (doc.id !== accountId || doc.googleUid !== expectedGoogleUid) return null;
  if (!isValidScryptHash(doc.passwordHash)) return null;
  const updatedAtMs =
    typeof doc.updatedAt === 'string' ? Date.parse(doc.updatedAt) || 0 : 0;
  return { passwordHash: doc.passwordHash, updatedAtMs };
}

async function deleteFirestoreDocWithToken(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<boolean> {
  const base = firestoreBaseUrl();
  if (!base || !idToken || !/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return false;
  try {
    const resp = await fetch(`${base}/${collectionName}/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return resp.ok || resp.status === 404;
  } catch {
    return false;
  }
}

function sanitizeAllowedMenusFromCloud(raw: unknown): LockableMenuRoute[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(LOCKABLE_MENUS);
  return raw
    .filter((item): item is string => typeof item === 'string' && validSet.has(item))
    .slice(0, LOCKABLE_MENUS.length) as LockableMenuRoute[];
}

function sanitizeMenuRequestsFromCloud(raw: unknown): MenuAccessRequest[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(LOCKABLE_MENUS);
  const out: MenuAccessRequest[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (typeof r.route !== 'string' || !validSet.has(r.route)) continue;
    const status = r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending';
    out.push({
      route: r.route as LockableMenuRoute,
      status,
      requestedAt: typeof r.requestedAt === 'string' ? r.requestedAt : nowIso(),
      ...(typeof r.reason === 'string' ? { reason: r.reason.slice(0, 200) } : {}),
      ...(typeof r.decidedAt === 'string' ? { decidedAt: r.decidedAt } : {}),
      ...(typeof r.decidedBy === 'string' ? { decidedBy: r.decidedBy.slice(0, 100) } : {}),
    });
  }
  return out;
}

function sanitizeFullAccessRequestFromCloud(raw: unknown): FullAccessRequest | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const f = raw as Record<string, unknown>;
  const status = f.status === 'approved' || f.status === 'rejected' ? f.status : 'pending';
  return {
    status,
    requestedAt: typeof f.requestedAt === 'string' ? f.requestedAt : nowIso(),
    ...(typeof f.reason === 'string' ? { reason: f.reason.slice(0, 200) } : {}),
    ...(typeof f.decidedAt === 'string' ? { decidedAt: f.decidedAt } : {}),
    ...(typeof f.decidedBy === 'string' ? { decidedBy: f.decidedBy.slice(0, 100) } : {}),
  };
}

function sanitizePreferencesFromCloud(raw: unknown): AccountPreferences | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const p = raw as Record<string, unknown>;
  const prefs: AccountPreferences = {};
  if (
    p.defaultPaymentMethod === 'Transfer Bank' ||
    p.defaultPaymentMethod === 'Tunai / Kas' ||
    p.defaultPaymentMethod === 'QRIS' ||
    p.defaultPaymentMethod === 'Giro / Cek' ||
    p.defaultPaymentMethod === 'Tempo Korporat'
  ) {
    prefs.defaultPaymentMethod = p.defaultPaymentMethod;
  }
  if (typeof p.autoSyncCorporateNotes === 'boolean') {
    prefs.autoSyncCorporateNotes = p.autoSyncCorporateNotes;
  }
  if (typeof p.weatherThemeEnabled === 'boolean') {
    prefs.weatherThemeEnabled = p.weatherThemeEnabled;
  }
  return Object.keys(prefs).length > 0 ? prefs : undefined;
}

function sanitizeCloudAccountToRecord(
  raw: Record<string, unknown>,
  existing?: AccountRecord,
  avatarDataUrl?: string
): AccountRecord | null {
  const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!rawId || !/^[a-zA-Z0-9_-]{1,128}$/.test(rawId)) return null;

  const isTargetBuiltIn =
    existing?.isBuiltIn === true || rawId === 'builtin_direktur' || rawId === 'builtin_naim';

  const rawUsername = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
  const validUsername = validateUsername(rawUsername);
  const finalUsername = existing?.isBuiltIn
    ? validUsername.ok
      ? validUsername.value
      : existing.username
    : validUsername.ok
      ? validUsername.value
      : existing?.username || '';
  if (!finalUsername) return null;

  const displayName =
    typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim().slice(0, 100)
      : existing?.displayName || finalUsername;

  const branch =
    typeof raw.branch === 'string' && raw.branch.trim()
      ? raw.branch.trim().slice(0, 80)
      : existing?.branch || 'Agen Utama Kota Palu';

  const department =
    typeof raw.department === 'string' && raw.department.trim()
      ? raw.department.trim().slice(0, 80)
      : existing?.department || 'Operasional Cabang';

  // Never allow cloud records to elevate a non-built-in account to 'direktur'
  let role: Role = existing?.role || 'karyawan';
  if (isTargetBuiltIn && existing) {
    role = existing.role;
  } else if (raw.role === 'admin' || raw.role === 'karyawan') {
    role = raw.role;
  }

  let status: AccountStatus = existing?.status || 'pending';
  if (isTargetBuiltIn) {
    status = 'approved';
  } else if (
    raw.status === 'approved' ||
    raw.status === 'rejected' ||
    raw.status === 'revoked' ||
    raw.status === 'pending'
  ) {
    status = raw.status;
  }

  const ts = nowIso();
  const nextAvatar = isSafeRasterAvatarDataUrl(avatarDataUrl)
    ? avatarDataUrl
    : existing?.avatarUrl;

  return {
    id: existing?.id || rawId,
    username: finalUsername,
    displayName,
    role,
    status,
    // Preserve working local passwordHash; for newly restored cloud-only accounts use random unusable hash
    passwordHash: existing?.passwordHash || hashPassword(crypto.randomBytes(32).toString('hex')),
    googleUid:
      typeof raw.googleUid === 'string' && raw.googleUid.trim()
        ? raw.googleUid.trim().slice(0, 128)
        : existing?.googleUid,
    googleEmail:
      typeof raw.googleEmail === 'string' && raw.googleEmail.trim()
        ? raw.googleEmail.trim().slice(0, 160)
        : existing?.googleEmail,
    googleAvatarUrl:
      typeof raw.googleAvatarUrl === 'string' && raw.googleAvatarUrl.length <= 500
        ? raw.googleAvatarUrl
        : existing?.googleAvatarUrl,
    avatarUrl: nextAvatar,
    branch,
    department,
    createdAt:
      existing?.createdAt ||
      (typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt.slice(0, 64) : ts),
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt.slice(0, 64) : ts,
    approvedAt:
      typeof raw.approvedAt === 'string' && raw.approvedAt
        ? raw.approvedAt.slice(0, 64)
        : existing?.approvedAt,
    approvedBy:
      typeof raw.approvedBy === 'string' && raw.approvedBy
        ? raw.approvedBy.slice(0, 100)
        : existing?.approvedBy,
    rejectedReason:
      typeof raw.rejectedReason === 'string' && raw.rejectedReason
        ? raw.rejectedReason.slice(0, 240)
        : existing?.rejectedReason,
    isBuiltIn: isTargetBuiltIn || undefined,
    allowedMenus: isTargetBuiltIn ? [] : sanitizeAllowedMenusFromCloud(raw.allowedMenus),
    menuRequests: isTargetBuiltIn ? [] : sanitizeMenuRequestsFromCloud(raw.menuRequests),
    fullAccessRequest: isTargetBuiltIn
      ? undefined
      : sanitizeFullAccessRequestFromCloud(raw.fullAccessRequest),
    preferences: sanitizePreferencesFromCloud(raw.preferences) || existing?.preferences,
  };
}

function validateUsername(raw: string): { ok: boolean; value: string; error?: string } {
  const value = raw.trim().toLowerCase();
  if (value.length < 3 || value.length > 32) {
    return { ok: false, value, error: 'Username harus terdiri dari 3 hingga 32 karakter.' };
  }
  if (!/^[a-z0-9._-]+$/.test(value)) {
    return { ok: false, value, error: 'Username hanya boleh berisi huruf, angka, titik (.), garis bawah (_), atau strip (-).' };
  }
  return { ok: true, value };
}

// ---------- Initialize store ----------
initStore();
initFinanceStore();

// ---------- Real-Time Live Finance Hub (Authenticated Server-Sent Events) ----------
interface LiveSseClient {
  id: string;
  accountId: string;
  tokenHash: string;
  res: Response;
  connectedAt: number;
}

const liveClients = new Map<string, LiveSseClient>();

function writeSseEvent(res: Response, event: string, data: unknown): boolean {
  try {
    if (res.writableEnded || res.destroyed) return false;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

function getLiveAccount(client: LiveSseClient): AccountRecord | null {
  const session = sessions[client.tokenHash];
  if (!session) return null;
  if (Date.now() - session.lastActiveAt > SESSION_IDLE_MS) return null;
  const account = accounts.find((a) => a.id === session.accountId);
  if (!account) return null;
  if (!account.isBuiltIn && account.status !== 'approved') return null;
  return account;
}

function broadcastLiveEvent(
  event: string,
  payload: unknown,
  options?: {
    requireKhusus?: boolean;
    onlyManagersOrAccountId?: string;
  }
) {
  for (const [clientId, client] of liveClients.entries()) {
    const acc = getLiveAccount(client);
    if (!acc) {
      try {
        client.res.end();
      } catch {
        // ignore
      }
      liveClients.delete(clientId);
      continue;
    }
    if (options?.requireKhusus && !canUserAccessRoute(acc, 'khusus')) {
      continue;
    }
    if (options?.onlyManagersOrAccountId) {
      const isManager = acc.role === 'direktur' || acc.role === 'admin';
      if (!isManager && acc.id !== options.onlyManagersOrAccountId) {
        continue;
      }
    }
    const ok = writeSseEvent(client.res, event, payload);
    if (!ok) {
      liveClients.delete(clientId);
    }
  }
}

function closeStreamsForAccount(accountId: string, reason: string) {
  for (const [clientId, client] of liveClients.entries()) {
    if (client.accountId === accountId) {
      writeSseEvent(client.res, 'session:revoked', { reason });
      try {
        client.res.end();
      } catch {
        // ignore
      }
      liveClients.delete(clientId);
    }
  }
}

function broadcastAvatarUpdated(account: AccountRecord) {
  broadcastLiveEvent('avatar:updated', {
    id: account.id,
    googleUid: account.googleUid,
    username: account.username,
    displayName: account.displayName,
    avatarUrl: account.avatarUrl || account.googleAvatarUrl || undefined,
    updatedAt: Date.now(),
  });
}

function broadcastAccountsUpdated(kind: 'pending' | 'account' | 'menu', targetAccountId?: string) {
  broadcastLiveEvent(
    'accounts:updated',
    {
      kind,
      targetAccountId,
      pendingCount: countPendingTotal(),
      updatedAt: Date.now(),
    },
    { onlyManagersOrAccountId: targetAccountId }
  );
}

// Periodic keepalive ping so proxies never close idle SSE connections
setInterval(() => {
  for (const [clientId, client] of liveClients.entries()) {
    const acc = getLiveAccount(client);
    if (!acc) {
      writeSseEvent(client.res, 'session:revoked', { reason: 'Sesi berakhir.' });
      try {
        client.res.end();
      } catch {
        // ignore
      }
      liveClients.delete(clientId);
      continue;
    }
    try {
      if (client.res.writableEnded || client.res.destroyed) {
        liveClients.delete(clientId);
      } else {
        client.res.write(': ping\n\n');
      }
    } catch {
      liveClients.delete(clientId);
    }
  }
}, 25_000).unref();

const app = express();
app.set('trust proxy', 1);

// Profile photo update for any authenticated account (route-scoped body limit)
app.post(
  '/api/auth/avatar',
  express.json({ limit: '512kb' }),
  checkCsrf,
  (req, res) => {
    const active = getActiveSession(req);
    if (!active || active.expired) {
      clearSessionCookie(req, res);
      res.status(401).json({
        error: 'Sesi Anda telah berakhir. Silakan login kembali.',
        expired: true,
      });
      return;
    }

    const body = (req.body || {}) as { avatarDataUrl?: unknown };
    const raw = body.avatarDataUrl;

    if (raw === null || raw === '') {
      active.account.avatarUrl = undefined;
      active.account.updatedAt = nowIso();
      saveAccounts();
      broadcastAvatarUpdated(active.account);
      res.json({ ok: true, user: toPublicAccount(active.account) });
      return;
    }

    if (typeof raw !== 'string') {
      res.status(400).json({ error: 'Format foto profil tidak valid.' });
      return;
    }

    const trimmed = raw.trim();
    const isSafeImageDataUrl =
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
    if (!isSafeImageDataUrl) {
      res.status(400).json({
        error: 'Foto profil harus berupa gambar JPG, PNG, atau WebP.',
      });
      return;
    }

    if (trimmed.length > 350_000) {
      res.status(400).json({
        error: 'Ukuran foto terlalu besar. Gunakan foto yang lebih kecil.',
      });
      return;
    }

    active.account.avatarUrl = trimmed;
    active.account.updatedAt = nowIso();
    saveAccounts();
    broadcastAvatarUpdated(active.account);
    res.json({ ok: true, user: toPublicAccount(active.account) });
  }
);

// Public-to-authenticated-users avatar directory (no passwords, emails, or sensitive fields)
app.get('/api/accounts/avatars', (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({
      error: 'Sesi Anda telah berakhir. Silakan login kembali.',
      expired: true,
    });
    return;
  }
  const list = accounts
    .filter((a) => a.status === 'approved' || a.isBuiltIn)
    .map((a) => ({
      id: a.id,
      googleUid: a.googleUid,
      username: a.username,
      displayName: a.displayName,
      avatarUrl: a.avatarUrl || a.googleAvatarUrl || undefined,
    }));
  res.json({ ok: true, avatars: list });
});

// Full backup restore endpoint (route-scoped 20MB JSON body limit, Direktur/Admin only)
app.post(
  '/api/data/backup/restore',
  express.json({ limit: '20mb' }),
  checkCsrf,
  (req, res) => {
    const active = getActiveSession(req);
    if (!active || active.expired) {
      clearSessionCookie(req, res);
      res.status(401).json({
        error: 'Sesi Anda telah berakhir. Silakan login kembali.',
        expired: true,
      });
      return;
    }
    const actor = active.account;
    if (actor.status !== 'approved' || (actor.role !== 'direktur' && actor.role !== 'admin')) {
      res.status(403).json({
        error: 'Hanya Direktur atau Admin yang dapat memulihkan cadangan data.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawFinance = body.financeStore as Record<string, unknown> | undefined;
    const rawAccounts = Array.isArray(body.accounts) ? (body.accounts as Record<string, unknown>[]) : [];
    if (!rawFinance || typeof rawFinance !== 'object') {
      res.status(400).json({ error: 'Format berkas cadangan tidak valid (financeStore tidak ditemukan).' });
      return;
    }

    const isPlainObj = (v: unknown): v is Record<string, unknown> =>
      Boolean(v) && typeof v === 'object' && !Array.isArray(v);

    const normalizeBranchName = (raw: unknown): string => {
      const s = typeof raw === 'string' ? raw.trim() : '';
      if (!s || s.toLowerCase() === 'cabang utama kota palu') return DEFAULT_BRANCH;
      return s.slice(0, 80);
    };

    const normalizeTxRecord = (tx: Record<string, unknown>): Record<string, unknown> => {
      const next: Record<string, unknown> = { ...tx };
      if ('branch' in next || typeof next.menuId === 'string') {
        next.branch = normalizeBranchName(next.branch);
      }
      return next;
    };

    const normalizeTrashRecord = (item: Record<string, unknown>): Record<string, unknown> => {
      const next: Record<string, unknown> = { ...item };
      if (isPlainObj(next.snapshot)) {
        next.snapshot = normalizeTxRecord(next.snapshot);
      }
      if (Array.isArray(next.relatedSnapshots)) {
        next.relatedSnapshots = next.relatedSnapshots.map((s) =>
          isPlainObj(s) ? normalizeTxRecord(s) : s
        );
      }
      return next;
    };

    // Merge accounts safely:
    // - Built-in accounts (plw.direktur, plw.naim) keep latest system defaults (passwordHash, role, status, branch)
    // - Other registered accounts (e.g., wilda.plw19) are preserved intact and normalized to latest branch name
    let restoredAccounts = 0;
    if (rawAccounts.length > 0) {
      const nextById = new Map<string, AccountRecord>();
      for (const existing of accounts) {
        nextById.set(existing.id, {
          ...existing,
          branch: normalizeBranchName(existing.branch),
        });
      }
      for (const raw of rawAccounts) {
        if (!isPlainObj(raw)) continue;
        const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
        const username = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
        if (!id || !username) continue;
        const existing = nextById.get(id);
        if (existing?.isBuiltIn || isBuiltInAccountId(id)) {
          const target = existing;
          if (!target) continue;
          nextById.set(target.id, {
            ...target,
            // Preserve latest built-in username, role, status, passwordHash, and Agen Utama Kota Palu branch
            displayName:
              target.displayName ||
              (typeof raw.displayName === 'string' && raw.displayName.trim()
                ? raw.displayName.trim().slice(0, 100)
                : target.displayName),
            branch: DEFAULT_BRANCH,
            department: target.department,
            avatarUrl: target.avatarUrl || (typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined),
            googleEmail: target.googleEmail || (typeof raw.googleEmail === 'string' ? raw.googleEmail : undefined),
            googleUid: target.googleUid || (typeof raw.googleUid === 'string' ? raw.googleUid : undefined),
            preferences: target.preferences || (isPlainObj(raw.preferences) ? (raw.preferences as AccountPreferences) : undefined),
            updatedAt: new Date().toISOString(),
          });
          restoredAccounts += 1;
        } else if (
          !existing &&
          ((typeof raw.passwordHash === 'string' && raw.passwordHash.includes(':')) ||
            (typeof raw.googleUid === 'string' && raw.googleUid.trim()))
        ) {
          nextById.set(id, {
            ...(raw as unknown as AccountRecord),
            id,
            username,
            branch: normalizeBranchName(raw.branch),
            isBuiltIn: false,
          });
          restoredAccounts += 1;
        } else if (existing) {
          nextById.set(id, {
            ...existing,
            ...(raw as unknown as AccountRecord),
            id: existing.id,
            username,
            branch: normalizeBranchName(raw.branch),
            isBuiltIn: false,
            updatedAt: new Date().toISOString(),
          });
          restoredAccounts += 1;
        }
      }
      accounts = Array.from(nextById.values());
      saveAccounts();
    }

    const nextTxRaw = isPlainObj(rawFinance.transactions)
      ? (rawFinance.transactions as Record<string, Record<string, unknown>>)
      : financeStore.transactions;
    const nextTx: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(nextTxRaw)) {
      nextTx[k] = isPlainObj(v) ? normalizeTxRecord(v) : v;
    }
    const nextCompanies = isPlainObj(rawFinance.corporateCompanies)
      ? (rawFinance.corporateCompanies as Record<string, Record<string, unknown>>)
      : financeStore.corporateCompanies;
    const nextNotes = isPlainObj(rawFinance.dailyNotes)
      ? (rawFinance.dailyNotes as Record<string, Record<string, unknown>>)
      : financeStore.dailyNotes;
    const nextDebts = isPlainObj(rawFinance.debts)
      ? (rawFinance.debts as Record<string, Record<string, unknown>>)
      : financeStore.debts;
    const nextTrashRaw = isPlainObj(rawFinance.trashItems)
      ? (rawFinance.trashItems as Record<string, Record<string, unknown>>)
      : financeStore.trashItems;
    const nextTrash: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(nextTrashRaw)) {
      nextTrash[k] = isPlainObj(v) ? normalizeTrashRecord(v) : v;
    }

    financeStore = {
      transactions: { ...financeStore.transactions, ...nextTx },
      corporateCompanies: { ...financeStore.corporateCompanies, ...nextCompanies },
      dailyNotes: { ...financeStore.dailyNotes, ...nextNotes },
      customDailyCategories: Array.from(
        new Set([...financeStore.customDailyCategories, ...sanitizeStringList(rawFinance.customDailyCategories)])
      ),
      customKhususCategories: Array.from(
        new Set([...financeStore.customKhususCategories, ...sanitizeStringList(rawFinance.customKhususCategories)])
      ),
      customSubAgens: Array.from(
        new Set([...financeStore.customSubAgens, ...sanitizeStringList(rawFinance.customSubAgens)])
      ),
      customVaultCategories: Array.from(
        new Set([
          ...financeStore.customVaultCategories,
          ...sanitizeStringList(rawFinance.customVaultCategories),
        ])
      ),
      vaultEntries: {
        ...financeStore.vaultEntries,
        ...(isPlainObj(rawFinance.vaultEntries)
          ? (rawFinance.vaultEntries as Record<string, Record<string, unknown>>)
          : {}),
      },
      debts: { ...financeStore.debts, ...nextDebts },
      trashItems: { ...financeStore.trashItems, ...nextTrash },
      updatedAt: Date.now(),
    };
    // Keep corporate shipment notes aligned with latest formatting rules
    const corpDates = new Set<string>();
    for (const tx of Object.values(financeStore.transactions)) {
      if (
        (isServerCorporateShipmentTx(tx) || isServerCodShipmentTx(tx)) &&
        typeof tx.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
      ) {
        corpDates.add(tx.date);
      }
    }
    for (const d of corpDates) {
      const existingNote = financeStore.dailyNotes[d] as Record<string, unknown> | undefined;
      const cur = typeof existingNote?.content === 'string' ? existingNote.content : '';
      const merged = mergeManualNoteWithCorporate(cur, d);
      if (merged !== cur) {
        financeStore.dailyNotes[d] = {
          date: d,
          content: merged,
          updatedBy: String(existingNote?.updatedBy || 'system'),
          updatedByName: String(existingNote?.updatedByName || 'Sistem Corporate'),
          updatedTz: String(existingNote?.updatedTz || 'WITA'),
          updatedTzId: String(existingNote?.updatedTzId || 'Asia/Makassar'),
          updatedAtMs: Date.now(),
        };
      }
    }
    purgeExpiredTrashItems(false);
    saveFinanceStore();

    // Notify connected clients
    broadcastLiveEvent('accounts:updated', {
      kind: 'account',
      pendingCount: countPendingAccounts() + countPendingMenuRequests(),
      updatedAt: Date.now(),
    });
    broadcastLiveEvent('trash:updated', {
      actorId: actor.id,
      actorName: actor.displayName,
      updatedAt: financeStore.updatedAt,
    });
    broadcastLiveEvent('data:restored', {
      actorId: actor.id,
      actorName: actor.displayName,
      updatedAt: financeStore.updatedAt,
    });

    res.json({
      ok: true,
      restoredAccounts,
      restoredTransactions: Object.keys(nextTx).length,
      restoredDebts: Object.keys(nextDebts).length,
    });
  }
);

app.use(express.json({ limit: '64kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Live location, server time & weather endpoint (Open-Meteo, no API key required)
interface GeoLocationResult {
  city: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
  source: 'gps' | 'ip' | 'timezone' | 'default';
}

interface WeatherSnapshot {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  cloudCover: number;
  precipitationMm: number;
  weatherCode: number;
  isDay: boolean;
  fetchedAtMs: number;
}

const DEFAULT_BRANCH_GEO: GeoLocationResult = {
  city: 'Kota Palu',
  region: 'Sulawesi Tengah',
  country: 'Indonesia',
  lat: -0.8917,
  lon: 119.8707,
  timezone: 'Asia/Makassar',
  source: 'default',
};

const TIMEZONE_CITY_FALLBACK = new Map<string, Omit<GeoLocationResult, 'source'>>([
  ['Asia/Jakarta', { city: 'Jakarta', region: 'DKI Jakarta', country: 'Indonesia', lat: -6.2088, lon: 106.8456, timezone: 'Asia/Jakarta' }],
  ['Asia/Pontianak', { city: 'Pontianak', region: 'Kalimantan Barat', country: 'Indonesia', lat: -0.0263, lon: 109.3425, timezone: 'Asia/Pontianak' }],
  ['Asia/Makassar', { city: 'Kota Palu', region: 'Sulawesi Tengah', country: 'Indonesia', lat: -0.8917, lon: 119.8707, timezone: 'Asia/Makassar' }],
  ['Asia/Jayapura', { city: 'Jayapura', region: 'Papua', country: 'Indonesia', lat: -2.5916, lon: 140.669, timezone: 'Asia/Jayapura' }],
  ['Asia/Singapore', { city: 'Singapura', region: 'Singapore', country: 'Singapura', lat: 1.3521, lon: 103.8198, timezone: 'Asia/Singapore' }],
  ['Asia/Kuala_Lumpur', { city: 'Kuala Lumpur', region: 'Kuala Lumpur', country: 'Malaysia', lat: 3.139, lon: 101.6869, timezone: 'Asia/Kuala_Lumpur' }],
  ['Asia/Tokyo', { city: 'Tokyo', region: 'Tokyo', country: 'Jepang', lat: 35.6762, lon: 139.6503, timezone: 'Asia/Tokyo' }],
]);

const ipGeoCache = new Map<string, { data: GeoLocationResult; expiresAt: number }>();
const weatherCache = new Map<string, { data: WeatherSnapshot; expiresAt: number }>();
const reverseGeoCache = new Map<string, { city: string; region: string; country: string; expiresAt: number }>();

function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function sanitizeGeoText(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60);
  return cleaned || fallback;
}

function extractPublicClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : req.ip || '';
  const ip = raw.trim().replace(/^::ffff:/, '');
  if (!ip) return '';
  if (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip) ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  ) {
    return '';
  }
  return ip;
}

async function resolveIpLocation(publicIp: string): Promise<GeoLocationResult | null> {
  const cacheKey = publicIp || '__self__';
  const cached = ipGeoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  try {
    const endpoint = publicIp
      ? `https://ipwho.is/${encodeURIComponent(publicIp)}`
      : 'https://ipwho.is/';
    const resp = await fetch(endpoint, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
      timezone?: { id?: string } | string;
    };
    if (json.success === false) return null;
    const lat = Number(json.latitude);
    const lon = Number(json.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return null;
    }
    const rawTz = typeof json.timezone === 'string' ? json.timezone : json.timezone?.id || '';
    const tz = isValidTimeZone(rawTz) ? rawTz : DEFAULT_BRANCH_GEO.timezone;
    const data: GeoLocationResult = {
      city: sanitizeGeoText(json.city, DEFAULT_BRANCH_GEO.city),
      region: sanitizeGeoText(json.region, ''),
      country: sanitizeGeoText(json.country, ''),
      lat,
      lon,
      timezone: tz,
      source: 'ip',
    };
    if (ipGeoCache.size >= 500) {
      const firstKey = ipGeoCache.keys().next().value;
      if (firstKey) ipGeoCache.delete(firstKey);
    }
    ipGeoCache.set(cacheKey, { data, expiresAt: Date.now() + 30 * 60 * 1000 });
    return data;
  } catch {
    return null;
  }
}

async function resolveReverseCity(
  lat: number,
  lon: number
): Promise<{ city: string; region: string; country: string } | null> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = reverseGeoCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { city: cached.city, region: cached.region, country: cached.country };
  }
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}&localityLanguage=id`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const city = sanitizeGeoText(json.city || json.locality, '');
    if (!city) return null;
    const data = {
      city,
      region: sanitizeGeoText(json.principalSubdivision, ''),
      country: sanitizeGeoText(json.countryName, ''),
    };
    if (reverseGeoCache.size >= 300) {
      const firstKey = reverseGeoCache.keys().next().value;
      if (firstKey) reverseGeoCache.delete(firstKey);
    }
    reverseGeoCache.set(key, { ...data, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
    return data;
  } catch {
    return null;
  }
}

async function fetchOpenMeteoWeather(
  lat: number,
  lon: number
): Promise<{ weather: WeatherSnapshot | null; apiTimezone?: string }> {
  const cacheKey = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { weather: cached.data };
  }
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}` +
      `&longitude=${encodeURIComponent(String(lon))}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m` +
      `&timezone=auto`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return { weather: null };
    const json = (await resp.json()) as {
      timezone?: string;
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        is_day?: number;
        precipitation?: number;
        rain?: number;
        showers?: number;
        weather_code?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
      };
    };
    const cur = json.current;
    if (!cur || !Number.isFinite(Number(cur.temperature_2m))) {
      return { weather: null };
    }
    const precip =
      (Number(cur.precipitation) || 0) + (Number(cur.rain) || 0) + (Number(cur.showers) || 0);
    const snapshot: WeatherSnapshot = {
      tempC: Math.round(Number(cur.temperature_2m)),
      feelsLikeC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m)),
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
      windKmh: Math.round(Number(cur.wind_speed_10m ?? 0)),
      cloudCover: Math.round(Number(cur.cloud_cover ?? 0)),
      precipitationMm: Math.round(precip * 10) / 10,
      weatherCode: Math.round(Number(cur.weather_code ?? 0)),
      isDay: Number(cur.is_day ?? 1) === 1,
      fetchedAtMs: Date.now(),
    };
    if (weatherCache.size >= 300) {
      const firstKey = weatherCache.keys().next().value;
      if (firstKey) weatherCache.delete(firstKey);
    }
    weatherCache.set(cacheKey, { data: snapshot, expiresAt: Date.now() + 10 * 60 * 1000 });
    return {
      weather: snapshot,
      apiTimezone: json.timezone && isValidTimeZone(json.timezone) ? json.timezone : undefined,
    };
  } catch {
    return { weather: null };
  }
}

app.get('/api/weather', async (req, res) => {
  try {
    const rawLat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
    const rawLon = req.query.lon !== undefined ? Number(req.query.lon) : NaN;
    const rawTz = typeof req.query.tz === 'string' ? req.query.tz.trim() : '';
    const clientTz = isValidTimeZone(rawTz) ? rawTz : '';

    let location: GeoLocationResult | null = null;

    if (
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLon) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLon >= -180 &&
      rawLon <= 180
    ) {
      const rev = await resolveReverseCity(rawLat, rawLon);
      location = {
        city: rev?.city || 'Lokasi Anda',
        region: rev?.region || '',
        country: rev?.country || '',
        lat: rawLat,
        lon: rawLon,
        timezone: clientTz || DEFAULT_BRANCH_GEO.timezone,
        source: 'gps',
      };
    } else {
      const publicIp = extractPublicClientIp(req);
      const ipGeo = await resolveIpLocation(publicIp);
      if (ipGeo) {
        location = ipGeo;
      } else if (clientTz) {
        const mapped = TIMEZONE_CITY_FALLBACK.get(clientTz);
        if (mapped) {
          location = { ...mapped, source: 'timezone' };
        } else {
          location = { ...DEFAULT_BRANCH_GEO, timezone: clientTz, source: 'timezone' };
        }
      } else {
        location = DEFAULT_BRANCH_GEO;
      }
    }

    const { weather, apiTimezone } = await fetchOpenMeteoWeather(location.lat, location.lon);
    if (location.source === 'gps' && apiTimezone) {
      location = { ...location, timezone: apiTimezone };
    }

    res.json({
      ok: true,
      serverTimeMs: Date.now(),
      location,
      weather,
    });
  } catch {
    res.json({
      ok: true,
      serverTimeMs: Date.now(),
      location: DEFAULT_BRANCH_GEO,
      weather: null,
    });
  }
});

// --- Live Internet Theme Trend Engine (Google Search grounding via @google/genai) ---
const THEME_TRENDS_CACHE_FILE = path.join(DATA_DIR, 'theme-trends-cache.json');
const THEME_TREND_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const VALID_THEME_ARCHETYPES = new Set([
  'kinetic-countdown',
  'floral-tribute',
  'archway-zen',
  'bold-ticker-zine',
  'editorial-poster',
  'frost-stage',
  'maritime-horizon',
  'minimal-studio',
]);
const VALID_MOTION_MOODS = new Set(['energetic', 'serene', 'editorial', 'playful', 'bold']);

interface CachedThemeTrendRecord {
  key: string;
  live: boolean;
  aestheticName: string;
  trendSummary: string;
  headlineTwist: string;
  vibeKeywords: string[];
  socialHashtags: string[];
  motionMood: string;
  layoutHint?: string;
  accentHex?: string;
  sources: Array<{ url: string; title?: string }>;
  fetchedAt: string;
  expiresAt: number;
}

const themeTrendsMemCache = new Map<string, CachedThemeTrendRecord>();
let themeTrendsLoadedFromDisk = false;

function loadThemeTrendsDiskCache(): void {
  if (themeTrendsLoadedFromDisk) return;
  themeTrendsLoadedFromDisk = true;
  try {
    if (!fs.existsSync(THEME_TRENDS_CACHE_FILE)) return;
    const raw = fs.readFileSync(THEME_TRENDS_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, CachedThemeTrendRecord>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && v.expiresAt > now) {
        themeTrendsMemCache.set(k, v);
      }
    }
  } catch {
    // Ignore corrupt cache file
  }
}

function persistThemeTrendsDiskCache(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, CachedThemeTrendRecord> = {};
    const now = Date.now();
    for (const [k, v] of themeTrendsMemCache.entries()) {
      if (v.expiresAt > now) obj[k] = v;
    }
    fs.writeFileSync(THEME_TRENDS_CACHE_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
    // Ignore disk persistence failures
  }
}

let cachedGeminiClient: GoogleGenAI | null | undefined;
function getGeminiClient(): GoogleGenAI | null {
  if (cachedGeminiClient !== undefined) return cachedGeminiClient;
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    cachedGeminiClient = null;
    return null;
  }
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedGeminiClient;
}

function extractSafeJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function extractGroundedSources(interaction: unknown): Array<{ url: string; title?: string }> {
  const out: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  const steps = Array.isArray((interaction as { steps?: unknown[] })?.steps)
    ? ((interaction as { steps?: Array<Record<string, unknown>> }).steps ?? [])
    : [];
  for (const step of steps) {
    if (step?.type !== 'model_output') continue;
    const content = Array.isArray(step.content) ? (step.content as Array<Record<string, unknown>>) : [];
    for (const block of content) {
      if (block?.type !== 'text') continue;
      const annotations = Array.isArray(block.annotations)
        ? (block.annotations as Array<Record<string, unknown>>)
        : [];
      for (const ann of annotations) {
        if (ann?.type === 'url_citation' && typeof ann.url === 'string') {
          const url = ann.url.trim();
          if (/^https?:\/\//i.test(url) && !seen.has(url)) {
            seen.add(url);
            const title = typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : undefined;
            out.push({ url, title });
          }
        }
      }
    }
  }
  return out.slice(0, 6);
}

app.get('/api/theme/live-trends', (_req, res) => {
  loadThemeTrendsDiskCache();
  const hasApiKey = Boolean((process.env.GEMINI_API_KEY || '').trim());
  res.json({
    ok: true,
    configured: hasApiKey,
    cachedEntries: themeTrendsMemCache.size,
  });
});

app.post('/api/theme/live-trends', async (req, res) => {
  loadThemeTrendsDiskCache();
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const motif = String(body.motif || 'minimal').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'minimal';
  const themeTitle = String(body.themeTitle || '').trim().slice(0, 120) || 'Tema TIKI FinanceHub';
  const badgeText = String(body.badgeText || '').trim().slice(0, 80);
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateISO || ''))
    ? String(body.dateISO)
    : new Date().toISOString().slice(0, 10);
  const monthName = String(body.monthName || '').trim().slice(0, 24);
  const year = Math.min(2040, Math.max(2020, Number(body.year) || new Date().getFullYear()));
  const isHoliday = body.isHoliday !== false;
  const forceRefresh = Boolean(body.forceRefresh);

  const cacheKey = `${dateISO}:${motif}`;
  if (!forceRefresh) {
    const cached = themeTrendsMemCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ok: true, cached: true, ...cached });
      return;
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      ok: false,
      live: false,
      error: 'GEMINI_API_KEY belum aktif di server. Menampilkan referensi desain terkurasi.',
      fetchedAt: new Date().toISOString(),
      sources: [],
    });
    return;
  }

  const prompt = [
    `Kamu adalah art director digital di Indonesia.`,
    `Lakukan pencarian web terkini mengenai tren visual, konten viral, hashtag, atau kampanye kreatif yang sedang ramai di TikTok, Instagram, Threads, dan internet Indonesia untuk momen berikut:`,
    `- Tema / Perayaan: "${themeTitle}" (${badgeText || motif})`,
    `- Konteks tanggal: ${dateISO} (Bulan ${monthName || '-'}, Tahun ${year})`,
    `- Jenis tema: ${isHoliday ? 'Hari Besar / Perayaan' : 'Tema Bulanan Operasional'}`,
    `- Konteks aplikasi: Dashboard keuangan modern PT. TIKI IRHANA BERKAH (Agen Utama Kota Palu) yang ingin terasa kekinian, tidak monoton, tetap elegan & mudah dibaca.`,
    ``,
    `Balas HANYA dalam satu objek JSON valid (tanpa teks pembuka/penutup) dengan properti:`,
    `{`,
    `  "aestheticName": "Nama gaya visual modern singkat (2-4 kata)",`,
    `  "trendSummary": "Ringkasan 1-2 kalimat dalam Bahasa Indonesia tentang apa yang sedang ramai/tren di internet/sosmed terkait momen ini.",`,
    `  "headlineTwist": "1 kalimat headline segar kekinian untuk banner (maks 10 kata, sopan, cocok untuk TIKI PLW).",`,
    `  "vibeKeywords": ["3-4 kata kunci gaya visual singkat"],`,
    `  "socialHashtags": ["3-4 hashtag relevan diawali #"],`,
    `  "motionMood": "salah satu dari: energetic | serene | editorial | playful | bold",`,
    `  "layoutHint": "salah satu dari: kinetic-countdown | floral-tribute | archway-zen | bold-ticker-zine | editorial-poster | frost-stage | maritime-horizon | minimal-studio",`,
    `  "accentHex": "1 kode warna hex #RRGGBB yang segar dan harmonis untuk aksen di atas latar gelap"`,
    `}`,
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const parsed = extractSafeJsonObject(interaction.output_text || '');
    const sources = extractGroundedSources(interaction);

    if (!parsed) {
      res.status(502).json({
        ok: false,
        live: false,
        error: 'Hasil pencarian tren belum terstruktur. Menampilkan referensi desain terkurasi.',
        fetchedAt: new Date().toISOString(),
        sources,
      });
      return;
    }

    const vibeKeywords = Array.isArray(parsed.vibeKeywords)
      ? parsed.vibeKeywords.map((v) => String(v).trim()).filter(Boolean).slice(0, 4)
      : [];
    const socialHashtags = Array.isArray(parsed.socialHashtags)
      ? parsed.socialHashtags
          .map((v) => {
            const s = String(v).trim().replace(/\s+/g, '');
            if (!s) return '';
            return s.startsWith('#') ? s : `#${s}`;
          })
          .filter(Boolean)
          .slice(0, 4)
      : [];

    const rawMood = typeof parsed.motionMood === 'string' ? parsed.motionMood.trim() : 'editorial';
    const rawHint = typeof parsed.layoutHint === 'string' ? parsed.layoutHint.trim() : '';
    const rawHex = typeof parsed.accentHex === 'string' ? parsed.accentHex.trim() : '';

    const record: CachedThemeTrendRecord = {
      key: cacheKey,
      live: true,
      aestheticName:
        typeof parsed.aestheticName === 'string' && parsed.aestheticName.trim()
          ? parsed.aestheticName.trim().slice(0, 60)
          : 'Contemporary Editorial',
      trendSummary:
        typeof parsed.trendSummary === 'string' && parsed.trendSummary.trim()
          ? parsed.trendSummary.trim().slice(0, 360)
          : `Inspirasi visual terkini untuk ${themeTitle}.`,
      headlineTwist:
        typeof parsed.headlineTwist === 'string' && parsed.headlineTwist.trim()
          ? parsed.headlineTwist.trim().slice(0, 120)
          : themeTitle,
      vibeKeywords,
      socialHashtags,
      motionMood: VALID_MOTION_MOODS.has(rawMood) ? rawMood : 'editorial',
      layoutHint: VALID_THEME_ARCHETYPES.has(rawHint) ? rawHint : undefined,
      accentHex: /^#[0-9a-fA-F]{6}$/.test(rawHex) ? rawHex : undefined,
      sources,
      fetchedAt: new Date().toISOString(),
      expiresAt: Date.now() + THEME_TREND_TTL_MS,
    };

    if (themeTrendsMemCache.size >= 120) {
      const oldestKey = themeTrendsMemCache.keys().next().value;
      if (oldestKey) themeTrendsMemCache.delete(oldestKey);
    }
    themeTrendsMemCache.set(cacheKey, record);
    persistThemeTrendsDiskCache();

    res.json({ ok: true, cached: false, ...record });
  } catch (err) {
    const rawDetail = err instanceof Error ? err.message : '';
    const isQuota = /429|quota|rate|resource_exhausted/i.test(rawDetail);
    const friendlyError = isQuota
      ? 'Kuota pencarian tren Google sedang penuh saat ini. Menampilkan referensi desain terkurasi hingga kuota tersedia kembali.'
      : 'Pencarian tren internet sedang terkendala sementara. Menampilkan referensi desain terkurasi.';
    res.status(502).json({
      ok: false,
      live: false,
      error: friendlyError,
      fetchedAt: new Date().toISOString(),
      sources: [],
    });
  }
});

// Automatic Official HUT TIKI Nasional & HUT RI logo + tagline resolver (zero user upload)
const ANNIVERSARY_CACHE_FILE = path.join(DATA_DIR, 'anniversary-logos-cache.json');
const ANNIVERSARY_IMAGE_CACHE_DIR = path.join(DATA_DIR, 'anniversary-images');
const ANNIVERSARY_VERIFIED_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const ANNIVERSARY_PENDING_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours re-check automatically

interface ServerAnniversaryRecord {
  motif: 'hut_tiki' | 'hutri';
  year: number;
  age: number;
  officialStatus: 'verified' | 'awaiting_release';
  officialTheme: string;
  officialTagline: string;
  designerNote?: string;
  visualSpec: string;
  officialPalette: string[];
  officialLogoUrl?: string;
  officialSourceUrl: string;
  officialSourceLabel: string;
  guidelinesNote: string;
  isLive: boolean;
  fetchedAt: string;
  expiresAt: number;
}

const KNOWN_ANNIVERSARY_RECORDS: Record<string, Omit<ServerAnniversaryRecord, 'isLive' | 'fetchedAt' | 'expiresAt'>> = {
  'hut_tiki:2024': {
    motif: 'hut_tiki',
    year: 2024,
    age: 54,
    officialStatus: 'verified',
    officialTheme: 'Menyala Sobatku!',
    officialTagline: 'Menyala Sobatku!',
    visualSpec: 'Angka 54 ekspresif penuh semangat dalam palet biru-merah-kuning khas TIKI Nasional.',
    officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#FBBF24'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-54 TIKI',
    guidelinesNote: 'Mengikuti ketentuan korporat TIKI Nasional dengan ruang aman kontras bersih.',
  },
  'hut_tiki:2025': {
    motif: 'hut_tiki',
    year: 2025,
    age: 55,
    officialStatus: 'verified',
    officialTheme: 'Ngirim Tanpa Skip',
    officialTagline: 'Ngirim Tanpa Skip, Berbagi Tanpa Skip',
    visualSpec: 'Angka 55 bergaya pixel-art warna-warni dinamis yang merepresentasikan transformasi digital & ragam layanan TIKI.',
    officialPalette: ['#0040C0', '#DC2626', '#FBBF24', '#10B981'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-55 TIKI',
    guidelinesNote: 'Gunakan zona aman kontras bersih di sekitar logo TIKI & angka perayaan tanpa mengubah proporsi.',
  },
  'hut_tiki:2026': {
    motif: 'hut_tiki',
    year: 2026,
    age: 56,
    officialStatus: 'verified',
    officialTheme: '#TERU56ASSS',
    officialTagline: '#TERU56ASSS — Terus Melaju Tanpa Batas',
    visualSpec: 'Angka 56 menyatu ekspresif dengan akselerasi garis dinamis dalam palet biru-merah korporat TIKI Nasional.',
    officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#F59E0B'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-56 TIKI',
    guidelinesNote: 'Pertahankan identitas biru tua (#002B7F) & merah (#DC2626) TIKI Nasional dengan kontras teks tinggi.',
  },
  'hutri:2024': {
    motif: 'hutri',
    year: 2024,
    age: 79,
    officialStatus: 'verified',
    officialTheme: 'Nusantara Baru Indonesia Maju',
    officialTagline: 'Nusantara Baru, Indonesia Maju',
    visualSpec: 'Angka 79 berujung tumpul melambangkan kesinambungan dan kemajuan bersama sesuai pedoman Kemensetneg.',
    officialPalette: ['#C8102E', '#DC2626', '#FFFFFF', '#7F1D1D'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Kemensetneg · HUT RI ke-79',
    guidelinesNote: 'Sesuai pedoman Kemensetneg: jaga proporsi dan warna Merah-Putih resmi tanpa distorsi.',
  },
  'hutri:2025': {
    motif: 'hutri',
    year: 2025,
    age: 80,
    officialStatus: 'verified',
    officialTheme: 'Bersatu, Berdaulat, Rakyat Sejahtera, Indonesia Maju',
    officialTagline: 'Bersatu Berdaulat, Rakyat Sejahtera, Indonesia Maju',
    designerNote: 'Karya Bram Patria Yoshugi.',
    visualSpec: 'Angka 80 tegas, lugas, dan dinamis bernuansa Merah-Putih sesuai pedoman identitas visual Kemensetneg.',
    officialPalette: ['#C8102E', '#DC2626', '#FFFFFF', '#7F1D1D'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Kemensetneg · HUT RI ke-80',
    guidelinesNote: 'Sesuai pedoman Kemensetneg: dilarang mengubah proporsi, warna pokok Merah-Putih, atau menumpuk bayangan berlebih.',
  },
  'hutri:2026': {
    motif: 'hutri',
    year: 2026,
    age: 81,
    officialStatus: 'verified',
    officialTheme: 'Indonesia Berdaulat, Adil, dan Makmur',
    officialTagline: 'Indonesia Berdaulat, Adil, dan Makmur',
    designerNote: 'Karya Fajar Novario (polling publik Kemensetneg 44,73%).',
    visualSpec: 'Angka 8 bersilang/terhubung ke angka 1 terinspirasi eksplorasi motif tradisional Nusantara sebagai simbol gotong royong.',
    officialPalette: ['#C8102E', '#991B1B', '#FFFFFF', '#FDE68A'],
    officialSourceUrl: 'https://logohutri.istanapresiden.go.id/81',
    officialSourceLabel: 'logohutri.istanapresiden.go.id/81',
    guidelinesNote: 'Gunakan file resmi Kemensetneg pada zona aman bersih tanpa distorsi maupun perubahan warna resmi.',
  },
};

const anniversaryMemCache = new Map<string, ServerAnniversaryRecord>();
let anniversaryDiskLoaded = false;

function loadAnniversaryDiskCache(): void {
  if (anniversaryDiskLoaded) return;
  anniversaryDiskLoaded = true;
  try {
    if (!fs.existsSync(ANNIVERSARY_CACHE_FILE)) return;
    const raw = fs.readFileSync(ANNIVERSARY_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, ServerAnniversaryRecord>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && v.expiresAt > now) {
        anniversaryMemCache.set(k, v);
      }
    }
  } catch {
    // Ignore corrupt cache file
  }
}

function persistAnniversaryDiskCache(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const out: Record<string, ServerAnniversaryRecord> = {};
    const now = Date.now();
    for (const [k, v] of anniversaryMemCache.entries()) {
      if (v.expiresAt > now) out[k] = v;
    }
    fs.writeFileSync(ANNIVERSARY_CACHE_FILE, JSON.stringify(out, null, 2), 'utf8');
  } catch {
    // Ignore persistence errors
  }
}

function buildFallbackServerAnniversary(motif: 'hut_tiki' | 'hutri', year: number): ServerAnniversaryRecord {
  const age = motif === 'hut_tiki' ? Math.max(1, year - 1970) : Math.max(1, year - 1945);
  const nowIso = new Date().toISOString();
  if (motif === 'hut_tiki') {
    return {
      motif,
      year,
      age,
      officialStatus: 'awaiting_release',
      officialTheme: `HUT ke-${age} TIKI Nasional`,
      officialTagline: `Melaju Lebih Cepat Bersama TIKI ke-${age}`,
      visualSpec: `Lencana angka ${age} mengikuti ketentuan korporat TIKI Nasional (biru #002B7F, biru terang #0040C0, merah #DC2626, zona aman putih bersih).`,
      officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#FFFFFF'],
      officialSourceUrl: 'https://www.tiki.id/',
      officialSourceLabel: 'Portal Resmi TIKI (tiki.id)',
      guidelinesNote: `Menunggu rilis resmi HUT ke-${age} TIKI untuk ${year}. Sistem memeriksa otomatis secara berkala.`,
      isLive: false,
      fetchedAt: nowIso,
      expiresAt: Date.now() + ANNIVERSARY_PENDING_TTL_MS,
    };
  }
  return {
    motif,
    year,
    age,
    officialStatus: 'awaiting_release',
    officialTheme: `HUT RI ke-${age}`,
    officialTagline: `Dirgahayu Republik Indonesia ke-${age}`,
    visualSpec: `Lencana angka ${age} bernuansa Merah-Putih berpedoman pada identitas kenegaraan Kemensetneg RI.`,
    officialPalette: ['#C8102E', '#991B1B', '#FFFFFF', '#FDE68A'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Portal Resmi Kemensetneg (setneg.go.id)',
    guidelinesNote: `Menunggu rilis resmi HUT RI ke-${age} dari Kemensetneg untuk ${year}. Sistem memeriksa otomatis secara berkala.`,
    isLive: false,
    fetchedAt: nowIso,
    expiresAt: Date.now() + ANNIVERSARY_PENDING_TTL_MS,
  };
}

function isSafeExternalImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!/^https:\/\//i.test(trimmed)) return undefined;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.endsWith('.local')
    ) {
      return undefined;
    }
    if (!/\.(png|svg|webp|jpe?g)(\?|$)/i.test(u.pathname + u.search)) {
      return undefined;
    }
    return u.toString();
  } catch {
    return undefined;
  }
}

app.get('/api/anniversary/official', async (req, res) => {
  loadAnniversaryDiskCache();
  const rawMotif = String(req.query.motif || '').trim();
  const motif: 'hut_tiki' | 'hutri' | null =
    rawMotif === 'hut_tiki' || rawMotif === 'hutri' ? rawMotif : null;
  if (!motif) {
    res.status(400).json({ ok: false, error: 'Parameter motif tidak valid.' });
    return;
  }
  const yearNum = Math.floor(Number(req.query.year) || new Date().getFullYear());
  const year = Math.min(2040, Math.max(2020, yearNum));
  const key = `${motif}:${year}`;

  const known = KNOWN_ANNIVERSARY_RECORDS[key];
  if (known) {
    const rec: ServerAnniversaryRecord = {
      ...known,
      isLive: false,
      fetchedAt: new Date().toISOString(),
      expiresAt: Date.now() + ANNIVERSARY_VERIFIED_TTL_MS,
    };
    res.json({ ok: true, cached: true, ...rec });
    return;
  }

  const cached = anniversaryMemCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ ok: true, cached: true, ...cached });
    return;
  }

  const fallback = buildFallbackServerAnniversary(motif, year);
  const ai = getGeminiClient();
  if (!ai) {
    res.json({ ok: true, cached: false, ...fallback });
    return;
  }

  const age = fallback.age;
  const searchPrompt =
    motif === 'hut_tiki'
      ? [
          `Cari informasi resmi terbaru di internet mengenai logo, tema, dan tagline HUT ke-${age} TIKI (PT Citra Van Titipan Kilat, tahun ${year}).`,
          `Balas HANYA JSON valid:`,
          `{`,
          `  "released": true/false (true HANYA jika tema/logo resmi tahun ${year} benar-benar sudah dirilis oleh tiki.id atau berita resmi),`,
          `  "officialTheme": "tema resmi HUT ke-${age} TIKI jika sudah dirilis, kosong jika belum",`,
          `  "officialTagline": "tagline resmi singkat jika sudah dirilis, kosong jika belum",`,
          `  "visualSpec": "deskripsi singkat bentuk/warna logo HUT ke-${age} TIKI jika sudah dirilis",`,
          `  "dominantColors": ["#002B7F", "#DC2626"],`,
          `  "logoImageUrl": "URL HTTPS langsung ke file .png/.svg/.webp logo resmi jika ada yang benar-benar terverifikasi, atau null",`,
          `  "sourceUrl": "URL sumber resmi jika ada"`,
          `}`,
        ].join('\n')
      : [
          `Cari informasi resmi terbaru di internet dari Kementerian Sekretariat Negara (setneg.go.id / istanapresiden.go.id / komdigi.go.id) mengenai logo, tema, dan tagline resmi HUT ke-${age} Kemerdekaan RI tahun ${year}.`,
          `Balas HANYA JSON valid:`,
          `{`,
          `  "released": true/false (true HANYA jika tema/logo resmi tahun ${year} benar-benar sudah diumumkan pemerintah),`,
          `  "officialTheme": "tema resmi HUT RI ke-${age} jika sudah dirilis, kosong jika belum",`,
          `  "officialTagline": "tagline resmi singkat jika sudah dirilis, kosong jika belum",`,
          `  "designerNote": "nama desainer resmi jika ada",`,
          `  "visualSpec": "deskripsi singkat bentuk/filosofi logo HUT RI ke-${age} jika sudah dirilis",`,
          `  "dominantColors": ["#C8102E", "#FFFFFF"],`,
          `  "logoImageUrl": "URL HTTPS langsung ke file .png/.svg/.webp logo resmi jika ada yang benar-benar terverifikasi, atau null",`,
          `  "sourceUrl": "URL sumber resmi pemerintah jika ada"`,
          `}`,
        ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: searchPrompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });
    const parsed = extractSafeJsonObject(interaction.output_text || '');
    const sources = extractGroundedSources(interaction);

    if (parsed && parsed.released === true && typeof parsed.officialTheme === 'string' && parsed.officialTheme.trim()) {
      const safeColors = Array.isArray(parsed.dominantColors)
        ? parsed.dominantColors
            .map((c) => String(c).trim())
            .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
            .slice(0, 4)
        : fallback.officialPalette;
      const safeLogoUrl = isSafeExternalImageUrl(parsed.logoImageUrl);
      const srcUrl =
        typeof parsed.sourceUrl === 'string' && /^https?:\/\//i.test(parsed.sourceUrl.trim())
          ? parsed.sourceUrl.trim()
          : sources[0]?.url || fallback.officialSourceUrl;
      const srcLabel = sources[0]?.title || fallback.officialSourceLabel;

      const verified: ServerAnniversaryRecord = {
        motif,
        year,
        age,
        officialStatus: 'verified',
        officialTheme: parsed.officialTheme.trim().slice(0, 140),
        officialTagline:
          typeof parsed.officialTagline === 'string' && parsed.officialTagline.trim()
            ? parsed.officialTagline.trim().slice(0, 160)
            : parsed.officialTheme.trim().slice(0, 140),
        designerNote:
          typeof parsed.designerNote === 'string' && parsed.designerNote.trim()
            ? parsed.designerNote.trim().slice(0, 160)
            : undefined,
        visualSpec:
          typeof parsed.visualSpec === 'string' && parsed.visualSpec.trim()
            ? parsed.visualSpec.trim().slice(0, 260)
            : fallback.visualSpec,
        officialPalette: safeColors.length >= 2 ? safeColors : fallback.officialPalette,
        officialLogoUrl: safeLogoUrl,
        officialSourceUrl: srcUrl,
        officialSourceLabel: srcLabel.slice(0, 90),
        guidelinesNote:
          motif === 'hut_tiki'
            ? `Mengikuti ketentuan korporat TIKI Nasional untuk HUT ke-${age} (${year}).`
            : `Mengikuti pedoman identitas visual resmi Kemensetneg RI untuk HUT RI ke-${age} (${year}).`,
        isLive: true,
        fetchedAt: new Date().toISOString(),
        expiresAt: Date.now() + ANNIVERSARY_VERIFIED_TTL_MS,
      };
      anniversaryMemCache.set(key, verified);
      persistAnniversaryDiskCache();
      res.json({ ok: true, cached: false, ...verified });
      return;
    }

    // Not officially released yet — cache for 24h so we re-check automatically
    anniversaryMemCache.set(key, fallback);
    persistAnniversaryDiskCache();
    res.json({ ok: true, cached: false, ...fallback });
  } catch {
    res.json({ ok: true, cached: false, ...fallback });
  }
});

app.get('/api/anniversary/logo-image', async (req, res) => {
  loadAnniversaryDiskCache();
  const rawMotif = String(req.query.motif || '').trim();
  const motif: 'hut_tiki' | 'hutri' | null =
    rawMotif === 'hut_tiki' || rawMotif === 'hutri' ? rawMotif : null;
  if (!motif) {
    res.status(400).end();
    return;
  }
  const year = Math.min(2040, Math.max(2020, Math.floor(Number(req.query.year) || new Date().getFullYear())));
  const key = `${motif}:${year}`;
  const rec = anniversaryMemCache.get(key);
  const logoUrl = rec?.officialLogoUrl;
  if (!logoUrl || !isSafeExternalImageUrl(logoUrl)) {
    res.status(404).end();
    return;
  }

  const cacheFile = path.join(ANNIVERSARY_IMAGE_CACHE_DIR, `${motif}_${year}.bin`);
  const metaFile = path.join(ANNIVERSARY_IMAGE_CACHE_DIR, `${motif}_${year}.json`);
  try {
    if (fs.existsSync(cacheFile) && fs.existsSync(metaFile)) {
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as { mime?: string };
      if (meta.mime && /^image\/(png|jpeg|webp|svg\+xml)$/i.test(meta.mime)) {
        res.setHeader('Content-Type', meta.mime);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(fs.readFileSync(cacheFile));
        return;
      }
    }
  } catch {
    // Re-fetch cleanly
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const upstream = await fetch(logoUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TIKI-FinanceHub-LogoFetcher/1.0' },
    });
    clearTimeout(timer);
    if (!upstream.ok) {
      res.status(404).end();
      return;
    }
    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(contentType)) {
      res.status(404).end();
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length === 0 || buf.length > 1_500_000) {
      res.status(404).end();
      return;
    }
    if (contentType === 'image/svg+xml' && /<script|on\w+=/i.test(buf.toString('utf8'))) {
      res.status(404).end();
      return;
    }
    if (!fs.existsSync(ANNIVERSARY_IMAGE_CACHE_DIR)) {
      fs.mkdirSync(ANNIVERSARY_IMAGE_CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(cacheFile, buf);
    fs.writeFileSync(metaFile, JSON.stringify({ mime: contentType, sourceUrl: logoUrl }));
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch {
    res.status(404).end();
  }
});

// Auth endpoints
app.get('/api/auth/session', (req, res) => {
  pruneExpiredSessions();
  const active = getActiveSession(req);
  if (!active) {
    res.json({ authenticated: false, expired: false, user: null, pendingCount: 0 });
    return;
  }
  if (active.expired) {
    clearSessionCookie(req, res);
    res.json({ authenticated: false, expired: true, user: null, pendingCount: 0 });
    return;
  }
  const { account, session } = active;
  res.json({
    authenticated: true,
    expired: false,
    user: toPublicAccount(account),
    lastActiveAt: session.lastActiveAt,
    pendingCount:
      account.role === 'direktur' || account.role === 'admin' ? countPendingTotal() : 0,
  });
});

app.post('/api/auth/login', checkCsrf, async (req, res) => {
  const body = (req.body || {}) as {
    username?: unknown;
    password?: unknown;
    firebaseIdToken?: unknown;
  };
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const firebaseIdToken =
    typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Username dan password wajib diisi.' });
    return;
  }

  let account = accounts.find((a) => a.username === username);
  let verifiedGoogleUser: VerifiedGoogleUser | null = null;
  if (firebaseIdToken) {
    const gu = await verifyFirebaseIdToken(firebaseIdToken);
    if (gu && gu.emailVerified) {
      verifiedGoogleUser = gu;
    }
  }

  // If account is missing locally (e.g., right after server restart/republish) and this browser holds a verified Google session, silently restore both profile and owner-only scrypt passwordHash
  if (!account && verifiedGoogleUser) {
    const { account: restored } = await findOrRestoreAccountByGoogle(
      verifiedGoogleUser,
      firebaseIdToken,
      { includeBuiltIn: true }
    );
    if (restored) {
      if (restored.username === username) {
        account = restored;
      } else {
        res.status(401).json({
          code: 'CLOUD_USERNAME_MISMATCH',
          error: `Sesi Google di browser ini terhubung ke username "${restored.username}", bukan "${username}". Silakan periksa username atau klik "Masuk dengan Akun Google".`,
        });
        return;
      }
    }
  }

  if (!account && !verifiedGoogleUser) {
    res.status(401).json({
      code: 'CLOUD_AUTH_REQUIRED',
      error:
        'Username atau password salah. Jika server baru saja diperbarui dan akun Anda belum muncul di perangkat ini, klik "Masuk dengan Akun Google" satu kali untuk memulihkan akun beserta password Anda.',
    });
    return;
  }

  let passwordMatched = Boolean(account && verifyPassword(password, account.passwordHash));

  // If local hash didn't match (e.g. account was restored earlier without credential vault or password was changed on another device), check owner-only cloud credential
  if (
    account &&
    !passwordMatched &&
    !account.isBuiltIn &&
    verifiedGoogleUser &&
    account.googleUid === verifiedGoogleUser.localId
  ) {
    const cloudCred = await fetchAccountCredentialWithToken(
      account.id,
      verifiedGoogleUser.localId,
      firebaseIdToken
    );
    if (
      cloudCred &&
      cloudCred.passwordHash !== account.passwordHash &&
      verifyPassword(password, cloudCred.passwordHash)
    ) {
      account.passwordHash = cloudCred.passwordHash;
      saveAccounts();
      passwordMatched = true;
    }
  }

  if (!account || !passwordMatched) {
    res.status(401).json({ error: 'Username atau password salah. Silakan periksa kembali.' });
    return;
  }

  // Silently ensure existing non-built-in accounts registered before this update back up their scrypt hash to their owner-only cloud vault
  if (
    !account.isBuiltIn &&
    verifiedGoogleUser &&
    account.googleUid === verifiedGoogleUser.localId
  ) {
    const accSnapshot = account;
    const uidSnapshot = verifiedGoogleUser.localId;
    const tokenSnapshot = firebaseIdToken;
    void (async () => {
      const existingCred = await fetchAccountCredentialWithToken(
        accSnapshot.id,
        uidSnapshot,
        tokenSnapshot
      );
      if (!existingCred) {
        await upsertAccountCredentialWithToken(accSnapshot, tokenSnapshot);
      }
    })();
  }

  if (account.status === 'pending') {
    res.status(403).json({
      code: 'PENDING_APPROVAL',
      error: 'Akun Anda masih menunggu izin akses dari DIREKTUR TIKI PLW.',
    });
    return;
  }

  if (account.status === 'rejected') {
    res.status(403).json({
      code: 'REJECTED',
      error: 'Permintaan akses akun Anda ditolak oleh DIREKTUR TIKI PLW.',
    });
    return;
  }

  if (account.status === 'revoked') {
    res.status(403).json({
      code: 'REVOKED',
      error: 'Akses akun Anda telah dinonaktifkan oleh DIREKTUR TIKI PLW.',
    });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  sessions[tokenHash] = {
    tokenHash,
    accountId: account.id,
    username: account.username,
    role: account.role,
    createdAt: now,
    lastActiveAt: now,
  };
  saveSessions();
  setSessionCookie(req, res, rawToken);

  res.json({
    authenticated: true,
    user: toPublicAccount(account),
    lastActiveAt: now,
    pendingCount:
      account.role === 'direktur' || account.role === 'admin' ? countPendingTotal() : 0,
  });
});

app.post('/api/auth/heartbeat', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({
      error: 'Sesi Anda telah berakhir karena lebih dari 6 jam tidak aktif. Silakan login kembali.',
      expired: true,
    });
    return;
  }
  const now = Date.now();
  active.session.lastActiveAt = now;
  saveSessions();
  res.json({
    ok: true,
    lastActiveAt: now,
    user: toPublicAccount(active.account),
    pendingCount:
      active.account.role === 'direktur' || active.account.role === 'admin'
        ? countPendingTotal()
        : 0,
  });
});

app.post('/api/auth/logout', checkCsrf, (req, res) => {
  const cookies = parseCookies(req);
  const rawToken = cookies[COOKIE_NAME];
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    if (sessions[tokenHash]) {
      delete sessions[tokenHash];
      saveSessions();
    }
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// ---------- SMTP OTP Verification & Account Management ----------
interface OtpEntry {
  codeHash: string;
  email: string;
  purpose: 'change_password' | 'reset_password';
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpEntry>();
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function isSmtpConfigured(): boolean {
  return Boolean(
    (process.env.SMTP_HOST || '').trim() &&
      (process.env.SMTP_USER || '').trim() &&
      (process.env.SMTP_PASS || '').trim()
  );
}

function createSmtpTransport() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number((process.env.SMTP_PORT || '587').trim()) || 587;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendOtpEmail(toEmail: string, displayName: string, code: string, purpose: 'change_password' | 'reset_password'): Promise<void> {
  const from = (process.env.SMTP_FROM || process.env.SMTP_USER || '').trim();
  const subject =
    purpose === 'reset_password'
      ? 'Kode Verifikasi Lupa Password — TIKI FinanceHub PLW'
      : 'Kode Verifikasi Ganti Password — TIKI FinanceHub PLW';
  const heading = purpose === 'reset_password' ? 'Pemulihan Kata Sandi Akun' : 'Konfirmasi Penggantian Kata Sandi';
  const text = [
    `Halo ${displayName},`,
    '',
    `${heading} pada aplikasi TIKI FinanceHub — PT. TIKI IRHANA BERKAH (Agen Utama Kota Palu).`,
    `Kode verifikasi Anda: ${code}`,
    '',
    'Kode ini berlaku selama 10 menit dan hanya boleh digunakan satu kali.',
    'Jika Anda tidak meminta tindakan ini, abaikan email ini dan segera hubungi Direktur/Admin.',
  ].join('\n');

  const transport = createSmtpTransport();
  await transport.sendMail({
    from,
    to: toEmail,
    subject,
    text,
  });
}

function issueOtp(accountId: string, email: string, purpose: 'change_password' | 'reset_password'): { ok: boolean; code?: string; retryAfterSec?: number } {
  const key = `${accountId}:${purpose}`;
  const existing = otpStore.get(key);
  const now = Date.now();
  if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000),
    };
  }
  const code = String(crypto.randomInt(100000, 1000000));
  otpStore.set(key, {
    codeHash: hashToken(`${accountId}:${purpose}:${code}`),
    email: email.toLowerCase(),
    purpose,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });
  return { ok: true, code };
}

function consumeOtp(accountId: string, purpose: 'change_password' | 'reset_password', codeInput: string): { ok: boolean; error?: string } {
  const key = `${accountId}:${purpose}`;
  const entry = otpStore.get(key);
  if (!entry) {
    return { ok: false, error: 'Kode verifikasi tidak ditemukan. Silakan kirim ulang kode ke Gmail.' };
  }
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(key);
    return { ok: false, error: 'Kode verifikasi sudah kedaluwarsa (10 menit). Silakan kirim ulang kode.' };
  }
  if (entry.attempts >= OTP_MAX_ATTEMPTS) {
    otpStore.delete(key);
    return { ok: false, error: 'Terlalu banyak percobaan kode salah. Silakan kirim ulang kode baru.' };
  }
  const cleanCode = codeInput.replace(/\D/g, '').slice(0, 6);
  const candidateHash = hashToken(`${accountId}:${purpose}:${cleanCode}`);
  const match =
    candidateHash.length === entry.codeHash.length &&
    crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(entry.codeHash, 'hex'));
  if (!match) {
    entry.attempts += 1;
    otpStore.set(key, entry);
    return { ok: false, error: `Kode verifikasi tidak cocok. Sisa percobaan: ${Math.max(0, OTP_MAX_ATTEMPTS - entry.attempts)}.` };
  }
  otpStore.delete(key);
  return { ok: true };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

app.get('/api/auth/capabilities', (_req, res) => {
  res.json({
    smtpConfigured: isSmtpConfigured(),
    googleAuthAvailable: Boolean(firebaseApiKey),
    sessionIdleHours: Math.round(SESSION_IDLE_MS / (60 * 60 * 1000)),
  });
});

app.patch('/api/auth/profile', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const b = (req.body || {}) as {
    displayName?: unknown;
    branch?: unknown;
    department?: unknown;
    preferences?: unknown;
  };
  const acc = active.account;
  if (typeof b.displayName === 'string') {
    const clean = b.displayName.trim().slice(0, 100);
    if (clean.length < 2) {
      res.status(400).json({ error: 'Nama tampilan minimal 2 karakter.' });
      return;
    }
    acc.displayName = clean;
  }
  if (typeof b.branch === 'string') {
    const clean = b.branch.trim().slice(0, 80);
    if (clean.length >= 2) acc.branch = clean;
  }
  if (typeof b.department === 'string') {
    const clean = b.department.trim().slice(0, 80);
    if (clean.length >= 2) acc.department = clean;
  }
  if (b.preferences && typeof b.preferences === 'object') {
    const p = b.preferences as Record<string, unknown>;
    const validMethods = new Set(['Transfer Bank', 'Tunai / Kas', 'QRIS', 'Giro / Cek', 'Tempo Korporat']);
    const nextPrefs: AccountPreferences = { ...(acc.preferences || {}) };
    if (typeof p.defaultPaymentMethod === 'string' && validMethods.has(p.defaultPaymentMethod)) {
      nextPrefs.defaultPaymentMethod = p.defaultPaymentMethod as AccountPreferences['defaultPaymentMethod'];
    }
    if (typeof p.autoSyncCorporateNotes === 'boolean') {
      nextPrefs.autoSyncCorporateNotes = p.autoSyncCorporateNotes;
    }
    if (typeof p.weatherThemeEnabled === 'boolean') {
      nextPrefs.weatherThemeEnabled = p.weatherThemeEnabled;
    }
    acc.preferences = nextPrefs;
  }
  acc.updatedAt = nowIso();
  saveAccounts();
  broadcastAvatarUpdated(acc);
  broadcastAccountsUpdated('account', acc.id);
  res.json({ ok: true, user: toPublicAccount(acc) });
});

app.post('/api/auth/username', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const b = (req.body || {}) as { newUsername?: unknown; currentPassword?: unknown };
  const rawNew = typeof b.newUsername === 'string' ? b.newUsername : '';
  const currentPassword = typeof b.currentPassword === 'string' ? b.currentPassword : '';
  if (!currentPassword || !verifyPassword(currentPassword, active.account.passwordHash)) {
    res.status(401).json({ error: 'Password saat ini tidak sesuai.' });
    return;
  }
  const uCheck = validateUsername(rawNew);
  if (!uCheck.ok) {
    res.status(400).json({ error: uCheck.error });
    return;
  }
  if (uCheck.value === active.account.username) {
    res.json({ ok: true, user: toPublicAccount(active.account) });
    return;
  }
  const clash = accounts.find((a) => a.id !== active.account.id && a.username === uCheck.value);
  if (clash) {
    res.status(409).json({ error: `Username "${uCheck.value}" sudah digunakan akun lain.` });
    return;
  }
  active.account.username = uCheck.value;
  active.account.updatedAt = nowIso();
  for (const sess of Object.values(sessions)) {
    if (sess.accountId === active.account.id) {
      sess.username = uCheck.value;
    }
  }
  saveAccounts();
  saveSessions();
  broadcastAvatarUpdated(active.account);
  broadcastAccountsUpdated('account', active.account.id);
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

app.post('/api/auth/email/link-google', checkCsrf, async (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const idToken = typeof (req.body || {}).idToken === 'string' ? (req.body as { idToken: string }).idToken : '';
  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({ error: 'Verifikasi akun Google gagal atau email belum terverifikasi.' });
    return;
  }
  const clash = accounts.find(
    (a) =>
      a.id !== active.account.id &&
      !(active.account.isBuiltIn && a.isBuiltIn) &&
      (a.googleUid === googleUser.localId ||
        (a.googleEmail && a.googleEmail.toLowerCase() === googleUser.email.toLowerCase()))
  );
  if (clash) {
    res.status(409).json({ error: 'Akun Google ini sudah terhubung dengan akun pengguna lain.' });
    return;
  }
  active.account.googleUid = googleUser.localId;
  active.account.googleEmail = googleUser.email.slice(0, 160);
  if (googleUser.photoUrl && /^https:\/\//.test(googleUser.photoUrl) && googleUser.photoUrl.length <= 500) {
    active.account.googleAvatarUrl = googleUser.photoUrl;
  }
  active.account.updatedAt = nowIso();
  saveAccounts();
  broadcastAvatarUpdated(active.account);
  broadcastAccountsUpdated('account', active.account.id);
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

app.post('/api/auth/email/send-verification', checkCsrf, async (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const email = (active.account.googleEmail || '').trim();
  if (!email) {
    res.status(400).json({ error: 'Akun Anda belum memiliki alamat Gmail terhubung. Hubungkan Gmail terlebih dahulu.' });
    return;
  }
  if (!isSmtpConfigured()) {
    res.status(503).json({
      smtpConfigured: false,
      error: 'Pengiriman email OTP otomatis belum dikonfigurasi pada server (variabel SMTP_HOST, SMTP_USER, SMTP_PASS belum diisi). Gunakan opsi Verifikasi Akun Google di bawah.',
    });
    return;
  }
  const issued = issueOtp(active.account.id, email, 'change_password');
  if (!issued.ok || !issued.code) {
    res.status(429).json({ error: `Tunggu ${issued.retryAfterSec} detik sebelum mengirim ulang kode verifikasi.` });
    return;
  }
  try {
    await sendOtpEmail(email, active.account.displayName, issued.code, 'change_password');
    res.json({ ok: true, maskedEmail: maskEmail(email), expiresInMinutes: 10 });
  } catch (err) {
    console.error('[smtp] send change_password OTP failed:', err);
    res.status(502).json({ error: 'Gagal mengirim email verifikasi melalui SMTP. Periksa konfigurasi SMTP server atau gunakan Verifikasi Akun Google.' });
  }
});

app.post('/api/auth/password/change', checkCsrf, async (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const b = (req.body || {}) as {
    newPassword?: unknown;
    currentPassword?: unknown;
    otpCode?: unknown;
    googleIdToken?: unknown;
    firebaseIdToken?: unknown;
  };
  const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';
  if (newPassword.length < 6 || newPassword.length > 100) {
    res.status(400).json({ error: 'Password baru minimal 6 karakter dan maksimal 100 karakter.' });
    return;
  }

  let verified = false;
  let verifiedOwnerToken = '';
  if (typeof b.googleIdToken === 'string' && b.googleIdToken.trim()) {
    const rawGoogleToken = b.googleIdToken.trim();
    const gu = await verifyFirebaseIdToken(rawGoogleToken);
    if (!gu || !gu.emailVerified) {
      res.status(401).json({ error: 'Verifikasi akun Google gagal.' });
      return;
    }
    const matchesUid = active.account.googleUid && active.account.googleUid === gu.localId;
    const matchesEmail =
      active.account.googleEmail && active.account.googleEmail.toLowerCase() === gu.email.toLowerCase();
    if (!matchesUid && !matchesEmail) {
      res.status(403).json({ error: 'Akun Google yang dipilih tidak cocok dengan Gmail akun ini.' });
      return;
    }
    verified = true;
    if (matchesUid) verifiedOwnerToken = rawGoogleToken;
  } else if (typeof b.otpCode === 'string' && b.otpCode.trim()) {
    const check = consumeOtp(active.account.id, 'change_password', b.otpCode.trim());
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    verified = true;
  } else if (typeof b.currentPassword === 'string' && b.currentPassword) {
    if (!verifyPassword(b.currentPassword, active.account.passwordHash)) {
      res.status(401).json({ error: 'Password saat ini salah.' });
      return;
    }
    verified = true;
  }

  if (!verified) {
    res.status(400).json({
      error: 'Masukkan password saat ini, kode OTP Gmail, atau lakukan verifikasi Akun Google.',
    });
    return;
  }

  active.account.passwordHash = hashPassword(newPassword);
  active.account.updatedAt = nowIso();
  saveAccounts();

  if (!active.account.isBuiltIn && active.account.googleUid) {
    let tokenForCloud = verifiedOwnerToken;
    if (!tokenForCloud && typeof b.firebaseIdToken === 'string' && b.firebaseIdToken.trim()) {
      const candidate = b.firebaseIdToken.trim();
      const gu = await verifyFirebaseIdToken(candidate);
      if (gu && gu.emailVerified && gu.localId === active.account.googleUid) {
        tokenForCloud = candidate;
      }
    }
    if (tokenForCloud) {
      await upsertAccountCredentialWithToken(active.account, tokenForCloud);
    }
  }

  // Revoke all other sessions for this account while preserving the active one
  const currentTokenHash = active.session.tokenHash;
  let removedOthers = false;
  for (const [tokenHash, sess] of Object.entries(sessions)) {
    if (sess.accountId === active.account.id && tokenHash !== currentTokenHash) {
      delete sessions[tokenHash];
      removedOthers = true;
    }
  }
  if (removedOthers) saveSessions();

  res.json({ ok: true, message: 'Password berhasil diperbarui.' });
});

app.post('/api/auth/forgot-password/request', checkCsrf, async (req, res) => {
  const b = (req.body || {}) as { identifier?: unknown };
  const identifier = typeof b.identifier === 'string' ? b.identifier.trim().toLowerCase() : '';
  if (!identifier || identifier.length < 3) {
    res.status(400).json({ error: 'Masukkan username atau alamat Gmail yang terdaftar.' });
    return;
  }

  if (!isSmtpConfigured()) {
    res.status(503).json({
      smtpConfigured: false,
      error: 'Pengiriman email OTP reset otomatis belum aktif di server (SMTP belum dikonfigurasi). Silakan gunakan tombol "Verifikasi dengan Akun Google" untuk mengatur ulang password.',
    });
    return;
  }

  // Generic response to prevent account enumeration
  const genericResponse = {
    ok: true,
    smtpConfigured: true,
    message: 'Jika akun dan alamat Gmail terdaftar ditemukan, kode verifikasi 6 digit telah dikirim ke Gmail Anda.',
  };

  const account = accounts.find(
    (a) =>
      a.username === identifier ||
      (a.googleEmail && a.googleEmail.toLowerCase() === identifier)
  );
  if (!account || !account.googleEmail) {
    res.json(genericResponse);
    return;
  }

  const issued = issueOtp(account.id, account.googleEmail, 'reset_password');
  if (!issued.ok || !issued.code) {
    res.status(429).json({
      error: `Tunggu ${issued.retryAfterSec} detik sebelum meminta kode verifikasi baru.`,
    });
    return;
  }

  try {
    await sendOtpEmail(account.googleEmail, account.displayName, issued.code, 'reset_password');
  } catch (err) {
    console.error('[smtp] send reset_password OTP failed:', err);
    res.status(502).json({
      error: 'Gagal mengirim email reset password melalui SMTP. Silakan gunakan opsi Verifikasi dengan Akun Google.',
    });
    return;
  }

  res.json(genericResponse);
});

app.post('/api/auth/forgot-password/confirm', checkCsrf, (req, res) => {
  const b = (req.body || {}) as { identifier?: unknown; code?: unknown; newPassword?: unknown };
  const identifier = typeof b.identifier === 'string' ? b.identifier.trim().toLowerCase() : '';
  const code = typeof b.code === 'string' ? b.code.trim() : '';
  const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';

  if (!identifier || !code) {
    res.status(400).json({ error: 'Username/Gmail dan kode verifikasi wajib diisi.' });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 100) {
    res.status(400).json({ error: 'Password baru minimal 6 karakter dan maksimal 100 karakter.' });
    return;
  }

  const account = accounts.find(
    (a) =>
      a.username === identifier ||
      (a.googleEmail && a.googleEmail.toLowerCase() === identifier)
  );
  if (!account) {
    res.status(400).json({ error: 'Kode verifikasi tidak valid atau sudah kedaluwarsa.' });
    return;
  }

  const check = consumeOtp(account.id, 'reset_password', code);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }

  account.passwordHash = hashPassword(newPassword);
  account.updatedAt = nowIso();
  saveAccounts();
  revokeSessionsForAccount(account.id);
  closeStreamsForAccount(account.id, 'Password telah direset. Silakan login kembali.');

  res.json({ ok: true, username: account.username, message: 'Password berhasil direset. Silakan masuk dengan password baru Anda.' });
});

app.post('/api/auth/forgot-password/google-reset', checkCsrf, async (req, res) => {
  const b = (req.body || {}) as { idToken?: unknown; newPassword?: unknown };
  const idToken = typeof b.idToken === 'string' ? b.idToken.trim() : '';
  const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';

  if (!idToken) {
    res.status(400).json({ error: 'Token verifikasi Google wajib disertakan.' });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 100) {
    res.status(400).json({ error: 'Password baru minimal 6 karakter dan maksimal 100 karakter.' });
    return;
  }

  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({ error: 'Verifikasi akun Google gagal atau email belum terverifikasi.' });
    return;
  }

  const { account } = await findOrRestoreAccountByGoogle(googleUser, idToken, {
    includeBuiltIn: true,
  });
  if (!account) {
    res.status(404).json({
      error: `Akun Gmail "${googleUser.email}" belum terhubung dengan akun TIKI FinanceHub mana pun.`,
    });
    return;
  }

  account.passwordHash = hashPassword(newPassword);
  account.updatedAt = nowIso();
  saveAccounts();
  if (!account.isBuiltIn && account.googleUid === googleUser.localId) {
    await upsertAccountCredentialWithToken(account, idToken);
  }
  revokeSessionsForAccount(account.id);
  closeStreamsForAccount(account.id, 'Password telah direset. Silakan login kembali.');

  res.json({
    ok: true,
    username: account.username,
    message: `Password untuk akun @${account.username} berhasil direset. Silakan login kembali.`,
  });
});

// Shared helper: resolve a verified Google account consistently across login, registration, and status check
async function findOrRestoreAccountByGoogle(
  googleUser: VerifiedGoogleUser,
  idToken: string,
  options: { includeBuiltIn: boolean }
): Promise<{ account?: AccountRecord; restoredFromCloud: boolean }> {
  const normalizedEmail = googleUser.email.toLowerCase();
  const safeGooglePhoto =
    googleUser.photoUrl &&
    googleUser.photoUrl.length <= 500 &&
    /^https:\/\//.test(googleUser.photoUrl)
      ? googleUser.photoUrl
      : undefined;

  let restoredFromCloud = false;
  let account = accounts.find(
    (a) =>
      (options.includeBuiltIn || !a.isBuiltIn) &&
      (a.googleUid === googleUser.localId ||
        (a.googleEmail && a.googleEmail.toLowerCase() === normalizedEmail))
  );

  // Query caller's own appAccounts doc via Firestore rules to restore after restart or pull newer cloud profile/permissions
  const cloudDocs = await queryFirestoreAccountsByGoogleUid(googleUser.localId, idToken);
  if (cloudDocs.length > 0) {
    const cloudDoc = cloudDocs[0];
    const cloudId = typeof cloudDoc.id === 'string' ? cloudDoc.id : '';
    const existingById =
      account ||
      accounts.find((a) => (options.includeBuiltIn || !a.isBuiltIn) && a.id === cloudId);
    let cloudAvatar: string | undefined;
    if (cloudDoc.hasCustomAvatar === true && cloudId) {
      const avDoc = await fetchFirestoreDocWithToken('accountAvatars', cloudId, idToken);
      if (avDoc && isSafeRasterAvatarDataUrl(avDoc.avatarUrl)) {
        cloudAvatar = avDoc.avatarUrl;
      }
    }
    const localUpdatedMs = existingById ? Date.parse(existingById.updatedAt || '') || 0 : -1;
    const cloudUpdatedMs =
      typeof cloudDoc.updatedAt === 'string' ? Date.parse(cloudDoc.updatedAt) || 0 : 0;

    if (!existingById) {
      const hydrated = sanitizeCloudAccountToRecord(cloudDoc, undefined, cloudAvatar);
      if (hydrated && (options.includeBuiltIn || !hydrated.isBuiltIn)) {
        // Avoid username collision with unrelated local account
        const conflict = accounts.find(
          (a) => a.username === hydrated.username && a.id !== hydrated.id
        );
        if (!conflict) {
          accounts.push(hydrated);
          saveAccounts();
          account = hydrated;
          restoredFromCloud = true;
          broadcastLiveEvent('accounts:updated', {
            kind: 'cloud_restore',
            targetAccountId: hydrated.id,
          });
        }
      }
    } else if (cloudUpdatedMs > localUpdatedMs || (cloudAvatar && !existingById.avatarUrl)) {
      const merged = sanitizeCloudAccountToRecord(cloudDoc, existingById, cloudAvatar);
      if (merged) {
        const idx = accounts.findIndex((a) => a.id === existingById.id);
        if (idx >= 0) {
          accounts[idx] = merged;
          saveAccounts();
          account = merged;
          broadcastLiveEvent('avatar:updated', { targetAccountId: merged.id });
        }
      }
    } else {
      account = existingById;
    }
  }

  // Keep googleUid / googleEmail / googleAvatarUrl aligned with the verified Google identity
  if (account) {
    let identityChanged = false;
    if (account.googleUid !== googleUser.localId) {
      account.googleUid = googleUser.localId;
      identityChanged = true;
    }
    const clippedEmail = googleUser.email.slice(0, 160);
    if (!account.googleEmail || account.googleEmail.toLowerCase() !== normalizedEmail) {
      account.googleEmail = clippedEmail;
      identityChanged = true;
    }
    if (safeGooglePhoto && account.googleAvatarUrl !== safeGooglePhoto) {
      account.googleAvatarUrl = safeGooglePhoto;
      identityChanged = true;
    }
    if (identityChanged) {
      saveAccounts();
    }
    // Restore owner-only salted scrypt passwordHash from /accountCredentials/{accountId} (never touches built-in accounts)
    if (!account.isBuiltIn && account.googleUid === googleUser.localId) {
      const cloudCred = await fetchAccountCredentialWithToken(
        account.id,
        googleUser.localId,
        idToken
      );
      if (cloudCred) {
        const localUpdatedMs = Date.parse(account.updatedAt || '') || 0;
        if (restoredFromCloud || cloudCred.updatedAtMs >= localUpdatedMs) {
          if (account.passwordHash !== cloudCred.passwordHash) {
            account.passwordHash = cloudCred.passwordHash;
            saveAccounts();
          }
        }
      }
    }
  }

  return { account, restoredFromCloud };
}

// Login with verified Google account (automatically restores registered account from Cloud Firestore if server restarted)
app.post('/api/auth/google-login', checkCsrf, async (req, res) => {
  const body = (req.body || {}) as { idToken?: unknown };
  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({ error: 'Verifikasi akun Google gagal atau email belum terverifikasi.' });
    return;
  }

  const { account, restoredFromCloud } = await findOrRestoreAccountByGoogle(googleUser, idToken, {
    includeBuiltIn: true,
  });

  if (!account) {
    res.status(404).json({
      code: 'ACCOUNT_NOT_REGISTERED',
      error: `Akun Google "${googleUser.email}" belum terdaftar di Finance TIKI PLW. Silakan daftar melalui tab Daftar Akun terlebih dahulu.`,
    });
    return;
  }

  if (account.status === 'pending') {
    res.status(403).json({
      code: 'PENDING_APPROVAL',
      error: 'Akun Anda masih menunggu izin akses dari DIREKTUR TIKI PLW.',
    });
    return;
  }
  if (account.status === 'rejected') {
    res.status(403).json({
      code: 'REJECTED',
      error: 'Permintaan akses akun Anda ditolak oleh DIREKTUR TIKI PLW.',
    });
    return;
  }
  if (account.status === 'revoked') {
    res.status(403).json({
      code: 'REVOKED',
      error: 'Akses akun Anda telah dinonaktifkan oleh DIREKTUR TIKI PLW.',
    });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  sessions[tokenHash] = {
    tokenHash,
    accountId: account.id,
    username: account.username,
    role: account.role,
    createdAt: now,
    lastActiveAt: now,
  };
  saveSessions();
  setSessionCookie(req, res, rawToken);

  res.json({
    authenticated: true,
    restoredFromCloud,
    user: toPublicAccount(account),
    lastActiveAt: now,
    pendingCount:
      account.role === 'direktur' || account.role === 'admin' ? countPendingTotal() : 0,
  });
});

// Reconcile all registered accounts & custom avatars from Cloud Firestore (Direktur/Admin + verified Firestore admin token)
app.post('/api/accounts/reconcile-from-cloud', checkCsrf, async (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;

  const body = (req.body || {}) as { idToken?: unknown };
  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({ error: 'Token Google tidak valid atau belum terverifikasi.' });
    return;
  }

  const listAcc = await listFirestoreCollectionWithToken('appAccounts', idToken, 200);
  if (!listAcc.ok) {
    const emailLower = (googleUser.email || '').trim().toLowerCase();
    const isBootstrap =
      emailLower === 'frzznaim@gmail.com' ||
      emailLower === 'frzzberkas@gmail.com' ||
      emailLower === 'frzzundip@gmail.com';
    const rawMsg = (() => {
      if (!listAcc.errorDetail) return '';
      try {
        const parsed = JSON.parse(listAcc.errorDetail) as { error?: { message?: string } };
        return typeof parsed?.error?.message === 'string' ? parsed.error.message.trim() : '';
      } catch {
        return '';
      }
    })();
    if (listAcc.status === 403) {
      console.warn(
        `[cloud-sync] appAccounts 403 (non-admin or pending rules) for ${googleUser.email} (bootstrap=${isBootstrap})`
      );
      res.json({
        ok: true,
        cloudAdminMissing: true,
        restoredCount: 0,
        updatedCount: 0,
        accounts: accounts.map(toPublicAccount),
        pendingCount: countPendingTotal(),
      });
      return;
    }
    const detailSuffix = rawMsg ? ` (${rawMsg})` : '';
    res.status(502).json({
      error: `Gagal membaca daftar akun dari Cloud Firestore${detailSuffix}.`,
    });
    return;
  }

  const listAv = await listFirestoreCollectionWithToken('accountAvatars', idToken, 200);
  const avatarMap = new Map<string, string>();
  if (listAv.ok) {
    for (const av of listAv.docs) {
      if (typeof av.id === 'string' && isSafeRasterAvatarDataUrl(av.avatarUrl)) {
        avatarMap.set(av.id, av.avatarUrl);
      }
    }
  }

  let restoredCount = 0;
  let updatedCount = 0;
  for (const cloudDoc of listAcc.docs) {
    const cloudId = typeof cloudDoc.id === 'string' ? cloudDoc.id : '';
    if (!cloudId) continue;
    const cloudAvatar = avatarMap.get(cloudId);
    const existingIdx = accounts.findIndex((a) => a.id === cloudId);
    if (existingIdx < 0) {
      const hydrated = sanitizeCloudAccountToRecord(cloudDoc, undefined, cloudAvatar);
      if (!hydrated) continue;
      // Check username/googleUid collision
      const conflictIdx = accounts.findIndex(
        (a) =>
          (a.googleUid && hydrated.googleUid && a.googleUid === hydrated.googleUid) ||
          a.username === hydrated.username
      );
      if (conflictIdx >= 0) continue;
      accounts.push(hydrated);
      restoredCount += 1;
    } else {
      const existing = accounts[existingIdx];
      const localMs = Date.parse(existing.updatedAt || '') || 0;
      const cloudMs =
        typeof cloudDoc.updatedAt === 'string' ? Date.parse(cloudDoc.updatedAt) || 0 : 0;
      if (cloudMs > localMs || (cloudAvatar && !existing.avatarUrl)) {
        const merged = sanitizeCloudAccountToRecord(cloudDoc, existing, cloudAvatar);
        if (merged) {
          accounts[existingIdx] = merged;
          // Keep active session roles in sync
          for (const sess of Object.values(sessions)) {
            if (sess.accountId === merged.id) {
              sess.role = merged.role;
              sess.username = merged.username;
            }
          }
          updatedCount += 1;
        }
      }
    }
  }

  if (restoredCount > 0 || updatedCount > 0) {
    saveAccounts();
    saveSessions();
    broadcastLiveEvent('accounts:updated', { kind: 'cloud_reconcile', actorId: manager.id });
    broadcastLiveEvent('avatar:updated', { actorId: manager.id });
  }

  res.json({
    ok: true,
    restoredCount,
    updatedCount,
    accounts: accounts.map(toPublicAccount),
    pendingCount: countPendingTotal(),
  });
});

// Permanently delete the caller's own registered account (requires password or verified Google confirmation)
app.post('/api/auth/account/delete', checkCsrf, async (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan login kembali.', expired: true });
    return;
  }

  const account = active.account;
  if (account.isBuiltIn || isBuiltInAccountId(account.id)) {
    res.status(400).json({
      code: 'BUILT_IN_PROTECTED',
      error:
        'Akun bawaan utama sistem tidak dapat dihapus permanen agar akses manajemen cabang tidak terkunci. Anda tetap dapat menghapusnya dari daftar perangkat ini.',
    });
    return;
  }

  const b = (req.body || {}) as {
    currentPassword?: unknown;
    googleIdToken?: unknown;
    firebaseIdToken?: unknown;
  };

  let verified = false;
  let ownerToken = '';

  if (typeof b.googleIdToken === 'string' && b.googleIdToken.trim()) {
    const rawToken = b.googleIdToken.trim();
    const gu = await verifyFirebaseIdToken(rawToken);
    if (!gu || !gu.emailVerified) {
      res.status(401).json({ error: 'Verifikasi akun Google gagal.' });
      return;
    }
    const matchesUid = account.googleUid && account.googleUid === gu.localId;
    const matchesEmail =
      account.googleEmail && account.googleEmail.toLowerCase() === gu.email.toLowerCase();
    if (!matchesUid && !matchesEmail) {
      res.status(403).json({ error: 'Akun Google yang dipilih tidak cocok dengan akun ini.' });
      return;
    }
    verified = true;
    if (matchesUid) ownerToken = rawToken;
  } else if (typeof b.currentPassword === 'string' && b.currentPassword) {
    if (!verifyPassword(b.currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Password saat ini salah.' });
      return;
    }
    verified = true;
  }

  if (!verified) {
    res.status(400).json({
      error: 'Masukkan password saat ini atau verifikasi akun Google untuk menghapus akun.',
    });
    return;
  }

  // Optional silent cleanup token when user verified by password
  if (!ownerToken && typeof b.firebaseIdToken === 'string' && b.firebaseIdToken.trim() && account.googleUid) {
    const candidate = b.firebaseIdToken.trim();
    const gu = await verifyFirebaseIdToken(candidate);
    if (gu && gu.emailVerified && gu.localId === account.googleUid) {
      ownerToken = candidate;
    }
  }

  const deletedId = account.id;
  const deletedUsername = account.username;

  if (ownerToken) {
    await deleteFirestoreDocWithToken('accountCredentials', deletedId, ownerToken);
    await deleteFirestoreDocWithToken('accountAvatars', deletedId, ownerToken);
    await deleteFirestoreDocWithToken('appAccounts', deletedId, ownerToken);
  }

  const idx = accounts.findIndex((a) => a.id === deletedId);
  if (idx >= 0) {
    accounts.splice(idx, 1);
    saveAccounts();
  }
  revokeSessionsForAccount(deletedId);
  closeStreamsForAccount(deletedId, 'Akun Anda telah dihapus permanen.');
  clearSessionCookie(req, res);
  broadcastAccountsUpdated('account', deletedId);

  res.json({
    ok: true,
    deletedUsername,
    message: `Akun @${deletedUsername} berhasil dihapus secara permanen.`,
  });
});

// Check registration status for a verified Google account
app.post('/api/accounts/status', checkCsrf, async (req, res) => {
  const body = (req.body || {}) as { idToken?: unknown };
  const idToken = typeof body.idToken === 'string' ? body.idToken : '';
  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({ error: 'Verifikasi akun Google gagal atau email belum terverifikasi.' });
    return;
  }
  const { account: existing } = await findOrRestoreAccountByGoogle(googleUser, idToken, {
    includeBuiltIn: false,
  });
  if (!existing) {
    res.json({ registered: false, account: null });
    return;
  }
  res.json({ registered: true, account: toPublicAccount(existing) });
});

// Register a new employee account (requires verified Google ID token + username + password)
app.post('/api/accounts/register', checkCsrf, async (req, res) => {
  const body = (req.body || {}) as {
    idToken?: unknown;
    username?: unknown;
    password?: unknown;
    displayName?: unknown;
  };
  const idToken = typeof body.idToken === 'string' ? body.idToken : '';
  const rawUsername = typeof body.username === 'string' ? body.username : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const rawDisplayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';

  const googleUser = await verifyFirebaseIdToken(idToken);
  if (!googleUser || !googleUser.emailVerified) {
    res.status(401).json({
      error: 'Anda harus memverifikasi akun Google terlebih dahulu sebelum mendaftar.',
    });
    return;
  }

  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) {
    res.status(400).json({ error: uCheck.error });
    return;
  }

  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'Password minimal 6 karakter dan maksimal 100 karakter.' });
    return;
  }

  const { account: existingByGoogle } = await findOrRestoreAccountByGoogle(googleUser, idToken, {
    includeBuiltIn: true,
  });
  if (existingByGoogle) {
    res.status(409).json({
      code: 'GOOGLE_ALREADY_REGISTERED',
      account: toPublicAccount(existingByGoogle),
      error:
        existingByGoogle.status === 'pending'
          ? `Akun Google ini sudah terdaftar dengan username "${existingByGoogle.username}" dan masih menunggu izin akses dari DIREKTUR TIKI PLW.`
          : existingByGoogle.status === 'approved'
            ? `Akun Google ini sudah terdaftar dengan username "${existingByGoogle.username}". Silakan langsung klik "Masuk dengan Akun Google" atau login dengan username tersebut.`
            : 'Akun Google ini sudah pernah didaftarkan sebelumnya. Hubungi DIREKTUR TIKI PLW.',
    });
    return;
  }

  const existingByUsername = accounts.find((a) => a.username === uCheck.value);
  if (existingByUsername) {
    res.status(409).json({
      error: `Username "${uCheck.value}" sudah digunakan. Silakan pilih username lain.`,
    });
    return;
  }

  const ts = nowIso();
  const displayName = (rawDisplayName || googleUser.displayName || googleUser.email.split('@')[0] || 'Karyawan TIKI').slice(0, 100);
  const newAcc: AccountRecord = {
    id: `acc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
    username: uCheck.value,
    displayName,
    role: 'karyawan',
    status: 'pending',
    passwordHash: hashPassword(password),
    googleUid: googleUser.localId,
    googleEmail: googleUser.email.slice(0, 160),
    googleAvatarUrl:
      googleUser.photoUrl && googleUser.photoUrl.length <= 500 && /^https:\/\//.test(googleUser.photoUrl)
        ? googleUser.photoUrl
        : undefined,
    branch: 'Agen Utama Kota Palu',
    department: 'Operasional Cabang',
    createdAt: ts,
    updatedAt: ts,
    isBuiltIn: false,
  };

  accounts.push(newAcc);
  saveAccounts();
  broadcastAccountsUpdated('pending', newAcc.id);

  // Save profile first so /accountCredentials create rule can verify owner googleUid, then persist owner-only scrypt hash
  const appDocSaved = await upsertRegistrationAppAccountWithToken(newAcc, idToken);
  if (appDocSaved) {
    await upsertAccountCredentialWithToken(newAcc, idToken);
  }

  res.status(201).json({
    ok: true,
    account: toPublicAccount(newAcc),
    message:
      'Pendaftaran berhasil dikirim. Status akun Anda saat ini menunggu izin akses dari DIREKTUR TIKI PLW.',
  });
});

// Middleware: Direktur & Admin (plw.direktur & plw.naim)
function requireDirekturOrAdmin(req: Request, res: Response): AccountRecord | null {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return null;
  }
  if (active.account.role !== 'direktur' && active.account.role !== 'admin') {
    res.status(403).json({
      error: 'Akses ditolak. Hanya akun plw.direktur dan plw.naim yang dapat mengelola izin akun.',
    });
    return null;
  }
  return active.account;
}

app.get('/api/accounts', (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const list = [...accounts]
    .sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      if (a.isBuiltIn && !b.isBuiltIn) return -1;
      if (b.isBuiltIn && !a.isBuiltIn) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .map(toPublicAccount);

  res.json({
    accounts: list,
    pendingCount: countPendingTotal(),
  });
});

app.post('/api/accounts/:id/approve', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const target = accounts.find((a) => a.id === req.params.id && !a.isBuiltIn);
  if (!target) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }
  const ts = nowIso();
  target.status = 'approved';
  target.approvedAt = ts;
  target.approvedBy = manager.username;
  target.rejectedReason = undefined;
  target.updatedAt = ts;
  saveAccounts();
  broadcastAccountsUpdated('account', target.id);
  broadcastAvatarUpdated(target);
  res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
});

app.post('/api/accounts/:id/reject', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const target = accounts.find((a) => a.id === req.params.id && !a.isBuiltIn);
  if (!target) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }
  const reason =
    typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : '';
  target.status = 'rejected';
  target.rejectedReason = reason || undefined;
  target.updatedAt = nowIso();
  revokeSessionsForAccount(target.id);
  closeStreamsForAccount(target.id, 'Akses akun ditolak.');
  saveAccounts();
  broadcastAccountsUpdated('account', target.id);
  res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
});

app.post('/api/accounts/:id/revoke', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const target = accounts.find((a) => a.id === req.params.id && !a.isBuiltIn);
  if (!target) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }
  target.status = 'revoked';
  target.updatedAt = nowIso();
  revokeSessionsForAccount(target.id);
  closeStreamsForAccount(target.id, 'Akses akun dinonaktifkan.');
  saveAccounts();
  broadcastAccountsUpdated('account', target.id);
  res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
});

app.post('/api/accounts/:id/delete', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const idx = accounts.findIndex((a) => a.id === req.params.id && !a.isBuiltIn);
  if (idx === -1) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }
  const [removed] = accounts.splice(idx, 1);
  revokeSessionsForAccount(removed.id);
  closeStreamsForAccount(removed.id, 'Akun telah dihapus.');
  saveAccounts();
  broadcastAccountsUpdated('account', removed.id);
  res.json({ ok: true, pendingCount: countPendingTotal() });
});

// Employee requests access to a locked menu
app.post('/api/menu-requests', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  const body = (req.body || {}) as { route?: unknown; reason?: unknown };
  if (!isLockableMenu(body.route)) {
    res.status(400).json({ error: 'Menu yang diajukan tidak valid.' });
    return;
  }
  const route = body.route;
  if (canUserAccessRoute(active.account, route)) {
    res.json({
      ok: true,
      alreadyAllowed: true,
      user: toPublicAccount(active.account),
    });
    return;
  }
  const reason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
  const ts = nowIso();
  const list = Array.isArray(active.account.menuRequests) ? [...active.account.menuRequests] : [];
  const idx = list.findIndex((r) => r.route === route);
  const nextReq: MenuAccessRequest = {
    route,
    status: 'pending',
    requestedAt: ts,
    reason: reason || undefined,
  };
  if (idx >= 0) {
    list[idx] = nextReq;
  } else {
    list.push(nextReq);
  }
  active.account.menuRequests = list;
  active.account.updatedAt = ts;
  saveAccounts();
  broadcastAccountsUpdated('menu', active.account.id);
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

app.post('/api/menu-requests/:route/cancel', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  if (!isLockableMenu(req.params.route)) {
    res.status(400).json({ error: 'Menu tidak valid.' });
    return;
  }
  const route = req.params.route;
  if (Array.isArray(active.account.menuRequests)) {
    active.account.menuRequests = active.account.menuRequests.filter(
      (r) => !(r.route === route && r.status === 'pending')
    );
    active.account.updatedAt = nowIso();
    saveAccounts();
    broadcastAccountsUpdated('menu', active.account.id);
  }
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

// Direktur & Admin grant/revoke per-menu access for any employee account
app.post('/api/accounts/:id/menus', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const target = accounts.find((a) => a.id === req.params.id && !a.isBuiltIn);
  if (!target) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }
  const body = (req.body || {}) as { route?: unknown; allow?: unknown };
  if (!isLockableMenu(body.route) || typeof body.allow !== 'boolean') {
    res.status(400).json({ error: 'Parameter menu atau izin tidak valid.' });
    return;
  }
  const route = body.route;
  const allow = body.allow;
  const ts = nowIso();

  const allowed = new Set<LockableMenuRoute>(
    Array.isArray(target.allowedMenus) ? target.allowedMenus : []
  );
  if (allow) {
    allowed.add(route);
  } else {
    allowed.delete(route);
  }
  target.allowedMenus = Array.from(allowed);

  const reqs = Array.isArray(target.menuRequests) ? [...target.menuRequests] : [];
  const idx = reqs.findIndex((r) => r.route === route);
  if (idx >= 0) {
    reqs[idx] = {
      ...reqs[idx],
      status: allow ? 'approved' : 'rejected',
      decidedAt: ts,
      decidedBy: manager.username,
    };
    target.menuRequests = reqs;
  }
  target.updatedAt = ts;
  saveAccounts();
  broadcastAccountsUpdated('menu', target.id);
  res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
});

// Employee requests full Director-equivalent access (all menus + managing accounts/approvals)
app.post('/api/full-access-requests', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  if (active.account.role === 'direktur' || active.account.role === 'admin') {
    res.json({
      ok: true,
      alreadyAllowed: true,
      user: toPublicAccount(active.account),
    });
    return;
  }
  const body = (req.body || {}) as { reason?: unknown };
  const reason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
  const ts = nowIso();
  active.account.fullAccessRequest = {
    status: 'pending',
    requestedAt: ts,
    reason: reason || undefined,
  };
  active.account.updatedAt = ts;
  saveAccounts();
  broadcastAccountsUpdated('account', active.account.id);
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

app.post('/api/full-access-requests/cancel', checkCsrf, (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return;
  }
  if (active.account.fullAccessRequest?.status === 'pending') {
    active.account.fullAccessRequest = undefined;
    active.account.updatedAt = nowIso();
    saveAccounts();
    broadcastAccountsUpdated('account', active.account.id);
  }
  res.json({ ok: true, user: toPublicAccount(active.account) });
});

// Direktur & Admin promote/demote registered accounts (up to full Director-equivalent access)
app.post('/api/accounts/:id/role', checkCsrf, (req, res) => {
  const manager = requireDirekturOrAdmin(req, res);
  if (!manager) return;
  const target = accounts.find((a) => a.id === req.params.id && !a.isBuiltIn);
  if (!target) {
    res.status(404).json({ error: 'Akun tidak ditemukan atau merupakan akun utama sistem.' });
    return;
  }
  if (target.id === manager.id) {
    res.status(400).json({ error: 'Anda tidak dapat menurunkan atau mengubah peran akun Anda sendiri.' });
    return;
  }
  const body = (req.body || {}) as { role?: unknown; decision?: unknown };
  const ts = nowIso();

  if (body.decision === 'reject') {
    target.fullAccessRequest = {
      status: 'rejected',
      requestedAt: target.fullAccessRequest?.requestedAt || ts,
      reason: target.fullAccessRequest?.reason,
      decidedAt: ts,
      decidedBy: manager.username,
    };
    target.updatedAt = ts;
    saveAccounts();
    broadcastAccountsUpdated('account', target.id);
    res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
    return;
  }

  if (body.role !== 'direktur' && body.role !== 'karyawan') {
    res.status(400).json({ error: 'Peran tujuan tidak valid.' });
    return;
  }

  if (body.role === 'direktur' && target.status !== 'approved') {
    target.status = 'approved';
    target.approvedAt = target.approvedAt || ts;
    target.approvedBy = target.approvedBy || manager.username;
    target.rejectedReason = undefined;
  }

  target.role = body.role;
  if (body.role === 'direktur') {
    target.allowedMenus = [...LOCKABLE_MENUS];
    if (Array.isArray(target.menuRequests)) {
      target.menuRequests = target.menuRequests.map((r) =>
        r.status === 'pending'
          ? { ...r, status: 'approved', decidedAt: ts, decidedBy: manager.username }
          : r
      );
    }
    target.fullAccessRequest = {
      status: 'approved',
      requestedAt: target.fullAccessRequest?.requestedAt || ts,
      reason: target.fullAccessRequest?.reason,
      decidedAt: ts,
      decidedBy: manager.username,
    };
  } else {
    target.fullAccessRequest =
      target.fullAccessRequest?.status === 'pending'
        ? {
            ...target.fullAccessRequest,
            status: 'rejected',
            decidedAt: ts,
            decidedBy: manager.username,
          }
        : undefined;
  }

  // Keep active in-memory/persisted sessions in sync with the updated role
  let sessionChanged = false;
  for (const s of Object.values(sessions)) {
    if (s.accountId === target.id && s.role !== target.role) {
      s.role = target.role;
      sessionChanged = true;
    }
  }
  if (sessionChanged) saveSessions();

  target.updatedAt = ts;
  saveAccounts();
  broadcastAccountsUpdated('account', target.id);
  broadcastAccountsUpdated('menu', target.id);
  res.json({ ok: true, account: toPublicAccount(target), pendingCount: countPendingTotal() });
});

// ---------- Server-side Finance Data Sync API (auto fallback when Google Cloud Auth isn't linked) ----------
function requireApprovedSession(req: Request, res: Response): AccountRecord | null {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return null;
  }
  return active.account;
}

app.get('/api/data/stream', (req, res) => {
  const active = getActiveSession(req);
  if (!active || active.expired) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.', expired: true });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = `${active.account.id}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  liveClients.set(clientId, {
    id: clientId,
    accountId: active.account.id,
    tokenHash: active.session.tokenHash,
    res,
    connectedAt: Date.now(),
  });

  writeSseEvent(res, 'ready', {
    updatedAt: financeStore.updatedAt,
    serverTime: Date.now(),
  });

  const cleanup = () => {
    liveClients.delete(clientId);
  };
  req.on('close', cleanup);
  req.on('error', cleanup);
});

app.get('/api/data/snapshot', (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const yearParam = Number(req.query.year || 0);
  const canSeeKhusus = canUserAccessRoute(user, 'khusus');
  const transactions = Object.values(financeStore.transactions).filter((tx) => {
    const id = String(tx.id || '');
    if (!canSeeKhusus && id.startsWith('monthly_dir_')) return false;
    if (yearParam >= 2000 && yearParam <= 2100 && Number(tx.year) > yearParam) return false;
    return true;
  });
  const corporateCompanies = Object.values(financeStore.corporateCompanies);
  const debts = Object.values(financeStore.debts).filter((d) => {
    if (!canSeeKhusus && d.scope === 'khusus') return false;
    return true;
  });
  res.json({
    transactions,
    corporateCompanies,
    dailyNotes: financeStore.dailyNotes,
    customDailyCategories: financeStore.customDailyCategories,
    customKhususCategories: canSeeKhusus ? financeStore.customKhususCategories : [],
    customSubAgens: financeStore.customSubAgens,
    customVaultCategories: financeStore.customVaultCategories,
    debts,
    vaultEntries: Object.values(financeStore.vaultEntries),
    updatedAt: financeStore.updatedAt,
  });
});

app.post('/api/data/transactions', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as Record<string, unknown>;
  const id = sanitizeSafeId(
    typeof b.customId === 'string' && b.customId.trim()
      ? b.customId.trim()
      : `tx_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    'tx'
  );
  if (id.startsWith('monthly_dir_') && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Keuangan Khusus.' });
    return;
  }
  const dateStr = typeof b.date === 'string' ? b.date.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    res.status(400).json({ error: 'Format tanggal tidak valid.' });
    return;
  }
  const [y, m] = dateStr.split('-').map(Number);
  const amount = Math.round(Number(b.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    res.status(400).json({ error: 'Nominal harus lebih dari 0.' });
    return;
  }
  const type = b.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran';
  const isManager = user.role === 'direktur' || user.role === 'admin';
  const requestedStatus =
    b.status === 'terverifikasi' || b.status === 'pending' || b.status === 'tercatat'
      ? b.status
      : 'tercatat';
  const status = isManager
    ? requestedStatus
    : requestedStatus === 'terverifikasi'
      ? 'tercatat'
      : requestedStatus;
  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);
  const doc: Record<string, unknown> = {
    id,
    menuId: typeof b.menuId === 'string' && b.menuId.trim() ? b.menuId.trim() : 'laporan-harian',
    type,
    date: dateStr,
    year: y,
    month: m,
    referenceNo: String(b.referenceNo || '').trim().slice(0, 60),
    category: String(b.category || 'Lain-lain').trim().slice(0, 80) || 'Lain-lain',
    description: String(b.description || '').trim().slice(0, 240),
    amount,
    branch: String(b.branch || 'Agen Utama Kota Palu').trim().slice(0, 80),
    paymentMethod: String(b.paymentMethod || 'Tunai / Kas').slice(0, 40),
    status,
    notes: String(b.notes || '').trim().slice(0, 400),
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
  for (const key of ['companyId', 'resi', 'refNo', 'puNo', 'recipient', 'destination', 'serviceType'] as const) {
    if (typeof b[key] === 'string') doc[key] = b[key].trim().slice(0, 160);
  }
  for (const key of ['weightKg', 'pcs', 'grossCost', 'surcharge', 'packing', 'insurance', 'disc5', 'disc10'] as const) {
    if (typeof b[key] === 'number' && Number.isFinite(b[key])) doc[key] = Math.max(0, b[key]);
  }
  financeStore.transactions[id] = doc;
  saveFinanceStore();
  broadcastLiveEvent(
    'tx:created',
    {
      transaction: doc,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: id.startsWith('monthly_dir_') }
  );
  if (isServerCorporateShipmentTx(doc) || isServerCodShipmentTx(doc)) {
    syncCorporateToDailyNote(dateStr, user, tzMeta, true);
  }
  res.status(201).json({ ok: true, id, transaction: doc });
});

app.patch('/api/data/transactions/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const id = req.params.id;
  const existing = financeStore.transactions[id];
  if (!existing) {
    res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    return;
  }
  if (id.startsWith('monthly_dir_') && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Keuangan Khusus.' });
    return;
  }
  const isManager = user.role === 'direktur' || user.role === 'admin';
  if (!isManager && existing.status === 'terverifikasi') {
    res.status(403).json({ error: 'Transaksi yang sudah terverifikasi terkunci.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const dateStr = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : String(existing.date);
  const [y, m] = dateStr.split('-').map(Number);
  const amount = b.amount !== undefined ? Math.round(Number(b.amount)) : Number(existing.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    res.status(400).json({ error: 'Nominal tidak valid.' });
    return;
  }
  const requestedStatus =
    b.status === 'terverifikasi' || b.status === 'pending' || b.status === 'tercatat'
      ? b.status
      : existing.status;
  const status = isManager
    ? requestedStatus
    : requestedStatus === 'terverifikasi'
      ? 'tercatat'
      : requestedStatus;
  const tzMeta = getRequestTzMeta(req);
  const updated: Record<string, unknown> = {
    ...existing,
    type: b.type === 'pemasukan' || b.type === 'pengeluaran' ? b.type : existing.type,
    date: dateStr,
    year: y,
    month: m,
    referenceNo: b.referenceNo !== undefined ? String(b.referenceNo).trim().slice(0, 60) : existing.referenceNo,
    category: b.category !== undefined ? String(b.category).trim().slice(0, 80) : existing.category,
    description: b.description !== undefined ? String(b.description).trim().slice(0, 240) : existing.description,
    amount,
    branch: b.branch !== undefined ? String(b.branch).trim().slice(0, 80) : existing.branch,
    paymentMethod: b.paymentMethod !== undefined ? String(b.paymentMethod).slice(0, 40) : existing.paymentMethod,
    status,
    notes: b.notes !== undefined ? String(b.notes).trim().slice(0, 400) : existing.notes,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    updatedAtMs: Date.now(),
  };
  for (const key of ['companyId', 'resi', 'refNo', 'puNo', 'recipient', 'destination', 'serviceType'] as const) {
    if (typeof b[key] === 'string') updated[key] = b[key].trim().slice(0, 160);
  }
  for (const key of ['weightKg', 'pcs', 'grossCost', 'surcharge', 'packing', 'insurance', 'disc5', 'disc10'] as const) {
    if (typeof b[key] === 'number' && Number.isFinite(b[key])) updated[key] = Math.max(0, b[key]);
  }
  const wasCorporate = isServerCorporateShipmentTx(existing) || isServerCodShipmentTx(existing);
  const oldDate = String(existing.date || '');
  financeStore.transactions[id] = updated;
  saveFinanceStore();
  broadcastLiveEvent(
    'tx:updated',
    {
      transaction: updated,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: id.startsWith('monthly_dir_') }
  );
  const isNowCorporate = isServerCorporateShipmentTx(updated) || isServerCodShipmentTx(updated);
  if (wasCorporate || isNowCorporate) {
    if (oldDate && oldDate !== dateStr) {
      syncCorporateToDailyNote(oldDate, user, tzMeta, true);
    }
    syncCorporateToDailyNote(dateStr, user, tzMeta, true);
  }
  res.json({ ok: true, transaction: updated });
});

app.post('/api/data/transactions/:id/status', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  if (user.role !== 'direktur' && user.role !== 'admin') {
    res.status(403).json({ error: 'Hanya Direktur & Admin yang dapat mengubah status verifikasi.' });
    return;
  }
  const existing = financeStore.transactions[req.params.id];
  if (!existing) {
    res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    return;
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const status = body.status;
  if (status !== 'tercatat' && status !== 'terverifikasi' && status !== 'pending') {
    res.status(400).json({ error: 'Status tidak valid.' });
    return;
  }
  const tzMeta = getRequestTzMeta(req);
  existing.status = status;
  if (typeof body.paymentMethod === 'string' && body.paymentMethod.trim()) {
    existing.paymentMethod = body.paymentMethod.trim().slice(0, 40);
  }
  existing.updatedBy = user.googleUid || user.id;
  existing.updatedByName = user.displayName;
  existing.updatedTz = tzMeta.updatedTz;
  existing.updatedTzId = tzMeta.updatedTzId;
  existing.updatedAtMs = Date.now();
  saveFinanceStore();
  broadcastLiveEvent(
    'tx:updated',
    {
      transaction: existing,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: req.params.id.startsWith('monthly_dir_') }
  );
  res.json({ ok: true, transaction: existing });
});

app.delete('/api/data/transactions/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const id = req.params.id;
  const existing = financeStore.transactions[id];
  if (!existing) {
    res.json({ ok: true });
    return;
  }
  if (id.startsWith('monthly_dir_') && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Keuangan Khusus.' });
    return;
  }
  const wasCorporate = isServerCorporateShipmentTx(existing);
  const wasCod = isServerCodShipmentTx(existing);
  const oldDate = String(existing.date || '');
  const tzMeta = getRequestTzMeta(req);
  const nowMs = Date.now();
  const sourceMenu = wasCorporate
    ? 'corporate'
    : wasCod
      ? 'cod'
      : id.startsWith('monthly_dir_')
        ? 'khusus'
        : 'daily';
  const sourceLabel = wasCorporate
    ? 'Pengiriman Corporate'
    : wasCod
      ? 'Pengiriman COD'
      : id.startsWith('monthly_dir_')
        ? 'Keuangan Khusus'
        : 'Laporan Harian';
  const trashId = `trash_${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  financeStore.trashItems[trashId] = {
    id: trashId,
    entityType: 'transaction',
    sourceMenu,
    sourceLabel,
    entityId: id,
    dateISO: oldDate,
    title: String(existing.description || existing.category || 'Transaksi'),
    category: String(existing.category || ''),
    amount: Math.max(0, Math.round(Number(existing.amount || 0))),
    txType: existing.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
    paymentMethod: String(existing.paymentMethod || ''),
    notes: String(existing.notes || ''),
    resi: typeof existing.resi === 'string' ? existing.resi : undefined,
    snapshot: { ...existing },
    deletedBy: user.id,
    deletedByName: user.displayName,
    deletedAtMs: nowMs,
    deletedTz: tzMeta.updatedTz,
    deletedTzId: tzMeta.updatedTzId,
  };
  delete financeStore.transactions[id];
  saveFinanceStore();
  broadcastLiveEvent(
    'tx:deleted',
    {
      id,
      year: existing.year,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: id.startsWith('monthly_dir_') }
  );
  broadcastLiveEvent(
    'trash:updated',
    {
      trashId,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: id.startsWith('monthly_dir_') }
  );
  if ((wasCorporate || wasCod) && oldDate) {
    syncCorporateToDailyNote(oldDate, user, tzMeta, true);
  }
  res.json({ ok: true, trashId });
});

app.post('/api/data/corporate-companies', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as Record<string, unknown>;
  const name = String(b.name || '').trim().slice(0, 160);
  if (name.length < 2) {
    res.status(400).json({ error: 'Nama perusahaan minimal 2 karakter.' });
    return;
  }
  const id = sanitizeSafeId(`corp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`, 'corp');
  const nowMs = Date.now();
  const doc = {
    id,
    name,
    customerId: String(b.customerId || '').trim().slice(0, 60),
    address: String(b.address || '').trim().slice(0, 240),
    province: String(b.province || '').trim().slice(0, 80),
    phone: String(b.phone || '').trim().slice(0, 40),
    contractNo: String(b.contractNo || '').trim().slice(0, 80),
    defaultDiscRate: b.defaultDiscRate === '5' || b.defaultDiscRate === '10' ? b.defaultDiscRate : 'none',
    createdBy: user.googleUid || user.id,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
  financeStore.corporateCompanies[id] = doc;
  saveFinanceStore();
  broadcastLiveEvent('company:created', {
    company: doc,
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.status(201).json({ ok: true, company: doc });
});

app.patch('/api/data/corporate-companies/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const existing = financeStore.corporateCompanies[req.params.id];
  if (!existing) {
    res.status(404).json({ error: 'Perusahaan tidak ditemukan.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const updated = {
    ...existing,
    name: b.name !== undefined ? String(b.name).trim().slice(0, 160) : existing.name,
    customerId: b.customerId !== undefined ? String(b.customerId).trim().slice(0, 60) : existing.customerId,
    address: b.address !== undefined ? String(b.address).trim().slice(0, 240) : existing.address,
    province: b.province !== undefined ? String(b.province).trim().slice(0, 80) : existing.province,
    phone: b.phone !== undefined ? String(b.phone).trim().slice(0, 40) : existing.phone,
    contractNo: b.contractNo !== undefined ? String(b.contractNo).trim().slice(0, 80) : existing.contractNo,
    defaultDiscRate:
      b.defaultDiscRate === '5' || b.defaultDiscRate === '10' || b.defaultDiscRate === 'none'
        ? b.defaultDiscRate
        : existing.defaultDiscRate,
    updatedAtMs: Date.now(),
  };
  financeStore.corporateCompanies[req.params.id] = updated;
  saveFinanceStore();
  broadcastLiveEvent('company:updated', {
    company: updated,
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.json({ ok: true, company: updated });
});

app.delete('/api/data/corporate-companies/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  delete financeStore.corporateCompanies[req.params.id];
  saveFinanceStore();
  broadcastLiveEvent('company:deleted', {
    id: req.params.id,
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.json({ ok: true });
});

app.put('/api/data/daily-notes/:date', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const dateISO = req.params.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    res.status(400).json({ error: 'Tanggal tidak valid.' });
    return;
  }
  const rawContent = String((req.body || {}).content || '').slice(0, 5000);
  const content = mergeManualNoteWithCorporate(rawContent, dateISO);
  const tzMeta = getRequestTzMeta(req);
  const note = {
    date: dateISO,
    content,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    updatedAtMs: Date.now(),
  };
  financeStore.dailyNotes[dateISO] = note;
  saveFinanceStore();
  broadcastLiveEvent('note:updated', {
    note,
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.json({ ok: true, note });
});

// Shared custom categories (synced across all registered accounts)
app.post('/api/data/categories', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as { scope?: unknown; name?: unknown };
  const scope = b.scope === 'khusus' ? 'khusus' : b.scope === 'daily' ? 'daily' : null;
  if (!scope) {
    res.status(400).json({ error: 'Scope kategori tidak valid.' });
    return;
  }
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Keuangan Khusus.' });
    return;
  }
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  if (name.length < 2) {
    res.status(400).json({ error: 'Nama kategori minimal 2 karakter.' });
    return;
  }
  const list =
    scope === 'khusus' ? financeStore.customKhususCategories : financeStore.customDailyCategories;
  const exists = list.some((c) => c.toLowerCase() === name.toLowerCase());
  if (!exists) {
    list.push(name);
    if (scope === 'khusus') {
      financeStore.customKhususCategories = list.slice(0, 120);
    } else {
      financeStore.customDailyCategories = list.slice(0, 120);
    }
    saveFinanceStore();
    broadcastLiveEvent(
      'categories:updated',
      {
        scope,
        categories: scope === 'khusus' ? financeStore.customKhususCategories : financeStore.customDailyCategories,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus: scope === 'khusus' }
    );
  }
  res.json({
    ok: true,
    scope,
    categories: scope === 'khusus' ? financeStore.customKhususCategories : financeStore.customDailyCategories,
  });
});

app.delete('/api/data/categories', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as { scope?: unknown; name?: unknown };
  const scope = b.scope === 'khusus' ? 'khusus' : b.scope === 'daily' ? 'daily' : null;
  if (!scope) {
    res.status(400).json({ error: 'Scope kategori tidak valid.' });
    return;
  }
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Keuangan Khusus.' });
    return;
  }
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'Nama kategori tidak boleh kosong.' });
    return;
  }
  const lower = name.toLowerCase();
  const current =
    scope === 'khusus' ? financeStore.customKhususCategories : financeStore.customDailyCategories;
  const next = current.filter((c) => c.trim().toLowerCase() !== lower);
  if (next.length !== current.length) {
    if (scope === 'khusus') {
      financeStore.customKhususCategories = next;
    } else {
      financeStore.customDailyCategories = next;
    }
    saveFinanceStore();
    broadcastLiveEvent(
      'categories:updated',
      {
        scope,
        categories: next,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus: scope === 'khusus' }
    );
  }
  res.json({
    ok: true,
    scope,
    categories: next,
  });
});

// Shared custom Sub Agens (synced across all registered accounts)
app.post('/api/data/sub-agens', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as { name?: unknown };
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  if (name.length < 2) {
    res.status(400).json({ error: 'Nama Sub Agen minimal 2 karakter.' });
    return;
  }
  const exists = financeStore.customSubAgens.some((s) => s.toLowerCase() === name.toLowerCase());
  if (!exists) {
    financeStore.customSubAgens = [...financeStore.customSubAgens, name].slice(0, 120);
    saveFinanceStore();
    broadcastLiveEvent('sub_agens:updated', {
      subAgens: financeStore.customSubAgens,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true, subAgens: financeStore.customSubAgens });
});

app.delete('/api/data/sub-agens/:name', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const target = decodeURIComponent(req.params.name || '').trim().toLowerCase();
  const next = financeStore.customSubAgens.filter((s) => s.toLowerCase() !== target);
  if (next.length !== financeStore.customSubAgens.length) {
    financeStore.customSubAgens = next;
    saveFinanceStore();
    broadcastLiveEvent('sub_agens:updated', {
      subAgens: financeStore.customSubAgens,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true, subAgens: financeStore.customSubAgens });
});

// Vault / Brankas categories & entries (accessible to all approved accounts)
function sanitizeVaultBucket(raw: unknown): 'tunai_penjualan' | 'sedekah' | 'lainnya' | null {
  return raw === 'tunai_penjualan' || raw === 'sedekah' || raw === 'lainnya' ? raw : null;
}

function defaultVaultCategory(bucket: 'tunai_penjualan' | 'sedekah' | 'lainnya', raw?: unknown): string {
  const clean = typeof raw === 'string' ? raw.trim().slice(0, 60) : '';
  if (bucket === 'tunai_penjualan') return 'Tunai Penjualan';
  if (bucket === 'sedekah') return 'Sedekah';
  return clean || 'Uang Lainnya';
}

app.get('/api/data/vault/entries', (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  res.json({
    entries: Object.values(financeStore.vaultEntries),
    categories: financeStore.customVaultCategories,
  });
});

app.post('/api/data/vault/categories', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as { name?: unknown };
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  if (name.length < 2) {
    res.status(400).json({ error: 'Nama kategori brankas minimal 2 karakter.' });
    return;
  }
  const exists = financeStore.customVaultCategories.some((c) => c.toLowerCase() === name.toLowerCase());
  if (!exists) {
    financeStore.customVaultCategories = [...financeStore.customVaultCategories, name].slice(0, 50);
    saveFinanceStore();
    broadcastLiveEvent('vault_categories:updated', {
      categories: financeStore.customVaultCategories,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true, categories: financeStore.customVaultCategories });
});

app.delete('/api/data/vault/categories/:name', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const target = decodeURIComponent(req.params.name || '').trim().toLowerCase();
  const next = financeStore.customVaultCategories.filter((c) => c.toLowerCase() !== target);
  if (next.length !== financeStore.customVaultCategories.length) {
    financeStore.customVaultCategories = next;
    saveFinanceStore();
    broadcastLiveEvent('vault_categories:updated', {
      categories: financeStore.customVaultCategories,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true, categories: financeStore.customVaultCategories });
});

app.post('/api/data/vault/entries', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as Record<string, unknown>;
  const bucket = sanitizeVaultBucket(b.bucket);
  if (!bucket) {
    res.status(400).json({ error: 'Kantong brankas tidak valid.' });
    return;
  }
  const direction = b.direction === 'masuk' ? 'masuk' : b.direction === 'keluar' ? 'keluar' : null;
  if (!direction) {
    res.status(400).json({ error: 'Arah mutasi (masuk/keluar) tidak valid.' });
    return;
  }
  const amount = Math.round(Number(b.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    res.status(400).json({ error: 'Nominal harus lebih dari Rp 0.' });
    return;
  }
  const date = typeof b.date === 'string' ? b.date.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Format tanggal tidak valid.' });
    return;
  }
  const description = String(b.description || '').trim().slice(0, 240);
  if (!description) {
    res.status(400).json({ error: 'Uraian / keterangan mutasi wajib diisi.' });
    return;
  }
  const notes = String(b.notes || '').trim().slice(0, 400);
  const category = defaultVaultCategory(bucket, b.category);
  const source =
    b.source === 'pinjaman' || b.source === 'bayar_pinjaman' || b.source === 'setoran_harian'
      ? b.source
      : 'manual';
  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);
  const id = sanitizeSafeId(
    typeof b.customId === 'string' && b.customId.trim()
      ? b.customId.trim()
      : `vault_${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    'vault'
  );
  const [y, m] = date.split('-').map(Number);
  const entry: Record<string, unknown> = {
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
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
  if (typeof b.linkedDebtId === 'string' && b.linkedDebtId.trim()) {
    entry.linkedDebtId = sanitizeSafeId(b.linkedDebtId.trim(), 'debt');
  }
  if (typeof b.linkedPaymentId === 'string' && b.linkedPaymentId.trim()) {
    entry.linkedPaymentId = sanitizeSafeId(b.linkedPaymentId.trim(), 'pay');
  }
  financeStore.vaultEntries[id] = entry;
  saveFinanceStore();
  broadcastLiveEvent('vault:upserted', {
    entry,
    kind: 'created',
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.status(201).json({ ok: true, entry });
});

app.patch('/api/data/vault/entries/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const id = req.params.id;
  const existing = financeStore.vaultEntries[id];
  if (!existing) {
    res.status(404).json({ error: 'Mutasi brankas tidak ditemukan.' });
    return;
  }
  const b = (req.body || {}) as Record<string, unknown>;
  const bucket = sanitizeVaultBucket(b.bucket) || (existing.bucket as 'tunai_penjualan' | 'sedekah' | 'lainnya');
  const direction = b.direction === 'masuk' || b.direction === 'keluar' ? b.direction : existing.direction;
  const amount = b.amount !== undefined ? Math.round(Number(b.amount)) : Number(existing.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    res.status(400).json({ error: 'Nominal harus lebih dari Rp 0.' });
    return;
  }
  const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date.trim()) ? b.date.trim() : String(existing.date);
  const [y, m] = date.split('-').map(Number);
  const description = b.description !== undefined ? String(b.description).trim().slice(0, 240) : String(existing.description);
  if (!description) {
    res.status(400).json({ error: 'Uraian mutasi wajib diisi.' });
    return;
  }
  const notes = b.notes !== undefined ? String(b.notes).trim().slice(0, 400) : String(existing.notes || '');
  const category = defaultVaultCategory(bucket, b.category !== undefined ? b.category : existing.category);
  const tzMeta = getRequestTzMeta(req);
  const updated: Record<string, unknown> = {
    ...existing,
    bucket,
    category,
    direction,
    amount,
    date,
    year: y,
    month: m,
    description,
    notes,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    updatedAtMs: Date.now(),
  };
  financeStore.vaultEntries[id] = updated;
  saveFinanceStore();
  broadcastLiveEvent('vault:upserted', {
    entry: updated,
    kind: 'updated',
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.json({ ok: true, entry: updated });
});

app.delete('/api/data/vault/entries/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const id = req.params.id;
  if (!financeStore.vaultEntries[id]) {
    res.json({ ok: true });
    return;
  }
  delete financeStore.vaultEntries[id];
  saveFinanceStore();
  broadcastLiveEvent('vault:deleted', {
    id,
    actorId: user.id,
    actorName: user.displayName,
    updatedAt: financeStore.updatedAt,
  });
  res.json({ ok: true });
});

// Unified Debt / Pinjam Uang tracking (daily + khusus)
app.post('/api/data/debts', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const b = (req.body || {}) as Record<string, unknown>;
  const scope = b.scope === 'khusus' ? 'khusus' : b.scope === 'daily' ? 'daily' : null;
  if (!scope) {
    res.status(400).json({ error: 'Scope utang tidak valid.' });
    return;
  }
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Utang Keuangan Khusus.' });
    return;
  }
  const lenderName = String(b.lenderName || '').trim().slice(0, 120);
  if (lenderName.length < 2) {
    res.status(400).json({ error: 'Nama pemberi pinjaman wajib diisi.' });
    return;
  }
  const amount = Math.round(Number(b.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    res.status(400).json({ error: 'Nominal pinjaman harus lebih dari 0.' });
    return;
  }
  const borrowDate = typeof b.borrowDate === 'string' ? b.borrowDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(borrowDate)) {
    res.status(400).json({ error: 'Format tanggal pinjam tidak valid.' });
    return;
  }
  if (isFutureDateBeyondTolerance(borrowDate)) {
    res.status(400).json({ error: 'Tanggal pinjam tidak boleh melebihi hari ini.' });
    return;
  }
  const paymentMethod = String(b.paymentMethod || 'Tunai / Kas').trim().slice(0, 40) || 'Tunai / Kas';
  const notes = String(b.notes || '').trim().slice(0, 300);
  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);
  const suffix = `${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const debtId = sanitizeSafeId(`debt_${scope}_${suffix}`, 'debt');
  const borrowTxId =
    scope === 'khusus' ? `monthly_dir_debt_${suffix}` : `daily_debt_${suffix}`;
  const [y, m] = borrowDate.split('-').map(Number);

  const borrowTx: Record<string, unknown> = {
    id: borrowTxId,
    menuId: scope === 'khusus' ? 'keuangan-khusus' : 'laporan-harian',
    type: 'pemasukan',
    date: borrowDate,
    year: y,
    month: m,
    referenceNo: debtId,
    category: 'Pinjaman / Utang',
    description: `Pinjaman dari ${lenderName}`,
    amount,
    branch: 'Agen Utama Kota Palu',
    paymentMethod,
    status: user.role === 'direktur' || user.role === 'admin' ? 'terverifikasi' : 'tercatat',
    notes,
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  const debt: Record<string, unknown> = {
    id: debtId,
    scope,
    lenderName,
    amount,
    borrowDate,
    paymentMethod,
    notes,
    status: 'belum_terbayar',
    borrowTxId,
    payments: [],
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  const vaultSourceBucket = sanitizeVaultBucket(b.vaultSourceBucket);
  const vaultSourceCategory = vaultSourceBucket
    ? defaultVaultCategory(vaultSourceBucket, b.vaultSourceCategory)
    : undefined;
  let createdVaultEntry: Record<string, unknown> | undefined;
  if (vaultSourceBucket) {
    const vaultEntryId = sanitizeSafeId(`vault_loan_${suffix}`, 'vault');
    createdVaultEntry = {
      id: vaultEntryId,
      bucket: vaultSourceBucket,
      category: vaultSourceCategory || 'Uang Lainnya',
      direction: 'keluar',
      amount,
      date: borrowDate,
      year: y,
      month: m,
      description: `Pinjaman ke ${scope === 'khusus' ? 'Keuangan Khusus' : 'Laporan Harian'}`,
      notes: notes || `Dipinjam dari brankas (${vaultSourceCategory})`,
      source: 'pinjaman',
      linkedDebtId: debtId,
      createdBy: user.googleUid || user.id,
      createdByName: user.displayName,
      updatedBy: user.googleUid || user.id,
      updatedByName: user.displayName,
      updatedTz: tzMeta.updatedTz,
      updatedTzId: tzMeta.updatedTzId,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    debt.vaultSourceBucket = vaultSourceBucket;
    debt.vaultSourceCategory = vaultSourceCategory;
    debt.vaultEntryId = vaultEntryId;
    financeStore.vaultEntries[vaultEntryId] = createdVaultEntry;
  }

  financeStore.transactions[borrowTxId] = borrowTx;
  financeStore.debts[debtId] = debt;
  saveFinanceStore();

  if (createdVaultEntry) {
    broadcastLiveEvent('vault:upserted', {
      entry: createdVaultEntry,
      kind: 'created',
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }

  const requireKhusus = scope === 'khusus';
  broadcastLiveEvent(
    'tx:created',
    {
      transaction: borrowTx,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  broadcastLiveEvent(
    'debt:created',
    {
      debt,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  res.status(201).json({ ok: true, debt, transaction: borrowTx });
});

function getServerDebtPayments(debt: Record<string, unknown>): Array<Record<string, unknown>> {
  if (Array.isArray(debt.payments) && debt.payments.length > 0) {
    return debt.payments.filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'));
  }
  if (debt.status === 'sudah_terbayar' && typeof debt.repayTxId === 'string' && debt.repayTxId) {
    return [
      {
        id: 'legacy_full',
        amount: Math.max(0, Math.round(Number(debt.amount || 0))),
        paidDate: typeof debt.paidDate === 'string' && debt.paidDate ? debt.paidDate : String(debt.borrowDate || ''),
        paymentMethod: String(debt.paymentMethod || 'Tunai / Kas'),
        txId: debt.repayTxId,
        notes: String(debt.notes || ''),
        createdBy: String(debt.updatedBy || debt.createdBy || ''),
        createdByName: String(debt.updatedByName || debt.createdByName || ''),
        createdAtMs: Number(debt.updatedAtMs || debt.createdAtMs || Date.now()),
        updatedTz: typeof debt.updatedTz === 'string' ? debt.updatedTz : undefined,
        updatedTzId: typeof debt.updatedTzId === 'string' ? debt.updatedTzId : undefined,
      },
    ];
  }
  return [];
}

function getServerDebtPaidAmount(debt: Record<string, unknown>): number {
  const total = Math.max(0, Math.round(Number(debt.amount || 0)));
  const payments = getServerDebtPayments(debt);
  if (payments.length > 0) {
    const sum = payments.reduce((s, p) => s + Math.max(0, Math.round(Number(p.amount || 0))), 0);
    return Math.min(total, sum);
  }
  return debt.status === 'sudah_terbayar' ? total : 0;
}

function computeServerDebtStatus(amount: number, paidAmount: number): 'belum_terbayar' | 'sebagian' | 'sudah_terbayar' {
  const total = Math.max(0, Math.round(Number(amount || 0)));
  const paid = Math.max(0, Math.round(Number(paidAmount || 0)));
  if (paid <= 0) return 'belum_terbayar';
  if (paid >= total) return 'sudah_terbayar';
  return 'sebagian';
}

const VALID_DEBT_METHODS = new Set([
  'Tunai / Kas',
  'Transfer Bank',
  'QRIS',
  'Giro / Cek',
  'Tempo Korporat',
]);

function formatRpPlain(val: number): string {
  return `Rp ${Math.max(0, Math.round(val)).toLocaleString('id-ID')}`;
}

app.post('/api/data/debts/:id/payments', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const debtId = req.params.id;
  const existing = financeStore.debts[debtId];
  if (!existing) {
    res.status(404).json({ error: 'Data utang tidak ditemukan.' });
    return;
  }
  const scope = existing.scope === 'khusus' ? 'khusus' : 'daily';
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Utang Keuangan Khusus.' });
    return;
  }

  const totalAmount = Math.max(0, Math.round(Number(existing.amount || 0)));
  const currentPayments = getServerDebtPayments(existing);
  const alreadyPaid = getServerDebtPaidAmount(existing);
  const remaining = Math.max(0, totalAmount - alreadyPaid);
  if (remaining <= 0) {
    res.status(400).json({ error: 'Utang ini sudah lunas.' });
    return;
  }

  const b = (req.body || {}) as {
    amount?: unknown;
    paidDate?: unknown;
    paymentMethod?: unknown;
    notes?: unknown;
  };
  const payAmount = Math.round(Number(b.amount || 0));
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    res.status(400).json({ error: 'Nominal pembayaran harus lebih dari Rp 0.' });
    return;
  }
  if (payAmount > remaining) {
    res.status(400).json({
      error: `Nominal cicilan melebihi sisa utang (${formatRpPlain(remaining)}).`,
    });
    return;
  }

  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);
  const rawPaid = typeof b.paidDate === 'string' ? b.paidDate.trim() : '';
  const todayFallback = new Date(nowMs).toISOString().slice(0, 10);
  const paidDate =
    /^\d{4}-\d{2}-\d{2}$/.test(rawPaid) && !isFutureDateBeyondTolerance(rawPaid)
      ? rawPaid
      : todayFallback;

  const rawMethod = typeof b.paymentMethod === 'string' ? b.paymentMethod.trim() : '';
  const paymentMethod = VALID_DEBT_METHODS.has(rawMethod)
    ? rawMethod
    : String(existing.paymentMethod || 'Tunai / Kas');
  const payNotes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 300) : '';

  const [y, m] = paidDate.split('-').map(Number);
  const suffix = `${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const paymentId = `pay_${suffix}`;
  const repayTxId =
    scope === 'khusus' ? `monthly_dir_debt_pay_${suffix}` : `daily_debt_pay_${suffix}`;

  const newPaidTotal = alreadyPaid + payAmount;
  const newRemaining = Math.max(0, totalAmount - newPaidTotal);
  const lender = String(existing.lenderName || '');
  const description =
    newRemaining <= 0
      ? `Pelunasan utang ke ${lender}`
      : `Cicilan utang ke ${lender} (sisa ${formatRpPlain(newRemaining)})`;

  const repayTx: Record<string, unknown> = {
    id: repayTxId,
    menuId: scope === 'khusus' ? 'keuangan-khusus' : 'laporan-harian',
    type: 'pengeluaran',
    date: paidDate,
    year: y,
    month: m,
    referenceNo: debtId,
    category: 'Pembayaran Utang',
    description,
    amount: payAmount,
    branch: 'Agen Utama Kota Palu',
    paymentMethod,
    status: user.role === 'direktur' || user.role === 'admin' ? 'terverifikasi' : 'tercatat',
    notes: payNotes || String(existing.notes || ''),
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    updatedBy: user.googleUid || user.id,
    updatedByName: user.displayName,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  const paymentRecord: Record<string, unknown> = {
    id: paymentId,
    amount: payAmount,
    paidDate,
    paymentMethod,
    txId: repayTxId,
    notes: payNotes,
    createdBy: user.googleUid || user.id,
    createdByName: user.displayName,
    createdAtMs: nowMs,
    updatedTz: tzMeta.updatedTz,
    updatedTzId: tzMeta.updatedTzId,
  };

  const nextPayments = [...currentPayments, paymentRecord];
  const nextStatus = computeServerDebtStatus(totalAmount, newPaidTotal);

  let createdVaultEntry: Record<string, unknown> | undefined;
  const debtVaultBucket = sanitizeVaultBucket(existing.vaultSourceBucket);
  if (debtVaultBucket) {
    const vaultEntryId = sanitizeSafeId(`vault_pay_${paymentId}`, 'vault');
    const vaultCat = defaultVaultCategory(debtVaultBucket, existing.vaultSourceCategory);
    createdVaultEntry = {
      id: vaultEntryId,
      bucket: debtVaultBucket,
      category: vaultCat,
      direction: 'masuk',
      amount: payAmount,
      date: paidDate,
      year: y,
      month: m,
      description: `Pengembalian pinjaman dari ${scope === 'khusus' ? 'Keuangan Khusus' : 'Laporan Harian'}`,
      notes: payNotes || `Cicilan utang brankas (${vaultCat})`,
      source: 'bayar_pinjaman',
      linkedDebtId: debtId,
      linkedPaymentId: paymentId,
      createdBy: user.googleUid || user.id,
      createdByName: user.displayName,
      updatedBy: user.googleUid || user.id,
      updatedByName: user.displayName,
      updatedTz: tzMeta.updatedTz,
      updatedTzId: tzMeta.updatedTzId,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    financeStore.vaultEntries[vaultEntryId] = createdVaultEntry;
  }

  financeStore.transactions[repayTxId] = repayTx;
  existing.payments = nextPayments;
  existing.status = nextStatus;
  if (nextStatus === 'sudah_terbayar') {
    existing.paidDate = paidDate;
    existing.repayTxId = repayTxId;
  } else {
    delete existing.paidDate;
  }
  existing.updatedBy = user.googleUid || user.id;
  existing.updatedByName = user.displayName;
  existing.updatedTz = tzMeta.updatedTz;
  existing.updatedTzId = tzMeta.updatedTzId;
  existing.updatedAtMs = nowMs;
  financeStore.debts[debtId] = existing;
  saveFinanceStore();

  const requireKhusus = scope === 'khusus';
  broadcastLiveEvent(
    'tx:created',
    {
      transaction: repayTx,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  broadcastLiveEvent(
    'debt:updated',
    {
      debt: existing,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  if (createdVaultEntry) {
    broadcastLiveEvent('vault:upserted', {
      entry: createdVaultEntry,
      kind: 'created',
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.status(201).json({ ok: true, debt: existing, payment: paymentRecord, createdTx: repayTx, vaultEntry: createdVaultEntry });
});

app.delete('/api/data/debts/:id/payments/:paymentId', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const debtId = req.params.id;
  const paymentId = req.params.paymentId;
  const existing = financeStore.debts[debtId];
  if (!existing) {
    res.status(404).json({ error: 'Data utang tidak ditemukan.' });
    return;
  }
  const scope = existing.scope === 'khusus' ? 'khusus' : 'daily';
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Utang Keuangan Khusus.' });
    return;
  }

  const currentPayments = getServerDebtPayments(existing);
  const target = currentPayments.find((p) => String(p.id || '') === paymentId);
  if (!target) {
    res.status(404).json({ error: 'Riwayat pembayaran tidak ditemukan.' });
    return;
  }

  const nextPayments = currentPayments.filter((p) => String(p.id || '') !== paymentId);
  const txId = typeof target.txId === 'string' ? target.txId : '';
  let deletedTxId: string | undefined;
  if (txId && financeStore.transactions[txId]) {
    deletedTxId = txId;
    delete financeStore.transactions[txId];
  }
  if (existing.repayTxId === txId) {
    delete existing.repayTxId;
  }

  const totalAmount = Math.max(0, Math.round(Number(existing.amount || 0)));
  const newPaid = nextPayments.reduce((s, p) => s + Math.max(0, Math.round(Number(p.amount || 0))), 0);
  const nextStatus = computeServerDebtStatus(totalAmount, newPaid);
  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);

  existing.payments = nextPayments;
  existing.status = nextStatus;
  if (nextStatus === 'sudah_terbayar' && nextPayments.length > 0) {
    existing.paidDate = String(nextPayments[nextPayments.length - 1].paidDate || '');
  } else {
    delete existing.paidDate;
  }
  existing.updatedBy = user.googleUid || user.id;
  existing.updatedByName = user.displayName;
  existing.updatedTz = tzMeta.updatedTz;
  existing.updatedTzId = tzMeta.updatedTzId;
  const deletedVaultIds: string[] = [];
  for (const [vId, ve] of Object.entries(financeStore.vaultEntries)) {
    if (ve.linkedDebtId === debtId && ve.linkedPaymentId === paymentId) {
      delete financeStore.vaultEntries[vId];
      deletedVaultIds.push(vId);
    }
  }
  existing.updatedAtMs = nowMs;
  financeStore.debts[debtId] = existing;
  saveFinanceStore();

  const requireKhusus = scope === 'khusus';
  if (deletedTxId) {
    broadcastLiveEvent(
      'tx:deleted',
      {
        id: deletedTxId,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus }
    );
  }
  for (const vId of deletedVaultIds) {
    broadcastLiveEvent('vault:deleted', {
      id: vId,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  broadcastLiveEvent(
    'debt:updated',
    {
      debt: existing,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  res.json({ ok: true, debt: existing, deletedTxId, deletedVaultIds });
});

app.post('/api/data/debts/:id/status', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const debtId = req.params.id;
  const existing = financeStore.debts[debtId];
  if (!existing) {
    res.status(404).json({ error: 'Data utang tidak ditemukan.' });
    return;
  }
  const scope = existing.scope === 'khusus' ? 'khusus' : 'daily';
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Utang Keuangan Khusus.' });
    return;
  }
  const b = (req.body || {}) as { status?: unknown; paidDate?: unknown };
  const nextStatus =
    b.status === 'sudah_terbayar' || b.status === 'belum_terbayar' ? b.status : null;
  if (!nextStatus) {
    res.status(400).json({ error: 'Status utang tidak valid.' });
    return;
  }
  const nowMs = Date.now();
  const tzMeta = getRequestTzMeta(req);
  const requireKhusus = scope === 'khusus';
  let createdTx: Record<string, unknown> | undefined;
  const deletedTxIds: string[] = [];
  const totalAmount = Math.max(0, Math.round(Number(existing.amount || 0)));
  const currentPayments = getServerDebtPayments(existing);
  const alreadyPaid = getServerDebtPaidAmount(existing);
  const remaining = Math.max(0, totalAmount - alreadyPaid);

  if (nextStatus === 'sudah_terbayar' && remaining > 0) {
    const rawPaid = typeof b.paidDate === 'string' ? b.paidDate.trim() : '';
    const todayFallback = new Date(nowMs).toISOString().slice(0, 10);
    const paidDate =
      /^\d{4}-\d{2}-\d{2}$/.test(rawPaid) && !isFutureDateBeyondTolerance(rawPaid)
        ? rawPaid
        : todayFallback;
    const [y, m] = paidDate.split('-').map(Number);
    const suffix = `${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const repayTxId =
      scope === 'khusus' ? `monthly_dir_debt_pay_${suffix}` : `daily_debt_pay_${suffix}`;
    const paymentMethod = String(existing.paymentMethod || 'Tunai / Kas');
    const repayTx: Record<string, unknown> = {
      id: repayTxId,
      menuId: scope === 'khusus' ? 'keuangan-khusus' : 'laporan-harian',
      type: 'pengeluaran',
      date: paidDate,
      year: y,
      month: m,
      referenceNo: debtId,
      category: 'Pembayaran Utang',
      description: `Pelunasan utang ke ${String(existing.lenderName || '')}`,
      amount: remaining,
      branch: 'Agen Utama Kota Palu',
      paymentMethod,
      status: user.role === 'direktur' || user.role === 'admin' ? 'terverifikasi' : 'tercatat',
      notes: String(existing.notes || ''),
      createdBy: user.googleUid || user.id,
      createdByName: user.displayName,
      updatedBy: user.googleUid || user.id,
      updatedByName: user.displayName,
      updatedTz: tzMeta.updatedTz,
      updatedTzId: tzMeta.updatedTzId,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    const paymentRecord: Record<string, unknown> = {
      id: `pay_${suffix}`,
      amount: remaining,
      paidDate,
      paymentMethod,
      txId: repayTxId,
      notes: alreadyPaid > 0 ? 'Pelunasan sisa cicilan' : String(existing.notes || ''),
      createdBy: user.googleUid || user.id,
      createdByName: user.displayName,
      createdAtMs: nowMs,
      updatedTz: tzMeta.updatedTz,
      updatedTzId: tzMeta.updatedTzId,
    };
    financeStore.transactions[repayTxId] = repayTx;
    existing.payments = [...currentPayments, paymentRecord];
    existing.repayTxId = repayTxId;
    existing.paidDate = paidDate;
    createdTx = repayTx;
    const debtVaultBucket = sanitizeVaultBucket(existing.vaultSourceBucket);
    if (debtVaultBucket) {
      const vaultEntryId = sanitizeSafeId(`vault_pay_${suffix}`, 'vault');
      const vaultCat = defaultVaultCategory(debtVaultBucket, existing.vaultSourceCategory);
      financeStore.vaultEntries[vaultEntryId] = {
        id: vaultEntryId,
        bucket: debtVaultBucket,
        category: vaultCat,
        direction: 'masuk',
        amount: remaining,
        date: paidDate,
        year: y,
        month: m,
        description: `Pelunasan pinjaman dari ${scope === 'khusus' ? 'Keuangan Khusus' : 'Laporan Harian'}`,
        notes: alreadyPaid > 0 ? 'Pelunasan sisa cicilan' : String(existing.notes || ''),
        source: 'bayar_pinjaman',
        linkedDebtId: debtId,
        linkedPaymentId: `pay_${suffix}`,
        createdBy: user.googleUid || user.id,
        createdByName: user.displayName,
        updatedBy: user.googleUid || user.id,
        updatedByName: user.displayName,
        updatedTz: tzMeta.updatedTz,
        updatedTzId: tzMeta.updatedTzId,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      broadcastLiveEvent('vault:upserted', {
        entry: financeStore.vaultEntries[vaultEntryId],
        kind: 'created',
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      });
    }
  } else if (nextStatus === 'belum_terbayar') {
    const toRemove = new Set<string>();
    if (typeof existing.repayTxId === 'string' && existing.repayTxId) {
      toRemove.add(existing.repayTxId);
    }
    for (const p of currentPayments) {
      if (typeof p.txId === 'string' && p.txId) toRemove.add(p.txId);
    }
    for (const oldId of toRemove) {
      if (financeStore.transactions[oldId]) {
        delete financeStore.transactions[oldId];
        deletedTxIds.push(oldId);
      }
    }
    for (const [vId, ve] of Object.entries(financeStore.vaultEntries)) {
      if (ve.linkedDebtId === debtId && ve.source === 'bayar_pinjaman') {
        delete financeStore.vaultEntries[vId];
        broadcastLiveEvent('vault:deleted', {
          id: vId,
          actorId: user.id,
          actorName: user.displayName,
          updatedAt: financeStore.updatedAt,
        });
      }
    }
    existing.payments = [];
    delete existing.repayTxId;
    delete existing.paidDate;
  }

  existing.status = nextStatus;
  existing.updatedBy = user.googleUid || user.id;
  existing.updatedByName = user.displayName;
  existing.updatedTz = tzMeta.updatedTz;
  existing.updatedTzId = tzMeta.updatedTzId;
  existing.updatedAtMs = nowMs;
  financeStore.debts[debtId] = existing;
  saveFinanceStore();

  if (createdTx) {
    broadcastLiveEvent(
      'tx:created',
      {
        transaction: createdTx,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus }
    );
  }
  for (const oldId of deletedTxIds) {
    broadcastLiveEvent(
      'tx:deleted',
      {
        id: oldId,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus }
    );
  }
  broadcastLiveEvent(
    'debt:updated',
    {
      debt: existing,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  res.json({
    ok: true,
    debt: existing,
    createdTx,
    deletedTxId: deletedTxIds[0],
    deletedTxIds,
  });
});

app.delete('/api/data/debts/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const debtId = req.params.id;
  const existing = financeStore.debts[debtId];
  if (!existing) {
    res.json({ ok: true });
    return;
  }
  const scope = existing.scope === 'khusus' ? 'khusus' : 'daily';
  if (scope === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke Utang Keuangan Khusus.' });
    return;
  }
  const requireKhusus = scope === 'khusus';
  const txIdsToDelete = new Set<string>();
  for (const key of ['borrowTxId', 'repayTxId'] as const) {
    const txId = typeof existing[key] === 'string' ? existing[key] : '';
    if (txId) txIdsToDelete.add(txId);
  }
  for (const p of getServerDebtPayments(existing)) {
    const txId = typeof p.txId === 'string' ? p.txId : '';
    if (txId) txIdsToDelete.add(txId);
  }
  const deletedTxIds: string[] = [];
  const relatedSnapshots: Record<string, unknown>[] = [];
  for (const txId of txIdsToDelete) {
    if (financeStore.transactions[txId]) {
      relatedSnapshots.push({ ...financeStore.transactions[txId] });
      delete financeStore.transactions[txId];
      deletedTxIds.push(txId);
    }
  }
  const tzMeta = getRequestTzMeta(req);
  const nowMs = Date.now();
  const trashId = `trash_${nowMs.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  financeStore.trashItems[trashId] = {
    id: trashId,
    entityType: 'debt',
    sourceMenu: 'utang',
    sourceLabel: scope === 'khusus' ? 'Utang Keuangan Khusus' : 'Utang Harian',
    entityId: debtId,
    dateISO: String(existing.borrowDate || ''),
    title: String(existing.lenderName || 'Pinjaman / Utang'),
    category: scope === 'khusus' ? 'Utang Khusus' : 'Utang Harian',
    amount: Math.max(0, Math.round(Number(existing.amount || 0))),
    txType: 'pemasukan',
    paymentMethod: String(existing.paymentMethod || ''),
    notes: String(existing.notes || ''),
    snapshot: { ...existing },
    relatedSnapshots,
    deletedBy: user.id,
    deletedByName: user.displayName,
    deletedAtMs: nowMs,
    deletedTz: tzMeta.updatedTz,
    deletedTzId: tzMeta.updatedTzId,
  };
  for (const [vId, ve] of Object.entries(financeStore.vaultEntries)) {
    if (ve.linkedDebtId === debtId) {
      delete financeStore.vaultEntries[vId];
      broadcastLiveEvent('vault:deleted', {
        id: vId,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      });
    }
  }
  delete financeStore.debts[debtId];
  saveFinanceStore();

  for (const txId of deletedTxIds) {
    broadcastLiveEvent(
      'tx:deleted',
      {
        id: txId,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus }
    );
  }
  broadcastLiveEvent(
    'debt:deleted',
    {
      id: debtId,
      scope,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  broadcastLiveEvent(
    'trash:updated',
    {
      trashId,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus }
  );
  res.json({ ok: true, deletedTxIds, trashId });
});

app.get('/api/data/trash', (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  purgeExpiredTrashItems(false);
  const canSeeKhusus = canUserAccessRoute(user, 'khusus');
  const items = Object.values(financeStore.trashItems)
    .filter((item) => {
      if (!canSeeKhusus) {
        if (item.sourceMenu === 'khusus') return false;
        const snap = item.snapshot as Record<string, unknown> | undefined;
        if (item.entityType === 'debt' && snap?.scope === 'khusus') return false;
        if (String(item.entityId || '').startsWith('monthly_dir_')) return false;
      }
      return true;
    })
    .sort((a, b) => Number(b.deletedAtMs || 0) - Number(a.deletedAtMs || 0));
  res.json({ items, updatedAt: financeStore.updatedAt });
});

app.post('/api/data/trash/:id/restore', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const trashId = req.params.id;
  const item = financeStore.trashItems[trashId];
  if (!item) {
    res.status(404).json({ error: 'Data riwayat hapus tidak ditemukan.' });
    return;
  }
  if (item.restoredAtMs) {
    res.status(409).json({ error: 'Data ini sudah pernah dipulihkan sebelumnya.' });
    return;
  }
  const snap = (item.snapshot || {}) as Record<string, unknown>;
  const isKhusus =
    item.sourceMenu === 'khusus' ||
    (item.entityType === 'debt' && snap.scope === 'khusus') ||
    String(item.entityId || '').startsWith('monthly_dir_');
  if (isKhusus && !canUserAccessRoute(user, 'khusus')) {
    res.status(403).json({ error: 'Anda tidak memiliki akses untuk memulihkan data Keuangan Khusus.' });
    return;
  }

  const tzMeta = getRequestTzMeta(req);
  const nowMs = Date.now();
  const restoreAudit = {
    restoredBy: user.id,
    restoredByName: user.displayName,
    restoredAtMs: nowMs,
    restoredTz: tzMeta.updatedTz,
    restoredTzId: tzMeta.updatedTzId,
  };

  if (item.entityType === 'debt') {
    const debtId = String(item.entityId || snap.id || '');
    if (!debtId) {
      res.status(400).json({ error: 'ID data utang tidak valid.' });
      return;
    }
    const restoredDebt: Record<string, unknown> = {
      ...snap,
      ...restoreAudit,
    };
    financeStore.debts[debtId] = restoredDebt;
    const related = Array.isArray(item.relatedSnapshots)
      ? (item.relatedSnapshots as Record<string, unknown>[])
      : [];
    const restoredTxs: Record<string, unknown>[] = [];
    for (const rSnap of related) {
      const rId = String(rSnap.id || '');
      if (!rId) continue;
      const restoredTx: Record<string, unknown> = {
        ...rSnap,
        ...restoreAudit,
      };
      financeStore.transactions[rId] = restoredTx;
      restoredTxs.push(restoredTx);
    }
    Object.assign(item, restoreAudit);
    saveFinanceStore();

    for (const rTx of restoredTxs) {
      broadcastLiveEvent(
        'tx:created',
        {
          transaction: rTx,
          actorId: user.id,
          actorName: user.displayName,
          updatedAt: financeStore.updatedAt,
        },
        { requireKhusus: isKhusus }
      );
    }
    broadcastLiveEvent(
      'debt:created',
      {
        debt: restoredDebt,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus: isKhusus }
    );
    broadcastLiveEvent(
      'trash:updated',
      {
        trashId,
        actorId: user.id,
        actorName: user.displayName,
        updatedAt: financeStore.updatedAt,
      },
      { requireKhusus: isKhusus }
    );
    res.json({ ok: true, item, restoredDebt, restoredTxs });
    return;
  }

  const txId = String(item.entityId || snap.id || '');
  if (!txId) {
    res.status(400).json({ error: 'ID transaksi tidak valid.' });
    return;
  }
  const restoredTx: Record<string, unknown> = {
    ...snap,
    ...restoreAudit,
  };
  financeStore.transactions[txId] = restoredTx;
  Object.assign(item, restoreAudit);
  saveFinanceStore();

  broadcastLiveEvent(
    'tx:created',
    {
      transaction: restoredTx,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: isKhusus }
  );
  broadcastLiveEvent(
    'trash:updated',
    {
      trashId,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    },
    { requireKhusus: isKhusus }
  );
  if (
    (isServerCorporateShipmentTx(restoredTx) || isServerCodShipmentTx(restoredTx)) &&
    typeof restoredTx.date === 'string'
  ) {
    syncCorporateToDailyNote(restoredTx.date, user, tzMeta, true);
  }
  res.json({ ok: true, item, restoredTx });
});

app.delete('/api/data/trash/:id', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const trashId = req.params.id;
  const item = financeStore.trashItems[trashId];
  if (item) {
    if (item.sourceMenu === 'khusus' && !canUserAccessRoute(user, 'khusus')) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke Riwayat Hapus Keuangan Khusus.' });
      return;
    }
    delete financeStore.trashItems[trashId];
    saveFinanceStore();
    broadcastLiveEvent('trash:updated', {
      trashId,
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true });
});

app.post('/api/data/trash/empty', checkCsrf, (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  const canKhusus = canUserAccessRoute(user, 'khusus');
  let removed = 0;
  for (const [id, item] of Object.entries(financeStore.trashItems)) {
    if (!item.restoredAtMs && (canKhusus || item.sourceMenu !== 'khusus')) {
      delete financeStore.trashItems[id];
      removed += 1;
    }
  }
  if (removed > 0) {
    saveFinanceStore();
    broadcastLiveEvent('trash:updated', {
      actorId: user.id,
      actorName: user.displayName,
      updatedAt: financeStore.updatedAt,
    });
  }
  res.json({ ok: true, removed });
});

// Export full backup (Direktur / Admin only)
app.get('/api/data/backup/export', (req, res) => {
  const user = requireApprovedSession(req, res);
  if (!user) return;
  if (user.role !== 'direktur' && user.role !== 'admin') {
    res.status(403).json({ error: 'Hanya Direktur atau Admin yang dapat mengunduh cadangan data.' });
    return;
  }
  purgeExpiredTrashItems(false);
  res.json({
    version: 1,
    exportedAt: new Date().toISOString(),
    exportedBy: user.displayName,
    accounts,
    financeStore,
  });
});

// Periodically auto-purge expired trash entries (> 5 days)
setInterval(() => {
  purgeExpiredTrashItems(true);
}, 30 * 60 * 1000).unref();

// Mount Vite in dev, serve dist in prod
async function start() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`TIKI FinanceHub server running at http://${HOST}:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
