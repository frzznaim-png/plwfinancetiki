import {
  LayoutDashboard,
  LogOut,
  X,
  FileSpreadsheet,
  CalendarDays,
  CalendarRange,
  Building2,
  Truck,
  MapPin,
  ShieldCheck,
  Lock,
  Bell,
  Camera,
  HandCoins,
  Settings,
  Info,
  MoreVertical,
  Trash2,
  ArrowLeftRight,
  UserCog,
  Landmark,
  Menu,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TikiLogo } from './TikiLogo';
import { TikiMascotSvg } from './TikiMascotSvg';
import { InitialsAvatar } from './UserAvatarChip';
import { MarqueeText } from './MarqueeText';
import { HolidaySidebarBackdrop, HolidaySidebarBadge } from './HolidayDecorations';
import { getActiveHolidayTheme, type HolidayTheme } from '../lib/holidayTheme';
import { resolveThemeArtDirection, type ShellLayoutMode } from '../lib/themeArtDirection';
import { isAnniversaryLogoMotif } from '../lib/officialAnniversaryLogos';
import { OfficialAnniversaryEmblem } from './OfficialAnniversaryEmblem';
import type { UserProfile, UserRole } from '../types/finance';

export type ActiveRoute =
  | 'dashboard'
  | 'daily'
  | 'corporate'
  | 'cod'
  | 'sub_agen'
  | 'khusus'
  | 'brankas'
  | 'utang'
  | 'monthly'
  | 'annual'
  | 'settings'
  | 'guide'
  | 'trash';

export const KARYAWAN_ALLOWED_ROUTES = new Set<ActiveRoute>([
  'daily',
  'corporate',
  'cod',
  'brankas',
  'utang',
  'settings',
  'guide',
  'trash',
]);

export interface SidebarProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  canAccessRoute: (route: ActiveRoute) => boolean;
  pendingMenuRoutes?: Set<string>;
  profile: UserProfile | null;
  username?: string;
  role: UserRole;
  isAdmin: boolean;
  isDirektur: boolean;
  canAccessFullMenu: boolean;
  pendingCount: number;
  onOpenApprovals: () => void;
  onEditAvatar: () => void;
  onOpenSwitchAccount: () => void;
  onOpenManageAccount: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const NAV_ITEMS: Array<{
  route: ActiveRoute;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { route: 'dashboard', label: 'Dasbor Keuangan', shortLabel: 'Dasbor', icon: LayoutDashboard },
  { route: 'daily', label: 'Laporan Keuangan Harian', shortLabel: 'Harian', icon: FileSpreadsheet },
  { route: 'brankas', label: 'Brankas', shortLabel: 'Brankas', icon: Landmark },
  { route: 'utang', label: 'Utang', shortLabel: 'Utang', icon: HandCoins },
  { route: 'corporate', label: 'Pengiriman Corporate', shortLabel: 'Corporate', icon: Building2 },
  { route: 'cod', label: 'Pengiriman COD', shortLabel: 'COD', icon: Truck },
  { route: 'sub_agen', label: 'Rekap Sub Agen', shortLabel: 'Sub Agen', icon: MapPin },
  { route: 'khusus', label: 'Keuangan Khusus', shortLabel: 'Khusus', icon: ShieldCheck },
  { route: 'monthly', label: 'Rekapitulasi Bulanan', shortLabel: 'Bulanan', icon: CalendarDays },
  { route: 'annual', label: 'Rekapitulasi Tahunan', shortLabel: 'Tahunan', icon: CalendarRange },
];

export function isTopNavShell(shellLayout: ShellLayoutMode): boolean {
  return shellLayout === 'top-zine' || shellLayout === 'top-horizon';
}

function LightSidebarBadge({
  theme,
  variant,
}: {
  theme: HolidayTheme | null;
  variant: 'editorial' | 'floral' | 'zine';
}) {
  if (!theme) return null;
  const label = theme.sidebarChip || theme.badgeText || theme.title;
  if (!label) return null;

  if (variant === 'editorial') {
    return (
      <p
        className="mt-2 inline-block text-[10.5px] font-semibold tracking-[0.14em] uppercase border-b pb-0.5"
        style={{
          color: 'var(--tiki-accent)',
          borderColor: 'var(--tiki-accent)',
          fontFamily: 'var(--tiki-font-data)',
        }}
      >
        {label}
      </p>
    );
  }

  if (variant === 'zine') {
    return (
      <span
        className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-amber-200 border border-slate-900"
        style={{ fontFamily: 'var(--tiki-font-data)' }}
      >
        {label}
      </span>
    );
  }

  return (
    <p
      className="mt-1.5 text-[11px] font-semibold italic tracking-wide"
      style={{ color: 'var(--tiki-accent)', fontFamily: 'var(--tiki-font-display)' }}
    >
      {label}
    </p>
  );
}

interface AccountMenuDropdownProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  onCloseMobile: () => void;
  onOpenSwitchAccount: () => void;
  onOpenManageAccount: () => void;
  onSignOut: () => void;
  setMenuOpen: (v: boolean) => void;
  align?: 'bottom-left' | 'top-right';
}

