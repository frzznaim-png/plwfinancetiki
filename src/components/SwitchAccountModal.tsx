import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  forgetRememberedAccount,
  loadRememberedAccounts,
  mergeSwitchAccounts,
  type SwitchAccountEntry,
} from '../lib/rememberedAccounts';
import { InitialsAvatar } from './UserAvatarChip';
import { MarqueeText } from './MarqueeText';

interface SwitchAccountModalProps {
  open: boolean;
  initialTarget?: SwitchAccountEntry | null;
  initialMode?: 'list' | 'add';
  onClose: () => void;
  onSwitched: (username: string) => void;
  onGoToRegister: () => void;
}

function getRoleBadge(role: SwitchAccountEntry['role']) {
  if (role === 'direktur') {
    return {
      label: 'Direktur',
      className: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  if (role === 'admin') {
    return {
      label: 'Admin Penuh',
      className: 'bg-blue-100 text-[#0040C0] border-blue-200',
    };
  }
  return {
    label: 'Karyawan',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

function AccountRowAvatar({ account }: { account: SwitchAccountEntry }) {
  const [failed, setFailed] = useState(false);
  const src = !failed ? account.avatarUrl || account.googleAvatarUrl : undefined;
  if (src) {
    return (
      <img
        src={src}
        alt={account.displayName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
      />
    );
  }
  return (
    <InitialsAvatar
      name={account.displayName}
      seed={account.username}
      className="w-10 h-10 text-xs border border-slate-200 shrink-0"
    />
  );
}

export function SwitchAccountModal({
  open,
  initialTarget,
  initialMode = 'list',
  onClose,
  onSwitched,
  onGoToRegister,
}: SwitchAccountModalProps) {
  const {
    sessionUser,
    loginWithCredentials,
    loginWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<'list' | 'verify' | 'add'>(initialMode);
  const [localAccounts, setLocalAccounts] = useState<SwitchAccountEntry[]>([]);
  const [query, setQuery] = useState('');

  const [selected, setSelected] = useState<SwitchAccountEntry | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [addUsername, setAddUsername] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [showAddPassword, setShowAddPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPassword('');
    setShowPassword(false);
    setAddUsername('');
    setAddPassword('');
    setShowAddPassword(false);
    setQuery('');
    setLocalAccounts(loadRememberedAccounts());

    if (initialTarget) {
      setSelected(initialTarget);
      setMode('verify');
    } else {
      setSelected(null);
      setMode(initialMode);
    }
  }, [open, initialTarget, initialMode]);

  // Privacy-first: ONLY show accounts that have actually logged in on THIS browser/device
  const deviceAccounts = useMemo(
    () => mergeSwitchAccounts([], localAccounts, sessionUser?.id),
    [localAccounts, sessionUser?.id]
  );

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return deviceAccounts;
    return deviceAccounts.filter(
      (a) =>
        a.displayName.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        (a.googleEmailHint && a.googleEmailHint.toLowerCase().includes(q))
    );
  }, [deviceAccounts, query]);

  if (!open) return null;

  const handleSelectAccount = (acc: SwitchAccountEntry) => {
    if (acc.isCurrent) {
      onClose();
      return;
    }
    setError(null);
    setPassword('');
    setShowPassword(false);
    setSelected(acc);
    setMode('verify');
  };

  const handleForgetLocal = (username: string) => {
    forgetRememberedAccount(username);
    setLocalAccounts(loadRememberedAccounts());
  };

  const handleVerifyPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !password) return;
    setError(null);
    setSubmitting(true);
    const res = await loginWithCredentials(selected.username, password, {
      skipGlobalError: true,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Password salah. Silakan coba lagi.');
      return;
    }
    onSwitched(res.user?.username || selected.username);
    onClose();
  };

  const handleVerifyWithGoogle = async (expectedUsername?: string, hint?: string) => {
    setError(null);
    setSubmitting(true);
    const safeHint = hint && !hint.includes('***') ? hint : undefined;
    const res = await loginWithGoogle({
      expectedUsername,
      loginHint: safeHint,
      keepCurrentSessionOnFail: true,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Gagal berpindah akun dengan Google.');
      return;
    }
    onSwitched(res.user?.username || expectedUsername || 'baru');
    onClose();
  };

  const handleAddAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = addUsername.trim();
    if (!u || !addPassword) return;
    setError(null);
    setSubmitting(true);
    const res = await loginWithCredentials(u, addPassword, {
      skipGlobalError: true,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Username atau password salah.');
      return;
    }
    onSwitched(res.user?.username || u);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ganti Akun"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#002B7F] to-[#0040C0] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold leading-tight">
                {mode === 'list'
                  ? 'Ganti Akun'
                  : mode === 'verify'
                    ? 'Verifikasi Akun'
                    : 'Tambah Akun'}
              </h2>
              <p className="text-[11px] text-blue-100/90 mt-0.5 leading-snug">
                {mode === 'list'
                  ? 'Pilih akun yang pernah login di perangkat ini atau tambah akun lain.'
                  : mode === 'verify'
                    ? 'Masukkan password atau verifikasi Google untuk berpindah.'
                    : 'Masuk terlebih dahulu untuk menambahkan akun ke perangkat ini.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          {mode === 'list' && (
            <>
              {deviceAccounts.length > 4 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama atau username..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-0.5">
                  <span>Akun di Perangkat Ini</span>
                  <span className="text-[10px] font-medium normal-case text-slate-400">
                    Riwayat browser ini saja
                  </span>
                </div>

                {filteredAccounts.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Tidak ada akun yang cocok dengan pencarian Anda.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredAccounts.map((acc) => {
                      const badge = getRoleBadge(acc.role);
                      return (
                        <div
                          key={acc.username}
                          className={`group flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                            acc.isCurrent
                              ? 'bg-blue-50/70 border-[#0040C0]/30'
                              : 'bg-white border-slate-200 hover:border-[#0040C0]/50 hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectAccount(acc)}
                            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                          >
                            <AccountRowAvatar account={acc} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-900 min-w-0 leading-snug break-words">
                                  {acc.displayName}
                                </p>
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug break-all mt-0.5">
                                @{acc.username}
                                {acc.googleEmailHint ? ` · ${acc.googleEmailHint}` : ''}
                              </p>
                            </div>
                          </button>

                          {acc.isCurrent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">
                              <Check className="w-3 h-3" />
                              Aktif
                            </span>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleSelectAccount(acc)}
                                className="px-2.5 py-1 rounded-lg bg-[#0040C0]/10 hover:bg-[#0040C0] text-[#0040C0] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Pilih
                              </button>
                              <button
                                type="button"
                                onClick={() => handleForgetLocal(acc.username)}
                                title="Hapus dari daftar perangkat ini"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {deviceAccounts.length === 1 && (
                  <p className="text-[11px] text-slate-500 text-center pt-1">
                    Demi keamanan, hanya akun yang pernah login di perangkat ini yang tampil. Klik{' '}
                    <strong>Tambah Akun (Login)</strong> untuk menambahkan akun lain.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('add');
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Akun (Login)</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToRegister}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Buka Halaman Login / Daftar Akun Baru
                </button>
              </div>
            </>
          )}

          {mode === 'verify' && selected && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setMode('list');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Pilih akun lain
              </button>

              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <AccountRowAvatar account={selected} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">
                    <MarqueeText>{selected.displayName}</MarqueeText>
                  </p>
                  <p className="text-xs text-slate-500">
                    @{selected.username}
                    {selected.googleEmailHint ? ` · ${selected.googleEmailHint}` : ''}
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifyPasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password untuk @{selected.username}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password akun"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !password}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>Masuk sebagai @{selected.username}</span>
                </button>
              </form>

              {selected.hasGoogleLinked && (
                <>
                  <div className="flex items-center gap-2.5">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                      atau
                    </span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void handleVerifyWithGoogle(selected.username, selected.googleEmailHint)
                    }
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    <span>Lanjutkan dengan Akun Google</span>
                  </button>
                </>
              )}
            </div>
          )}

          {mode === 'add' && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setMode('list');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke daftar akun
              </button>

              <form onSubmit={handleAddAccountSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={addUsername}
                    onChange={(e) => setAddUsername(e.target.value)}
                    placeholder="Contoh: plw.nama"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showAddPassword ? 'text' : 'password'}
                      required
                      value={addPassword}
                      onChange={(e) => setAddPassword(e.target.value)}
                      placeholder="Masukkan password akun"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showAddPassword ? 'Sembunyikan password' : 'Lihat password'}
                    >
                      {showAddPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !addUsername.trim() || !addPassword}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>Masuk &amp; Tambahkan Akun</span>
                </button>
              </form>

              <div className="flex items-center gap-2.5">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  atau
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleVerifyWithGoogle()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span>Masuk dengan Akun Google</span>
              </button>

              <p className="text-[11px] text-slate-500 text-center">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={onGoToRegister}
                  className="font-semibold text-[#0040C0] hover:underline cursor-pointer"
                >
                  Daftar akun baru di halaman login
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
