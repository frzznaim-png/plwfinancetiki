import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  UserCog,
  UserPlus,
  Users,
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

interface ManageAccountModalProps {
  open: boolean;
  onClose: () => void;
  onEditAvatar: () => void;
  onOpenSwitchAccount: (options?: {
    target?: SwitchAccountEntry | null;
    mode?: 'list' | 'add';
  }) => void;
  onOpenApprovals?: () => void;
  onOpenSettingsAccess: () => void;
  onSignOut: () => void;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

type ManageTab = 'profil' | 'keamanan' | 'akses' | 'perangkat';

const MENU_LABEL_MAP: Record<string, string> = {
  dashboard: 'Dasbor Keuangan',
  sub_agen: 'Rekap Sub Agen',
  khusus: 'Keuangan Khusus',
  monthly: 'Rekapitulasi Bulanan',
  annual: 'Rekapitulasi Tahunan',
};

export function ManageAccountModal({
  open,
  onClose,
  onEditAvatar,
  onOpenSwitchAccount,
  onOpenApprovals,
  onOpenSettingsAccess,
  onSignOut,
  onToast,
}: ManageAccountModalProps) {
  const {
    sessionUser,
    role,
    isDirektur,
    isAdmin,
    pendingCount,
    firebaseUser,
    firebaseLinked,
    cloudSyncBusy,
    updateProfileInfo,
    changeUsername,
    syncAllCloud,
    changePassword,
    deleteOwnAccount,
    requestFullAccess,
    cancelFullAccessRequest,
  } = useAuth();

  const [tab, setTab] = useState<ManageTab>('profil');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [branch, setBranch] = useState('');
  const [department, setDepartment] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Username fields
  const [newUsername, setNewUsername] = useState('');
  const [usernamePassword, setUsernamePassword] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  // Security / password fields
  const [pwMode, setPwMode] = useState<'current' | 'google'>('current');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  // Delete account state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'password' | 'google'>('password');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Full access request state
  const [requestReason, setRequestReason] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);

  // Device-remembered accounts only (privacy-first)
  const [localAccounts, setLocalAccounts] = useState<SwitchAccountEntry[]>([]);

  useEffect(() => {
    if (!open || !sessionUser) return;
    setFeedback(null);
    setDisplayName(sessionUser.displayName || '');
    setBranch(sessionUser.branch || 'Agen Utama Kota Palu');
    setDepartment(sessionUser.department || 'Operasional Cabang');
    setNewUsername(sessionUser.username || '');
    setUsernamePassword('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDeleteOpen(false);
    setDeletePassword('');
    setDeleteConfirmText('');
    setLocalAccounts(loadRememberedAccounts());
  }, [open, sessionUser]);

  const deviceAccounts = useMemo(
    () => mergeSwitchAccounts([], localAccounts, sessionUser?.id),
    [localAccounts, sessionUser?.id]
  );

  if (!open || !sessionUser) return null;

  const isBuiltIn = Boolean(
    sessionUser.isBuiltIn ||
      sessionUser.id === 'builtin_direktur' ||
      sessionUser.id === 'builtin_naim'
  );
  const avatarSrc = sessionUser.avatarUrl || sessionUser.googleAvatarUrl;
  const roleLabel =
    role === 'direktur' ? 'Direktur TIKI PLW' : role === 'admin' ? 'Admin Penuh' : 'Karyawan';

  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setFeedback({ text, tone });
    onToast(text, tone);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    const res = await updateProfileInfo({
      displayName: displayName.trim(),
      branch: branch.trim(),
      department: department.trim(),
    });
    setSavingProfile(false);
    if (!res.ok) {
      notify(res.error || 'Gagal memperbarui profil.', 'error');
      return;
    }
    notify('Profil akun berhasil diperbarui.');
  };