function AccountMenuDropdown({
  activeRoute,
  onNavigate,
  onCloseMobile,
  onOpenSwitchAccount,
  onOpenManageAccount,
  onSignOut,
  setMenuOpen,
  align = 'bottom-left',
}: AccountMenuDropdownProps) {
  const positionClass =
    align === 'top-right'
      ? 'top-full right-0 mt-2 w-56'
      : 'bottom-full right-2.5 left-2.5 mb-1.5';

  return (
    <div
      role="menu"
      aria-label="Menu akun"
      className={`absolute ${positionClass} rounded-xl bg-white text-slate-800 border border-slate-200 shadow-2xl py-1.5 overflow-hidden z-50`}
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onNavigate('settings');
          onCloseMobile();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
          activeRoute === 'settings' ? 'bg-slate-100 text-slate-950' : 'text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Settings className="w-3.5 h-3.5 shrink-0" />
        <span>Pengaturan</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onNavigate('trash');
          onCloseMobile();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
          activeRoute === 'trash' ? 'bg-slate-100 text-slate-950' : 'text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Trash2 className="w-3.5 h-3.5 shrink-0" />
        <span>Riwayat Hapus</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onNavigate('guide');
          onCloseMobile();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
          activeRoute === 'guide' ? 'bg-slate-100 text-slate-950' : 'text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>Panduan</span>
      </button>
      <div className="my-1 border-t border-slate-100" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onCloseMobile();
          onOpenSwitchAccount();
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
        <span>Ganti Akun</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onCloseMobile();
          onOpenManageAccount();
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <UserCog className="w-3.5 h-3.5 shrink-0" />
        <span>Kelola Akun</span>
      </button>
      <div className="my-1 border-t border-slate-100" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenuOpen(false);
          onSignOut();
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5 shrink-0" />
        <span>Keluar Akun</span>
      </button>
    </div>
  );
}

/**
 * Full-width horizontal desktop navigation deck used for radically distinct top-nav themes:
 * - `top-zine` (HUT RI, Sumpah Pemuda, Pahlawan, Pramuka): Bold neo-brutalist zine bar with ink border & offset shadow
 * - `top-horizon` (Dharma Samudra, TNI, Veteran, Maritim): Panoramic sunlit wave deck bar
 */
