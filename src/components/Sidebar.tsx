import {
  LayoutDashboard,
  LogOut,
  X,
  FileSpreadsheet,
  CalendarDays,
  CalendarRange,
  Building2,
} from 'lucide-react';
import { TikiLogo } from './TikiLogo';
import type { UserProfile, UserRole } from '../types/finance';

export type ActiveRoute = 'dashboard' | 'daily' | 'corporate' | 'monthly' | 'annual';

interface SidebarProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  profile: UserProfile | null;
  role: UserRole;
  isAdmin: boolean;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  route: ActiveRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { route: 'dashboard', label: 'Dasbor Keuangan', icon: LayoutDashboard },
  { route: 'daily', label: 'Laporan Keuangan Harian', icon: FileSpreadsheet },
  { route: 'corporate', label: 'Pengiriman Corporate', icon: Building2 },
  { route: 'monthly', label: 'Rekapitulasi Bulanan', icon: CalendarDays },
  { route: 'annual', label: 'Rekapitulasi Tahunan', icon: CalendarRange },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  profile,
  role,
  isAdmin,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const avatarSrc =
    profile?.avatarUrl ||
    (isAdmin
      ? '/src/assets/images/avatar_admin_user_1798356012996.jpg'
      : '/src/assets/images/avatar_staff_user_1798356014442.jpg');

  const handleNav = (route: ActiveRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#002366] text-white w-[244px] shrink-0 select-none">
      {/* TIKI Red/Blue Top Accent Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-[#0040C0] via-[#3B82F6] to-[#DC2626]" />

      {/* Brand Header */}
      <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="text-left cursor-pointer"
        >
          <TikiLogo variant="dark" size="sm" />
          <p className="text-[11px] font-medium text-blue-200/90 mt-2 tracking-wide">
            PT. TIKI IRHANA BERKAH
          </p>
          <p className="text-[10px] text-blue-300/80">
            Cabang Utama Kota Palu
          </p>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-md text-blue-200 hover:bg-white/10 cursor-pointer"
          aria-label="Tutup navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation: strictly the 4 formal core menus */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
        <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-blue-300/75 mb-2.5">
          Menu Utama
        </p>
        {NAV_ITEMS.map(({ route, label, icon: Icon }) => {
          const active = activeRoute === route;
          return (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0040C0] text-white shadow-sm'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-white' : 'text-blue-200'
                }`}
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logged-in User Footer */}
      <div className="p-3 border-t border-white/10 bg-[#001A4D]/60">
        <div className="flex items-center gap-3 px-2 py-2">
          <img
            src={avatarSrc}
            alt={profile?.displayName || 'Pengguna TIKI'}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">
              {profile?.displayName || 'Pegawai TIKI'}
            </p>
            <p className="text-[11px] text-blue-200/85 truncate">
              {role === 'admin' ? 'Admin Keuangan' : 'Karyawan Operasional'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-1 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-blue-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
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