  const handleChangeUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !usernamePassword) return;
    setSavingUsername(true);
    setFeedback(null);
    const res = await changeUsername(newUsername.trim(), usernamePassword);
    setSavingUsername(false);
    if (!res.ok) {
      notify(res.error || 'Gagal mengubah username.', 'error');
      return;
    }
    setUsernamePassword('');
    notify('Username berhasil diperbarui.');
  };

  const handleLinkGoogle = async (forceSelectAccount = false) => {
    setLinkingGoogle(true);
    setFeedback(null);
    const res = await syncAllCloud({
      forceSelectAccount,
      linkServerEmail: true,
      reconcileAccounts: isDirektur || isAdmin,
    });
    setLinkingGoogle(false);
    if (!res.ok) {
      notify(res.error || 'Gagal menghubungkan akun Google.', 'error');
      return;
    }
    notify(
      res.reconciled
        ? `Akun Google (${res.email || 'terverifikasi'}) & Cloud tersinkron (${res.reconciled.pushedCount} akun).`
        : `Akun Google (${res.email || 'terverifikasi'}) & Cloud Firestore sudah tersinkron.`
    );
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      notify('Password baru minimal 6 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    setSavingPassword(true);
    const res =
      pwMode === 'google'
        ? await changePassword({ newPassword, useGooglePopup: true })
        : await changePassword({ newPassword, currentPassword });
    setSavingPassword(false);
    if (!res.ok) {
      notify(res.error || 'Gagal mengganti password.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    notify(res.message || 'Password berhasil diperbarui.');
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (deleteConfirmText.trim().toUpperCase() !== 'HAPUS') {
      notify('Ketik kata HAPUS untuk mengonfirmasi penghapusan akun.', 'error');
      return;
    }
    setDeletingAccount(true);
    const res =
      deleteMode === 'google'
        ? await deleteOwnAccount({ useGooglePopup: true })
        : await deleteOwnAccount({ currentPassword: deletePassword });
    setDeletingAccount(false);
    if (!res.ok) {
      notify(res.error || 'Gagal menghapus akun.', 'error');
      return;
    }
    onToast(res.message || 'Akun berhasil dihapus.');
    onClose();
  };

  const handleForgetCurrentAndSignOut = () => {
    forgetRememberedAccount(sessionUser.username);
    onToast(`Akun @${sessionUser.username} dihapus dari daftar perangkat ini.`);
    onClose();
    onSignOut();
  };

  const handleRequestFullAccess = async () => {
    setRequestBusy(true);
    setFeedback(null);
    const res = await requestFullAccess(requestReason.trim() || undefined);
    setRequestBusy(false);
    if (!res.ok) {
      notify(res.error || 'Gagal mengirim pengajuan.', 'error');
      return;
    }
    setRequestReason('');
    notify('Pengajuan akses penuh Setara Direktur berhasil dikirim.');
  };

  const handleCancelFullAccess = async () => {
    setRequestBusy(true);
    setFeedback(null);
    const res = await cancelFullAccessRequest();
    setRequestBusy(false);
    if (!res.ok) {
      notify(res.error || 'Gagal membatalkan pengajuan.', 'error');
      return;
    }
    notify('Pengajuan akses penuh dibatalkan.');
  };

  const tabs: Array<{ id: ManageTab; label: string; icon: typeof User }> = [
    { id: 'profil', label: 'Profil', icon: User },
    { id: 'keamanan', label: 'Keamanan', icon: Shield },
    { id: 'akses', label: 'Hak Akses', icon: ShieldCheck },
    { id: 'perangkat', label: 'Akun & Perangkat', icon: Users },
  ];

  const fullReq = sessionUser.fullAccessRequest;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kelola Akun"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deletingAccount) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#002B7F] to-[#0040C0] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <UserCog className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold">Kelola Akun</h2>
              <p className="text-[11px] text-blue-100/90 leading-snug break-words">
                {sessionUser.displayName} · @{sessionUser.username} · {roleLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={deletingAccount}
            onClick={onClose}
            aria-label="Tutup Kelola Akun"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 pt-2.5 bg-slate-50 border-b border-slate-200 flex gap-1 overflow-x-auto shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#0040C0] text-[#0040C0] bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {feedback && (
            <div
              className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                feedback.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* ================= PROFIL ================= */}
          {tab === 'profil' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="relative shrink-0">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={sessionUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-full object-cover border-2 border-white shadow"
                    />
                  ) : (
                    <InitialsAvatar
                      name={sessionUser.displayName}
                      seed={sessionUser.username}
                      className="w-14 h-14 text-base border-2 border-white shadow"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    <MarqueeText>{sessionUser.displayName}</MarqueeText>
                  </p>
                  <p className="text-xs text-slate-500">
                    @{sessionUser.username} · {roleLabel}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Akun Aktif &amp; Diizinkan
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditAvatar();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Ganti Foto</span>
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Informasi Pribadi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cabang / Agen
                    </label>
                    <input
                      type="text"
                      required
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Divisi / Jabatan
                    </label>
                    <input
                      type="text"
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Profil</span>
                </button>
              </form>

              <form
                onSubmit={handleChangeUsername}
                className="pt-4 border-t border-slate-200 space-y-3"
              >
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Ubah Username
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Username Baru
                    </label>
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="plw.nama"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Konfirmasi Password
                    </label>
                    <input
                      type="password"
                      required
                      value={usernamePassword}
                      onChange={(e) => setUsernamePassword(e.target.value)}
                      placeholder="Password saat ini"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingUsername || !newUsername.trim() || !usernamePassword}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  {savingUsername && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Perbarui Username</span>
                </button>
              </form>
            </div>
          )}

          {/* ================= KEAMANAN ================= */}
          {tab === 'keamanan' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-[#0040C0]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Akun Google &amp; Cloud Firestore</p>
                    <p className="text-[11px] text-slate-600 leading-snug break-all">
                      {sessionUser.googleEmail ||
                        firebaseUser?.email ||
                        'Belum ada akun Google terhubung'}
                    </p>
                  </div>
                </div>
                {sessionUser.googleEmail && firebaseLinked ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Tersinkron
                    </span>
                    <button
                      type="button"
                      disabled={linkingGoogle || cloudSyncBusy}
                      onClick={() => void handleLinkGoogle(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-semibold cursor-pointer"
                    >
                      {(linkingGoogle || cloudSyncBusy) && <Loader2 className="w-3 h-3 animate-spin" />}
                      Sinkron
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={linkingGoogle || cloudSyncBusy}
                    onClick={() => void handleLinkGoogle(!firebaseLinked)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-semibold cursor-pointer"
                  >
                    {(linkingGoogle || cloudSyncBusy) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{firebaseLinked ? 'Sinkronkan Google & Cloud' : 'Hubungkan Google'}</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#0040C0]" />
                    Ganti Password
                  </h3>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setPwMode('current')}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        pwMode === 'current'
                          ? 'bg-white text-[#0040C0] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Password Lama
                    </button>
                    <button
                      type="button"
                      onClick={() => setPwMode('google')}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        pwMode === 'google'
                          ? 'bg-white text-[#0040C0] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Verifikasi Google
                    </button>
                  </div>
                </div>

                {pwMode === 'current' && (
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Password saat ini"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                  />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password baru (min. 6 karakter)"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {pwMode === 'google' ? 'Verifikasi Google & Simpan' : 'Simpan Password Baru'}
                  </span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">Sesi Login Aktif</p>
                  <p className="text-[11px] text-slate-500">
                    Sesi berakhir otomatis jika tidak digunakan lebih dari 6 jam.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar dari Akun Ini</span>
                </button>
              </div>

              {/* Hapus Akun (tersedia untuk semua akun) */}
              <div className="pt-4 border-t border-red-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-red-200 bg-red-50/60">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-red-900">Hapus Akun</p>
                      <p className="text-[11px] text-red-700/90 leading-snug mt-0.5">
                        {isBuiltIn
                          ? 'Akun bawaan utama sistem dilindungi agar manajemen cabang tidak terkunci. Anda tetap bisa menghapusnya dari daftar perangkat ini.'
                          : 'Menghapus akun Anda secara permanen dari server dan cloud. Tindakan ini tidak dapat dibatalkan.'}
                      </p>
                    </div>
                  </div>
                  {isBuiltIn ? (
                    <button
                      type="button"
                      onClick={handleForgetCurrentAndSignOut}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus dari Perangkat</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteOpen((v) => !v);
                        setFeedback(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Akun</span>
                    </button>
                  )}
                </div>

                {deleteOpen && !isBuiltIn && (
                  <form
                    onSubmit={handleDeleteAccount}
                    className="p-4 rounded-xl border border-red-300 bg-white space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-red-900">
                        Konfirmasi Penghapusan Akun @{sessionUser.username}
                      </p>
                      {sessionUser.googleEmail && (
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setDeleteMode('password')}
                            className={`px-2 py-0.5 rounded-md cursor-pointer ${
                              deleteMode === 'password'
                                ? 'bg-white text-red-700 shadow-xs'
                                : 'text-slate-600'
                            }`}
                          >
                            Password
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteMode('google')}
                            className={`px-2 py-0.5 rounded-md cursor-pointer ${
                              deleteMode === 'google'
                                ? 'bg-white text-red-700 shadow-xs'
                                : 'text-slate-600'
                            }`}
                          >
                            Google
                          </button>
                        </div>
                      )}
                    </div>

                    {deleteMode === 'password' && (
                      <input
                        type="password"
                        required
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Masukkan password saat ini"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-red-500 focus:outline-none"
                      />
                    )}

                    <input
                      type="text"
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder='Ketik "HAPUS" untuk konfirmasi'
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-red-500 focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={
                          deletingAccount ||
                          deleteConfirmText.trim().toUpperCase() !== 'HAPUS' ||
                          (deleteMode === 'password' && !deletePassword)
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        {deletingAccount ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {deleteMode === 'google'
                            ? 'Verifikasi Google & Hapus Permanen'
                            : 'Hapus Akun Permanen'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={() => {
                          setDeleteOpen(false);
                          setDeletePassword('');
                          setDeleteConfirmText('');
                        }}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ================= HAK AKSES ================= */}
          {tab === 'akses' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#0040C0] uppercase tracking-wider">
                    Peran Saat Ini
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">{roleLabel}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {isDirektur || isAdmin
                      ? 'Akses penuh ke seluruh menu keuangan, laporan, dan manajemen izin akun.'
                      : 'Akses dasar operasional dengan opsi pengajuan izin menu tambahan atau akses penuh.'}
                  </p>
                </div>
                <ShieldCheck className="w-8 h-8 text-[#0040C0] shrink-0" />
              </div>

              {(isDirektur || isAdmin) && onOpenApprovals ? (
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Kelola Semua Akun &amp; Izin Pengguna
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {pendingCount > 0
                          ? `${pendingCount} pengajuan izin sedang menunggu persetujuan.`
                          : 'Kelola daftar akun terdaftar, izin menu, dan akses Setara Direktur.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenApprovals();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-bold cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Buka Manajemen Izin</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                    <p className="text-xs font-bold text-slate-900">Menu Tambahan yang Diizinkan</p>
                    {(sessionUser.allowedMenus || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(sessionUser.allowedMenus || []).map((m) => (
                          <span
                            key={m}
                            className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold"
                          >
                            {MENU_LABEL_MAP[m] || m}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Belum ada menu tambahan khusus. Menu dasar: Laporan Harian, Corporate, COD, Utang, Riwayat Hapus.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettingsAccess();
                      }}
                      className="mt-1 inline-flex items-center text-[11px] font-semibold text-[#0040C0] hover:underline cursor-pointer"
                    >
                      Atur pengajuan izin per menu di Pengaturan →
                    </button>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                    <p className="text-xs font-bold text-slate-900">
                      Pengajuan Akses Penuh Setara Direktur
                    </p>
                    {fullReq?.status === 'pending' ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                        <span className="text-xs text-amber-800 font-medium">
                          Menunggu persetujuan Direktur TIKI PLW.
                        </span>
                        <button
                          type="button"
                          disabled={requestBusy}
                          onClick={() => void handleCancelFullAccess()}
                          className="px-3 py-1 rounded-lg border border-amber-300 bg-white text-amber-800 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
                        >
                          Batalkan
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={requestReason}
                          onChange={(e) => setRequestReason(e.target.value)}
                          placeholder="Alasan singkat pengajuan (opsional)"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#0040C0] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={requestBusy}
                          onClick={() => void handleRequestFullAccess()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                          {requestBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Ajukan Akses Setara Direktur</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= AKUN & PERANGKAT ================= */}
          {tab === 'perangkat' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Akun yang Pernah Login di Perangkat Ini
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Hanya akun yang pernah login di browser ini yang disimpan demi keamanan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSwitchAccount({ mode: 'list' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Ganti Akun</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSwitchAccount({ mode: 'add' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-bold cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tambah Akun</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {deviceAccounts.map((acc) => {
                  const src = acc.avatarUrl || acc.googleAvatarUrl;
                  return (
                    <div
                      key={acc.username}
                      className={`flex items-center gap-3 p-3 rounded-xl border ${
                        acc.isCurrent
                          ? 'bg-blue-50/70 border-[#0040C0]/30'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      {src ? (
                        <img
                          src={src}
                          alt={acc.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <InitialsAvatar
                          name={acc.displayName}
                          seed={acc.username}
                          className="w-9 h-9 text-[11px] border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-snug break-words">
                          {acc.displayName}
                        </p>
                        <p className="text-[11px] text-slate-500 leading-snug break-all">
                          @{acc.username}
                          {acc.googleEmailHint ? ` · ${acc.googleEmailHint}` : ''}
                        </p>
                      </div>
                      {acc.isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">
                          Aktif
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenSwitchAccount({ target: acc });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#0040C0]/10 hover:bg-[#0040C0] text-[#0040C0] hover:text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Ganti
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              forgetRememberedAccount(acc.username);
                              setLocalAccounts(loadRememberedAccounts());
                            }}
                            title="Hapus dari daftar perangkat ini"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
