import { ShieldCheck, Users, BarChart3, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { TikiLogo } from './TikiLogo';
import { useAuth } from '../context/AuthContext';

export function LoginView() {
  const { signInWithGoogle, authLoading, authError, clearAuthError } = useAuth();

  return (
    <div className="min-h-screen w-full bg-[#F4F6FA] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Hero Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-[#002B7F]">
        <img
          src="/src/assets/images/tiki_logistics_hero_1798356013728.jpg"
          alt="Pusat Distribusi dan Armada Pengiriman Barang TIKI"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#001A4D]/95 via-[#002B7F]/75 to-[#002B7F]/45" />

        {/* Subtle corporate diagonal red ribbon accent at top edge */}
        <div className="relative z-10 h-1.5 w-full bg-gradient-to-r from-[#0040C0] via-[#0040C0] to-[#DC2626]" />

        <div className="relative z-10 flex flex-col justify-between flex-1 p-12 xl:p-16">
          <div>
            <TikiLogo variant="dark" size="lg" showSubtitle />
          </div>

          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-blue-200 mb-4">
              Sistem Keuangan Terpadu
            </p>
            <h1
              className="text-4xl xl:text-[2.75rem] font-extrabold text-white leading-[1.15] tracking-tight mb-5"
              style={{ textWrap: 'balance' }}
            >
              Database & Laporan Keuangan PT. TIKI IRHANA BERKAH
            </h1>
            <p className="text-base text-blue-100/90 leading-relaxed mb-10">
              Catat pemasukan dan pengeluaran harian Cabang Utama Kota Palu secara langsung, lalu pantau rekap per bulan, per tahun, dan dashboard keuangan secara otomatis.
            </p>

            <div className="grid grid-cols-3 gap-6 border-t border-white/20 pt-7">
              <div>
                <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1">
                  <FileSpreadsheet className="w-4 h-4 text-blue-300" />
                  <span>Laporan Harian</span>
                </div>
                <p className="text-xs text-blue-200/90 leading-relaxed">
                  Spreadsheet live update dengan catatan jam dan nama pengupdate.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1">
                  <BarChart3 className="w-4 h-4 text-red-400" />
                  <span>Rekap Otomatis</span>
                </div>
                <p className="text-xs text-blue-200/90 leading-relaxed">
                  Rekap per bulan, per tahun, dan diagram bulat pengeluaran kategori.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1">
                  <ShieldCheck className="w-4 h-4 text-red-400" />
                  <span>Akses Berbasis Role</span>
                </div>
                <p className="text-xs text-blue-200/90 leading-relaxed">
                  Pemisahan hak akses aman antara Admin Keuangan dan Karyawan.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-blue-200/80 border-t border-white/15 pt-5">
            <span>© {new Date().getFullYear()} PT. TIKI IRHANA BERKAH</span>
            <span>Cabang Utama Kota Palu</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="col-span-1 lg:col-span-5 flex flex-col justify-center bg-white px-8 sm:px-14 lg:px-12 xl:px-16 py-12">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8">
            <TikiLogo variant="light" size="md" showSubtitle />
          </div>

          <div className="mb-8">
            <div className="hidden lg:block mb-6">
              <TikiLogo variant="light" size="md" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight mb-2">
              Masuk ke FinanceHub
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Gunakan akun Google resmi Anda untuk mengakses database keuangan TIKI sesuai wewenang role yang terdaftar.
            </p>
          </div>

          {authError && (
            <div className="mb-6 flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <div className="flex-1">
                <p className="font-medium leading-snug">{authError}</p>
                <button
                  onClick={clearAuthError}
                  className="text-xs text-red-700 underline mt-1 cursor-pointer"
                >
                  Tutup pesan
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={authLoading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0040C0]"
          >
            <svg className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{authLoading ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}</span>
          </button>

          {/* Role Overview Cards */}
          <div className="mt-10 pt-8 border-t border-slate-200 space-y-4">
            <p className="text-xs font-semibold text-slate-500">
              Pembagian Hak Akses Pengguna
            </p>

            <div className="p-4 rounded-lg bg-[#F4F6FA] border border-slate-200 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#0040C0]/10 text-[#0040C0] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Admin Keuangan</h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  Akses penuh dashboard, input serta verifikasi dan kunci baris Laporan Harian, dan pantau rekap per bulan maupun per tahun.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#F4F6FA] border border-slate-200 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Karyawan Operasional</h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  Menginput dan memperbarui data Laporan Harian serta memantau Dashboard, Rekap per Bulan, dan Rekap per Tahun.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-slate-500 leading-relaxed">
            Pengguna baru yang masuk menggunakan akun Google otomatis terdaftar sebagai <span className="font-medium text-slate-700">Karyawan</span> di Cabang Utama Kota Palu.
          </p>
        </div>
      </div>
    </div>
  );
}