export function TopThemeNavBar({
  activeRoute,
  onNavigate,
  canAccessRoute,
  pendingMenuRoutes,
  profile,
  username,
  role,
  isAdmin,
  isDirektur,
  canAccessFullMenu,
  pendingCount,
  onOpenApprovals,
  onEditAvatar,
  onOpenSwitchAccount,
  onOpenManageAccount,
  onSignOut,
  onOpenMobile,
}: Omit<SidebarProps, 'mobileOpen' | 'onCloseMobile'> & { onOpenMobile: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const rawAvatarSrc = profile?.avatarUrl?.trim() || '';
  useEffect(() => {
    setImgFailed(false);
  }, [rawAvatarSrc]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const holidayTheme = getActiveHolidayTheme();
  const art = holidayTheme ? resolveThemeArtDirection(holidayTheme, activeRoute) : null;
  const chrome = art?.navChrome ?? 'ribbon-top-bar';
  const avatarSrc = imgFailed ? '' : rawAvatarSrc;
  const displayName = (profile?.displayName || username || 'Pegawai TIKI').trim();
  const roleLabel =
    role === 'direktur' ? 'Direktur' : role === 'admin' ? 'Admin' : 'Karyawan';

  // Unique top navigation visuals per navChrome — zero shared newspaper/zine template!
  const isDarkChrome =
    chrome === 'command-strip' ||
    chrome === 'velvet-marquee' ||
    chrome === 'obsidian-cockpit' ||
    chrome === 'wave-horizon-deck';

  const outerPadClass =
    chrome === 'ribbon-top-bar' || chrome === 'linen-letter'
      ? 'px-4 sm:px-6 pt-3 pb-1.5'
      : chrome === 'stamp-ledger'
        ? 'px-4 pt-2 pb-1'
        : chrome === 'studio-minimal'
          ? 'px-0 pt-0 pb-0'
          : 'px-0 pt-0 pb-0';

  const barContainerClass =
    chrome === 'command-strip'
      ? `relative text-white border-b-2 border-red-500/80 shadow-lg ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-gradient-to-r from-[#001F5B] via-[#003196] to-[#002366]'}`
      : chrome === 'ribbon-top-bar'
        ? 'relative rounded-2xl bg-white/92 backdrop-blur-xl text-slate-900 border border-slate-200/80 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.28)]'
        : chrome === 'velvet-marquee'
          ? `relative text-white border-b border-amber-300/45 shadow-xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-gradient-to-r from-[#450A0A] via-[#7F1D1D] to-[#1E1B4B]'}`
          : chrome === 'obsidian-cockpit'
            ? 'relative bg-[#0B1120] text-white border-b border-emerald-400/30 shadow-md'
            : chrome === 'stamp-ledger'
              ? 'relative rounded-xl bg-[#FAF4E8] text-stone-900 border border-stone-300/90 border-b-2 border-dashed border-b-stone-400/80 shadow-sm'
              : chrome === 'linen-letter'
                ? 'relative rounded-2xl bg-gradient-to-r from-[#FFF7F9] via-[#FFFFFF] to-[#FFF4F6] text-stone-900 border border-rose-200/90 shadow-[0_12px_28px_-16px_rgba(190,24,93,0.24)]'
                : chrome === 'coastal-compass-bar'
                  ? 'relative bg-gradient-to-r from-[#F0F9FF] via-[#FFFFFF] to-[#ECFEFF] text-slate-900 border-b border-sky-200 shadow-xs'
                  : chrome === 'studio-minimal'
                    ? 'relative bg-white text-slate-900 border-b border-slate-200'
                    : `relative text-white ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#0C4A6E]'}`;

  const navStripClass =
    chrome === 'command-strip'
      ? 'bg-black/15 border-t border-white/10'
      : chrome === 'ribbon-top-bar'
        ? 'bg-slate-900/[0.025] border-t border-slate-200/60 rounded-b-2xl'
        : chrome === 'velvet-marquee'
          ? 'bg-black/20 border-t border-amber-300/25'
          : chrome === 'obsidian-cockpit'
            ? 'bg-white/[0.03] border-t border-white/10'
            : chrome === 'stamp-ledger'
              ? 'bg-amber-900/[0.035] border-t border-dashed border-stone-300/90 rounded-b-xl'
              : chrome === 'linen-letter'
                ? 'bg-rose-50/60 border-t border-rose-100 rounded-b-2xl'
                : chrome === 'coastal-compass-bar'
                  ? 'bg-sky-50/70 border-t border-dashed border-sky-200'
                  : chrome === 'studio-minimal'
                    ? 'bg-slate-50/70 border-t border-slate-200/80'
                    : 'border-t border-white/15';

  const getTabClass = (active: boolean, locked: boolean): string => {
    const base = 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer';
    if (chrome === 'command-strip') {
      return `${base} rounded-md ${active ? 'bg-white text-[#002B7F] font-extrabold shadow-sm' : locked ? 'text-white/40' : 'text-white/85 hover:bg-white/15'}`;
    }
    if (chrome === 'ribbon-top-bar' || chrome === 'linen-letter') {
      return `${base} rounded-lg px-3 ${active ? 'text-white shadow-sm' : locked ? 'text-slate-400' : 'text-slate-700 hover:bg-slate-100'}`;
    }
    if (chrome === 'velvet-marquee') {
      return `${base} rounded-lg ${active ? 'bg-amber-300 text-slate-950 font-extrabold shadow-md' : locked ? 'text-white/40' : 'text-amber-50/90 hover:bg-white/10'}`;
    }
    if (chrome === 'obsidian-cockpit') {
      return `${base} rounded-none border-b-2 pb-1.5 pt-1 ${active ? 'border-emerald-400 text-emerald-300 font-bold bg-white/[0.06]' : locked ? 'border-transparent text-slate-500' : 'border-transparent text-slate-300 hover:text-white'}`;
    }
    if (chrome === 'stamp-ledger') {
      return `${base} rounded-sm border border-dashed ${active ? 'border-stone-800 bg-white text-stone-900 font-extrabold shadow-xs' : locked ? 'border-transparent text-stone-400' : 'border-transparent text-stone-700 hover:border-stone-400 hover:bg-white/60'}`;
    }
    if (chrome === 'coastal-compass-bar' || chrome === 'studio-minimal') {
      return `${base} rounded-none border-b-2 ${active ? 'text-slate-950 font-extrabold' : locked ? 'border-transparent text-slate-400' : 'border-transparent text-slate-600 hover:text-slate-900'}`;
    }
    return `${base} rounded-lg px-3 ${active ? 'bg-white text-slate-900 shadow-md font-bold' : locked ? 'text-white/45' : 'text-white/90 hover:bg-white/15'}`;
  };

  return (
    <div className={`hidden lg:block relative z-40 no-print ${outerPadClass}`}>
      <div className={barContainerClass}>
        {/* Top chrome accent rule tailored to each chrome */}
        {chrome === 'ribbon-top-bar' && (
          <div
            className="h-1.5 w-full rounded-t-2xl"
            style={{ background: holidayTheme?.accentGradientStyle || '#DC2626' }}
            aria-hidden="true"
          />
        )}
        {chrome === 'velvet-marquee' && (
          <div
            className="h-[3px] w-full"
            style={{
              background:
                'repeating-linear-gradient(90deg, #FBBF24 0 12px, transparent 12px 20px, #FDE68A 20px 26px, transparent 26px 34px)',
            }}
            aria-hidden="true"
          />
        )}
        {chrome === 'stamp-ledger' && (
          <div
            className="h-1 w-full rounded-t-xl opacity-85"
            style={{
              background:
                'repeating-linear-gradient(-45deg, #0040C0 0 10px, transparent 10px 18px, #DC2626 18px 28px, transparent 28px 36px)',
            }}
            aria-hidden="true"
          />
        )}

        {/* Row 1: Brand + Official Emblem / Concept Chip + Actions */}
        <div className={`px-4 sm:px-5 py-2 flex items-center justify-between gap-4 ${chrome === 'studio-minimal' ? 'py-2.5' : ''}`}>
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
              className="flex items-center gap-3 cursor-pointer shrink-0"
            >
              {chrome === 'command-strip' || chrome === 'velvet-marquee' || chrome === 'obsidian-cockpit' ? (
                <div className="h-9 w-9 rounded-full bg-white/12 border border-white/20 flex items-center justify-center overflow-visible">
                  <TikiMascotSvg
                    route={activeRoute}
                    theme={holidayTheme}
                    slot="footer"
                    size="xs"
                    className={art?.mascotAnimClass || 'tiki-mascot-bob'}
                  />
                </div>
              ) : (
                <div className={`h-9 w-9 ${chrome === 'stamp-ledger' ? 'rounded-sm border border-dashed border-stone-400 bg-white' : 'rounded-full bg-slate-100 border border-slate-200'} flex items-center justify-center overflow-visible`}>
                  <TikiMascotSvg
                    route={activeRoute}
                    theme={holidayTheme}
                    slot="footer"
                    size="xs"
                    className={art?.mascotAnimClass || 'tiki-mascot-bob'}
                  />
                </div>
              )}
              <div className="text-left leading-tight">
                <TikiLogo variant={isDarkChrome ? 'dark' : 'light'} size="sm" />
                <p className={`text-[10px] font-medium mt-0.5 whitespace-nowrap ${isDarkChrome ? 'text-white/75' : 'text-slate-500'}`}>
                  PT. TIKI Irhana Berkah · {holidayTheme?.sidebarChip || 'Kota Palu'}
                </p>
              </div>
            </button>

            {holidayTheme && isAnniversaryLogoMotif(holidayTheme.motif) ? (
              <OfficialAnniversaryEmblem
                motif={holidayTheme.motif}
                yearLabel={holidayTheme.yearLabel}
                size="sm"
                surface={isDarkChrome ? 'dark' : 'light'}
              />
            ) : (
              <span
                className={`hidden xl:inline-flex items-center px-2.5 py-0.5 text-[10px] font-bold tracking-wide whitespace-nowrap ${
                  isDarkChrome
                    ? 'rounded-md bg-white/12 text-amber-200 border border-white/20'
                    : 'rounded-md bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {art?.conceptName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
            {(isDirektur || isAdmin) && (
              <button
                type="button"
                onClick={onOpenApprovals}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  isDarkChrome
                    ? 'rounded-lg bg-white/14 hover:bg-white/24 border border-white/20 text-white'
                    : 'rounded-lg bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Izin</span>
                {pendingCount > 0 && (
                  <span className="px-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}
            <div className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={onEditAvatar}
                className={`flex items-center gap-2 px-2 py-1 rounded-lg cursor-pointer ${
                  isDarkChrome ? 'hover:bg-white/14' : 'hover:bg-slate-100'
                }`}
                title="Ganti foto profil"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className={`w-7 h-7 rounded-full object-cover border ${isDarkChrome ? 'border-white/40' : 'border-slate-300'}`}
                  />
                ) : (
                  <InitialsAvatar
                    name={displayName}
                    seed={username || displayName}
                    className={`w-7 h-7 text-[10px] border ${isDarkChrome ? 'border-white/40' : 'border-slate-300'}`}
                  />
                )}
                <span className={`text-xs font-semibold whitespace-nowrap max-w-[130px] truncate ${isDarkChrome ? 'text-white' : 'text-slate-900'}`}>
                  {chrome === 'obsidian-cockpit' ? displayName : roleLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className={`p-1.5 rounded-full cursor-pointer ${isDarkChrome ? 'hover:bg-white/15 text-white' : 'hover:bg-slate-100 text-slate-700'}`}
                aria-label="Menu akun"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <AccountMenuDropdown
                  activeRoute={activeRoute}
                  onNavigate={onNavigate}
                  onCloseMobile={() => undefined}
                  onOpenSwitchAccount={onOpenSwitchAccount}
                  onOpenManageAccount={onOpenManageAccount}
                  onSignOut={onSignOut}
                  setMenuOpen={setMenuOpen}
                  align="top-right"
                />
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Distinct horizontal navigation tabs */}
        <nav className={`px-4 sm:px-5 py-1.5 flex items-center gap-1.5 overflow-x-auto sidebar-scroll ${navStripClass}`}>
          {NAV_ITEMS.map(({ route, shortLabel, label, icon: Icon }) => {
            const active = activeRoute === route;
            const locked = !canAccessFullMenu && !canAccessRoute(route);
            const isPending = locked && Boolean(pendingMenuRoutes?.has(route));
            const needsAccentFill = active && (chrome === 'ribbon-top-bar' || chrome === 'linen-letter');
            const needsAccentBorder = active && (chrome === 'coastal-compass-bar' || chrome === 'studio-minimal');
            return (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                title={label}
                className={getTabClass(active, locked)}
                style={{
                  fontFamily: active ? 'var(--tiki-font-display)' : 'var(--tiki-font-body)',
                  ...(needsAccentFill ? { backgroundColor: 'var(--tiki-accent)' } : {}),
                  ...(needsAccentBorder ? { borderBottomColor: 'var(--tiki-accent)' } : {}),
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{shortLabel}</span>
                {isPending ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                ) : (
                  locked && <Lock className="w-3 h-3 opacity-60" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenMobile}
            className="lg:hidden p-1.5 rounded-full hover:bg-white/15"
            aria-label="Buka menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        </nav>

        {/* Sweeping wave transition into coastal canvas */}
        <svg
          viewBox="0 0 1440 20"
          preserveAspectRatio="none"
          className="block w-full h-4 -mb-px"
          aria-hidden="true"
        >
          <path
            d="M0 10 C 240 22, 480 0, 720 10 C 960 20, 1200 2, 1440 12 L 1440 20 L 0 20 Z"
            fill="var(--tiki-canvas-bg, #EAF3F7)"
          />
        </svg>
      </div>
    </div>
  );
}

export function Sidebar({
  activeRoute,
  onNavigate,
  canAccessRoute,
  pendingMenuRoutes,
  profile,
  username,
  role,
  isAdmin,
  isDirektur,
  canAccessFullMenu,
  pendingCount,
  onOpenApprovals,
  onEditAvatar,
  onOpenSwitchAccount,
  onOpenManageAccount,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const rawAvatarSrc = profile?.avatarUrl?.trim() || '';
  const [imgFailed, setImgFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setImgFailed(false);
  }, [rawAvatarSrc]);
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const avatarSrc = imgFailed ? '' : rawAvatarSrc;
  const displayName = (profile?.displayName || username || 'Pegawai TIKI').trim();

  const handleNav = (route: ActiveRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const roleLabel =
    role === 'direktur'
      ? 'Direktur TIKI PLW'
      : role === 'admin'
        ? 'Admin Akses Penuh'
        : 'Karyawan Operasional';

  const holidayTheme = getActiveHolidayTheme();
  const art = holidayTheme ? resolveThemeArtDirection(holidayTheme, activeRoute) : null;
  const shellLayout = art?.shellLayout ?? 'left-rail';
  const hideDesktopSidebar = isTopNavShell(shellLayout);

  const isEditorialLight = shellLayout === 'editorial-light';
  const isSoftLinen = shellLayout === 'soft-linen-rail';
  const isLeftArch = shellLayout === 'left-arch';
  const isFloatingGlass = shellLayout === 'floating-glass';
  const isCockpit = shellLayout === 'cockpit-dark-header';
  const isLightSurface = isEditorialLight || isSoftLinen;

  // Distinct outer shell geometry — strictly LEFT side rail
  const asideFrameClass = isFloatingGlass
    ? 'p-3 pr-0'
    : isSoftLinen
      ? 'p-3 pr-0'
      : isLeftArch
        ? 'p-3 pr-0'
        : shellLayout === 'left-rail'
          ? 'p-2.5 pr-0'
          : '';

  const innerFrameClass =
    art?.navChrome === 'blueprint-grid-bar'
      ? 'w-[250px] h-full bg-[#18202C] text-white border-r-2 border-amber-400/60 shadow-xl'
      : art?.navChrome === 'heritage-spine'
        ? `w-[252px] h-full rounded-tr-[48px] rounded-br-[18px] text-white border-l-4 border-amber-300/75 shadow-2xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#450A0A]'}`
        : art?.navChrome === 'command-strip'
          ? `w-[248px] h-full bg-gradient-to-b from-[#001B54] via-[#002E8A] to-[#00153D] text-white border-r-2 border-red-500/75 shadow-xl`
          : art?.navChrome === 'coastal-compass-bar'
            ? `w-[248px] h-full rounded-r-3xl text-white border-r border-sky-200/35 shadow-xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#0C4A6E]'}`
            : art?.navChrome === 'botanical-frame'
              ? `w-[252px] h-full rounded-2xl text-white border border-emerald-200/35 shadow-xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#064E3B]'}`
              : art?.navChrome === 'studio-minimal'
                ? 'w-[244px] h-full bg-[#111827] text-white border-r border-white/10'
                : isEditorialLight
                  ? 'w-[254px] bg-[#FBF7EE] text-stone-900 border-r border-stone-900/20'
                  : isSoftLinen
                    ? 'w-[250px] h-full rounded-2xl bg-gradient-to-b from-[#FFF9FA] via-[#FFF4F7] to-[#FCEEF2] text-stone-900 border border-rose-200/90 shadow-[0_18px_40px_-20px_rgba(157,23,77,0.28)]'
                    : isLeftArch
                      ? `w-[252px] h-full rounded-tr-[42px] rounded-br-2xl rounded-tl-2xl rounded-bl-2xl text-white border border-amber-200/30 shadow-2xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#064E3B]'}`
                      : isFloatingGlass
                        ? `w-[248px] h-full rounded-2xl text-white ring-1 ring-white/45 shadow-[0_24px_50px_-20px_rgba(15,23,42,0.45)] backdrop-blur-2xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#0F172A]/90'}`
                        : isCockpit
                          ? 'w-[244px] h-full bg-[#0A0F1D] text-white border-r border-white/10'
                          : `w-[246px] h-full rounded-2xl text-white shadow-xl ${holidayTheme ? holidayTheme.sidebarBgClass : 'bg-[#002366]'}`;

  const renderBrandHeader = () => {
    if (isEditorialLight) {
      return (
        <div className="relative z-10 px-5 pt-6 pb-4 border-b-2 border-stone-900/80">
          <button
            type="button"
            onClick={() => handleNav(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
            className="w-full text-left cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-900/15">
              <TikiLogo variant="light" size="sm" />
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500"
                style={{ fontFamily: 'var(--tiki-font-data)' }}
              >
                {holidayTheme?.yearLabel || '2027'}
              </span>
            </div>
            <p
              className="mt-3 text-[19px] font-bold leading-tight text-stone-900 tracking-tight"
              style={{ fontFamily: 'var(--tiki-font-display)' }}
            >
              Keuangan Cabang Palu
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5">PT. TIKI Irhana Berkah</p>
            <LightSidebarBadge theme={holidayTheme} variant="editorial" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden absolute top-3 right-3 p-1.5 rounded-md text-stone-600 hover:bg-stone-200 cursor-pointer"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      );
    }

    if (isSoftLinen) {
      return (
        <div className="relative z-10 px-5 pt-6 pb-4 border-b border-rose-200/80 text-center">
          <button
            type="button"
            onClick={() => handleNav(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
            className="w-full flex flex-col items-center cursor-pointer"
          >
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mb-2.5 border-2 border-white shadow-md"
              style={{ background: 'linear-gradient(135deg, var(--tiki-primary-soft), #fff)' }}
            >
              <TikiMascotSvg
                route={activeRoute}
                theme={holidayTheme}
                slot="footer"
                size="sm"
                className="tiki-overhang-sway"
              />
            </div>
            <TikiLogo variant="light" size="sm" />
            <p className="text-[10.5px] font-semibold text-stone-700 mt-1.5">
              PT. TIKI Irhana Berkah
            </p>
            <LightSidebarBadge theme={holidayTheme} variant="floral" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden absolute top-3 right-3 p-1.5 rounded-full text-stone-500 hover:bg-rose-100 cursor-pointer"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      );
    }

    if (isLeftArch) {
      return (
        <div className="relative z-10 px-5 pt-8 pb-4 border-b border-amber-200/20 text-center">
          <button
            type="button"
            onClick={() => handleNav(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
            className="w-full flex flex-col items-center cursor-pointer"
          >
            <div className="w-16 h-20 rounded-t-full rounded-b-xl border border-amber-200/45 bg-white/10 flex items-end justify-center pb-1.5 mb-3 shadow-inner">
              <TikiMascotSvg
                route={activeRoute}
                theme={holidayTheme}
                slot="footer"
                size="sm"
                className="tiki-gentle-breathe"
              />
            </div>
            <TikiLogo variant="dark" size="sm" />
            <p className="text-[11px] font-semibold text-amber-50 mt-2 tracking-wide">
              PT. TIKI Irhana Berkah
            </p>
            <p className="text-[10px] text-amber-100/75">Agen Utama Kota Palu</p>
            <HolidaySidebarBadge theme={holidayTheme} />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden absolute top-4 right-4 p-1.5 rounded-full text-white/80 hover:bg-white/15 cursor-pointer"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      );
    }

    if (isCockpit) {
      return (
        <div className="relative z-10 px-4 pt-5 pb-4 border-b border-white/10">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{ background: holidayTheme?.accentGradientStyle || '#F59E0B' }}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => handleNav(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
            className="w-full text-left cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <TikiLogo variant="dark" size="sm" />
              {holidayTheme && isAnniversaryLogoMotif(holidayTheme.motif) ? (
                <OfficialAnniversaryEmblem
                  motif={holidayTheme.motif}
                  yearLabel={holidayTheme.yearLabel}
                  size="xs"
                  surface="dark"
                />
              ) : (
                <span
                  className="text-lg font-extrabold tracking-tight text-amber-300 leading-none"
                  style={{ fontFamily: 'var(--tiki-font-display)' }}
                >
                  {holidayTheme?.yearLabel || '2027'}
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 bg-white/[0.06] border border-white/10 px-3 py-2 rounded-[4px]">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200 truncate">
                  {holidayTheme?.sidebarChip || holidayTheme?.badgeText || 'Studio Operasional'}
                </p>
                <p className="text-[10.5px] text-white/70 truncate">Kota Palu</p>
              </div>
              <TikiMascotSvg
                route={activeRoute}
                theme={holidayTheme}
                slot="footer"
                size="xs"
                className="tiki-diagonal-glide shrink-0"
              />
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden absolute top-3 right-3 p-1.5 rounded text-white/75 hover:bg-white/10 cursor-pointer"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      );
    }

    // `floating-glass` & `left-rail` (refined modern studio)
    return (
      <div className="relative z-10 px-4 pt-5 pb-4 border-b border-white/15">
        <button
          type="button"
          onClick={() => handleNav(canAccessRoute('dashboard') ? 'dashboard' : 'daily')}
          className="w-full text-left cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <TikiLogo variant="dark" size="sm" />
              <p className="text-[11px] font-semibold text-white/95 mt-2 tracking-wide">
                PT. TIKI Irhana Berkah
              </p>
              <p className={`text-[10px] ${holidayTheme ? holidayTheme.sidebarSubtextClass : 'text-blue-200/80'}`}>
                Agen Utama Kota Palu
              </p>
            </div>
            {isFloatingGlass && (
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0 backdrop-blur-md">
                <TikiMascotSvg
                  route={activeRoute}
                  theme={holidayTheme}
                  slot="footer"
                  size="xs"
                  className="tiki-mascot-bob"
                />
              </div>
            )}
          </div>
          <div className="mt-1.5 flex items-end justify-between gap-2">
            <HolidaySidebarBadge theme={holidayTheme} />
            {!isFloatingGlass && (
              <TikiMascotSvg
                route={activeRoute}
                theme={holidayTheme}
                slot="footer"
                size="xs"
                className="tiki-mascot-bob -mb-1"
              />
            )}
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden absolute top-3 right-3 p-1.5 rounded-md text-white/80 hover:bg-white/10 cursor-pointer"
          aria-label="Tutup navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    );
  };

  const sidebarContent = (
    <div className={`relative flex flex-col select-none overflow-hidden ${innerFrameClass}`}>
      {/* Only render dark star/spark backdrop on dark sidebars */}
      {!isLightSurface && <HolidaySidebarBackdrop theme={holidayTheme} />}

      {/* Subtle architectural top sheen bar on floating glass */}
      {isFloatingGlass && (
        <div
          className="relative z-10 h-1.5 w-full opacity-90"
          style={{ background: holidayTheme?.accentGradientStyle }}
          aria-hidden="true"
        />
      )}

      {renderBrandHeader()}

      {/* Navigation */}
      <nav
        className={`relative z-10 flex-1 overflow-y-auto px-3 py-4 ${
          isEditorialLight ? 'space-y-0.5' : 'space-y-1 sidebar-scroll'
        }`}
      >
        <p
          className={`px-3 text-[10px] font-semibold uppercase mb-2.5 ${
            isEditorialLight
              ? 'text-stone-500 tracking-[0.18em] border-b border-stone-900/15 pb-1.5'
              : isSoftLinen
                ? 'text-stone-500 text-center tracking-[0.2em]'
                : isLeftArch
                  ? 'text-amber-100/75 text-center tracking-[0.22em]'
                  : 'text-white/65 tracking-wider'
          }`}
          style={{ fontFamily: isEditorialLight ? 'var(--tiki-font-data)' : undefined }}
        >
          {isEditorialLight ? 'Indeks Laporan' : 'Menu Utama'}
        </p>

        {NAV_ITEMS.map(({ route, label, icon: Icon }, idx) => {
          const active = activeRoute === route;
          const locked = !canAccessFullMenu && !canAccessRoute(route);
          const isPending = locked && Boolean(pendingMenuRoutes?.has(route));

          if (isEditorialLight) {
            return (
              <button
                key={route}
                type="button"
                onClick={() => handleNav(route)}
                title={label}
                className={`group w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] border-b border-stone-900/10 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'font-bold text-stone-950 bg-stone-900/[0.06]'
                    : locked
                      ? 'text-stone-400 hover:text-stone-700 hover:bg-stone-900/[0.03]'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-900/[0.04]'
                }`}
                style={
                  active
                    ? { borderBottomColor: 'var(--tiki-accent)', borderBottomWidth: '2px' }
                    : undefined
                }
              >
                <span
                  className="text-[10px] font-semibold tabular-nums shrink-0"
                  style={{
                    color: active ? 'var(--tiki-accent)' : '#78716c',
                    fontFamily: 'var(--tiki-font-data)',
                  }}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <MarqueeText className="flex-1 text-left">{label}</MarqueeText>
                {isPending ? (
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                ) : (
                  locked && <Lock className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                )}
              </button>
            );
          }

          if (isSoftLinen) {
            return (
              <button
                key={route}
                type="button"
                onClick={() => handleNav(route)}
                title={label}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-white font-semibold shadow-md'
                    : locked
                      ? 'text-stone-400 hover:bg-rose-100/60'
                      : 'text-stone-700 hover:bg-white hover:text-stone-950'
                }`}
                style={active ? { backgroundColor: 'var(--tiki-accent)' } : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <MarqueeText className="flex-1 text-left">{label}</MarqueeText>
                {isPending ? (
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                ) : (
                  locked && <Lock className="w-3.5 h-3.5 shrink-0 opacity-60" />
                )}
              </button>
            );
          }

          const shapeClass = isLeftArch
            ? 'rounded-lg'
            : isFloatingGlass
              ? 'rounded-xl'
              : isCockpit
                ? 'rounded-[4px]'
                : 'rounded-lg';

          return (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              title={
                locked
                  ? isPending
                    ? `${label} — menunggu izin Direktur / Admin`
                    : `${label} — klik untuk mengajukan akses`
                  : label
              }
              className={`relative overflow-hidden w-full flex items-center gap-2.5 px-3 py-2.5 ${shapeClass} text-[13px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? locked
                    ? 'bg-white/15 text-white ring-1 ring-white/25'
                    : isCockpit
                      ? 'text-slate-950 font-bold shadow-md'
                      : holidayTheme
                        ? `${holidayTheme.sidebarActiveClass} ring-1 ring-white/35 shadow-md`
                        : 'bg-[#0040C0] text-white shadow-sm'
                  : locked
                    ? 'text-white/45 hover:bg-white/10 hover:text-white/80'
                    : 'text-white/88 hover:bg-white/12 hover:text-white'
              }`}
              style={
                active && !locked && isCockpit
                  ? { backgroundColor: holidayTheme?.palette.primary || '#FBBF24' }
                  : undefined
              }
            >
              <Icon
                className={`relative z-10 w-4 h-4 shrink-0 ${
                  locked
                    ? 'text-white/45'
                    : active
                      ? isCockpit
                        ? 'text-slate-950'
                        : holidayTheme
                          ? holidayTheme.sidebarActiveIconClass
                          : 'text-white'
                      : 'text-white/78'
                }`}
              />
              <MarqueeText className="relative z-10 flex-1 text-left">{label}</MarqueeText>
              {isPending ? (
                <span className="relative z-10 w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              ) : (
                locked && <Lock className="relative z-10 w-3.5 h-3.5 shrink-0 text-white/45" />
              )}
            </button>
          );
        })}

        {/* Editorial museum vignette mascot at bottom of broadsheet index */}
        {isEditorialLight && (
          <div className="pt-5 mt-5 px-2">
            <div className="border border-stone-900/20 bg-[#F4EFE3] p-3 flex items-center gap-3">
              <div className="shrink-0 bg-white border border-stone-900/15 p-1">
                <TikiMascotSvg
                  route={activeRoute}
                  theme={holidayTheme}
                  slot="footer"
                  size="sm"
                  className="tiki-editorial-settle"
                />
              </div>
              <div className="min-w-0 leading-snug">
                <p
                  className="text-[11px] font-bold text-stone-900"
                  style={{ fontFamily: 'var(--tiki-font-display)' }}
                >
                  Edisi {holidayTheme?.sidebarChip || holidayTheme?.title || 'Bulanan'}
                </p>
                <p className="text-[10px] text-stone-500 mt-0.5 line-clamp-2">
                  Arsip tata buku harian Agen Utama Kota Palu
                </p>
              </div>
            </div>
          </div>
        )}

        {(isDirektur || isAdmin) && (
          <div
            className={`pt-4 mt-4 border-t ${
              isLightSurface ? 'border-stone-900/15' : 'border-white/15'
            }`}
          >
            <p
              className={`px-3 text-[10px] font-semibold uppercase mb-2 ${
                isLightSurface ? 'text-stone-500 tracking-wider' : 'text-white/60 tracking-wider'
              }`}
            >
              Manajemen Akses
            </p>
            <button
              type="button"
              onClick={() => {
                onOpenApprovals();
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                isLightSurface
                  ? 'text-stone-800 hover:bg-stone-900/5'
                  : 'text-white/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Bell
                className={`w-4 h-4 shrink-0 ${
                  isLightSurface ? 'text-amber-600' : 'text-amber-300'
                }`}
              />
              <MarqueeText className="flex-1 text-left">Izin Akun & Menu</MarqueeText>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-[#DC2626] text-white text-[10px] font-bold tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        )}
      </nav>

      {/* Footer user profile dock */}
      <div
        ref={menuRef}
        className={`relative z-20 px-2.5 py-2.5 border-t ${
          isEditorialLight
            ? 'border-stone-900/20 bg-[#F4EFE3]'
            : isSoftLinen
              ? 'border-rose-200/80 bg-white/75'
              : isCockpit
                ? 'border-white/10 bg-black/40'
                : holidayTheme
                  ? holidayTheme.sidebarFooterClass
                  : 'border-white/10 bg-[#001A4D]/65'
        }`}
      >
        {menuOpen && (
          <AccountMenuDropdown
            activeRoute={activeRoute}
            onNavigate={onNavigate}
            onCloseMobile={onCloseMobile}
            onOpenSwitchAccount={onOpenSwitchAccount}
            onOpenManageAccount={onOpenManageAccount}
            onSignOut={onSignOut}
            setMenuOpen={setMenuOpen}
          />
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onEditAvatar();
              onCloseMobile();
            }}
            title="Klik untuk ganti foto profil"
            className={`flex-1 min-w-0 flex items-center gap-2 px-1.5 py-1 rounded-lg transition-colors cursor-pointer text-left group ${
              isLightSurface ? 'hover:bg-stone-900/5' : 'hover:bg-white/10'
            }`}
          >
            <div className="relative shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={`w-7 h-7 rounded-full object-cover border ${
                    isLightSurface ? 'border-stone-400' : 'border-white/30'
                  }`}
                />
              ) : (
                <InitialsAvatar
                  name={displayName}
                  seed={username || displayName}
                  className="w-7 h-7 text-[10px] border border-white/30 shadow-xs"
                />
              )}
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-white border border-white"
                style={{ backgroundColor: 'var(--tiki-accent)' }}
              >
                <Camera className="w-2 h-2" />
              </span>
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p
                className={`text-xs font-semibold ${
                  isLightSurface ? 'text-stone-900' : 'text-white'
                }`}
              >
                <MarqueeText>{profile?.displayName || 'Pegawai TIKI'}</MarqueeText>
              </p>
              <p
                className={`text-[10px] ${
                  isLightSurface ? 'text-stone-500' : 'text-white/70'
                }`}
              >
                <MarqueeText>{username ? `@${username}` : roleLabel}</MarqueeText>
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu lainnya"
            aria-expanded={menuOpen}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isLightSurface
                ? menuOpen
                  ? 'bg-stone-900/10 text-stone-900'
                  : 'text-stone-600 hover:bg-stone-900/5'
                : menuOpen
                  ? 'bg-white/20 text-white'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Navigation Rail (hidden automatically for full-width top-bar archetypes!) */}
      {!hideDesktopSidebar && (
        <aside className={`hidden lg:flex sticky top-0 h-screen shrink-0 no-print ${asideFrameClass}`}>
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer Overlay (always available on small screens) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
