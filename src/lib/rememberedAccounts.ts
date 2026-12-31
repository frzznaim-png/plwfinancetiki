import type { UserRole } from '../types/finance';

export interface SwitchAccountEntry {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  branch?: string;
  avatarUrl?: string;
  googleAvatarUrl?: string;
  hasGoogleLinked?: boolean;
  googleEmailHint?: string;
  isCurrent?: boolean;
  fromServer?: boolean;
  fromLocal?: boolean;
  lastUsedAt?: number;
}

const STORAGE_KEY = 'tiki_remembered_accounts_v1';
const MAX_REMEMBERED = 20;

export function maskEmailForLocalCache(email?: string): string | undefined {
  if (!email || !email.includes('@')) return undefined;
  const [local, domain] = email.split('@');
  if (!local || !domain) return undefined;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

export function loadRememberedAccounts(): SwitchAccountEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SwitchAccountEntry =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as SwitchAccountEntry).username === 'string' &&
          typeof (item as SwitchAccountEntry).displayName === 'string'
      )
      .slice(0, MAX_REMEMBERED)
      .map((item) => ({
        ...item,
        fromLocal: true,
      }));
  } catch {
    return [];
  }
}

export function rememberAccountOnDevice(
  entry: Omit<SwitchAccountEntry, 'lastUsedAt' | 'fromLocal' | 'fromServer'>
): void {
  if (typeof window === 'undefined' || !entry.username) return;
  try {
    const existing = loadRememberedAccounts().filter(
      (a) => a.username.toLowerCase() !== entry.username.toLowerCase()
    );
    const next: SwitchAccountEntry[] = [
      {
        id: entry.id,
        username: entry.username.toLowerCase(),
        displayName: entry.displayName,
        role: entry.role,
        branch: entry.branch,
        avatarUrl: entry.avatarUrl,
        googleAvatarUrl: entry.googleAvatarUrl,
        hasGoogleLinked: Boolean(entry.hasGoogleLinked),
        googleEmailHint: entry.googleEmailHint,
        lastUsedAt: Date.now(),
      },
      ...existing,
    ].slice(0, MAX_REMEMBERED);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function forgetRememberedAccount(username: string): void {
  if (typeof window === 'undefined' || !username) return;
  try {
    const target = username.trim().toLowerCase();
    const filtered = loadRememberedAccounts().filter(
      (a) => a.username.toLowerCase() !== target
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function mergeSwitchAccounts(
  serverAccounts: SwitchAccountEntry[],
  localAccounts: SwitchAccountEntry[],
  currentUserId?: string | null
): SwitchAccountEntry[] {
  const byUsername = new Map<string, SwitchAccountEntry>();

  for (const local of localAccounts) {
    const key = local.username.toLowerCase();
    byUsername.set(key, {
      ...local,
      fromLocal: true,
      isCurrent: Boolean(currentUserId && local.id === currentUserId),
    });
  }

  for (const srv of serverAccounts) {
    const key = srv.username.toLowerCase();
    const prev = byUsername.get(key);
    byUsername.set(key, {
      ...prev,
      ...srv,
      fromServer: true,
      fromLocal: Boolean(prev?.fromLocal),
      lastUsedAt: prev?.lastUsedAt,
      isCurrent: Boolean(currentUserId && srv.id === currentUserId) || Boolean(srv.isCurrent),
    });
  }

  const roleRank: Record<UserRole, number> = { direktur: 1, admin: 2, karyawan: 3 };
  return Array.from(byUsername.values()).sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (b.isCurrent && !a.isCurrent) return 1;
    if ((b.lastUsedAt || 0) !== (a.lastUsedAt || 0)) {
      return (b.lastUsedAt || 0) - (a.lastUsedAt || 0);
    }
    const rDiff = (roleRank[a.role] || 9) - (roleRank[b.role] || 9);
    if (rDiff !== 0) return rDiff;
    return a.displayName.localeCompare(b.displayName, 'id');
  });
}
