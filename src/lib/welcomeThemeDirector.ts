import type { HolidayTheme } from './holidayTheme';

export type WelcomeLayoutMode =
  | 'centered-monument'
  | 'split-left'
  | 'split-right'
  | 'horizon-lower'
  | 'sky-upper'
  | 'arch-sanctuary'
  | 'diagonal-slash'
  | 'curtain-reveal'
  | 'editorial-frame'
  | 'radial-burst'
  | 'corner-pin'
  | 'twin-pillar';

export type WelcomeDividerStyle =
  | 'none'
  | 'diamond'
  | 'wave'
  | 'brackets'
  | 'double-line'
  | 'vertical-spine'
  | 'dots'
  | 'chevron'
  | 'star-rule'
  | 'dash-track'
  | 'glow-arc'
  | 'pulse-ecg';

export type WelcomeMotionVariant =
  | 'curtain-open'
  | 'rise-horizon'
  | 'zoom-burst'
  | 'slide-left'
  | 'slide-right'
  | 'unfold-arch'
  | 'float-zen'
  | 'drop-lantern'
  | 'pulse-beat'
  | 'wave-glide'
  | 'diagonal-cut'
  | 'editorial-wipe';

export type WelcomeSceneId =
  | 'newyear'
  | 'natal'
  | 'ramadhan_awal'
  | 'ramadhan_mid'
  | 'nuzulul_quran'
  | 'lebaran'
  | 'iduladha'
  | 'islami'
  | 'maulid'
  | 'isramikraj'
  | 'imlek'
  | 'hutri'
  | 'pancasila'
  | 'kebangkitan'
  | 'kesaktian'
  | 'hut_tiki'
  | 'hariibu'
  | 'valentine'
  | 'nyepi'
  | 'waisak'
  | 'paskah'
  | 'jumatagung'
  | 'kenaikan'
  | 'darmasamudra'
  | 'tni'
  | 'veteran'
  | 'kejaksaan'
  | 'pahlawan'
  | 'sumpahpemuda'
  | 'pramuka'
  | 'guru'
  | 'buku'
  | 'pers'
  | 'tritura'
  | 'batik'
  | 'kartini'
  | 'dokter'
  | 'bidan'
  | 'pmi'
  | 'gizi'
  | 'tani'
  | 'buruh'
  | 'pekerja'
  | 'pasarmodal'
  | 'keluarga'
  | 'lansia'
  | 'jan_newstart'
  | 'feb_connect'
  | 'mar_nusantara'
  | 'apr_pelosok'
  | 'may_express'
  | 'jun_midyear'
  | 'jul_maritime'
  | 'aug_archipelago'
  | 'sep_harvest'
  | 'oct_global'
  | 'nov_mountain'
  | 'dec_yearend';

export interface WelcomeDirectorSpec {
  sceneId: WelcomeSceneId;
  layoutMode: WelcomeLayoutMode;
  motionVariant: WelcomeMotionVariant;
  dividerStyle: WelcomeDividerStyle;
  mascotSide: 'left' | 'right' | 'center-bottom' | 'hidden';
  brandPos: 'top-left' | 'top-right' | 'top-center' | 'bottom-left';
  bgCss: string;
  accentPrimary: string;
  accentSecondary: string;
  textPrimary: string;
  openingBadge: string;
  subtitleLine: string;
  showCurtain?: boolean;
  showArch?: boolean;
  showDiagonal?: boolean;
  showEditorialBorder?: boolean;
}

const SPECS: Record<WelcomeSceneId, WelcomeDirectorSpec> = {
  newyear: {
    sceneId: 'newyear',
    layoutMode: 'radial-burst',
    motionVariant: 'zoom-burst',
    dividerStyle: 'star-rule',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(circle at 50% 42%, #1E293B 0%, #0F172A 48%, #020617 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#38BDF8',
    textPrimary: '#FFFFFF',
    openingBadge: 'Selamat Tahun Baru',
    subtitleLine: 'Langkah baru, semangat presisi, capaian gemilang bersama TIKI PLW',
  },
  natal: {
    sceneId: 'natal',
    layoutMode: 'sky-upper',
    motionVariant: 'float-zen',
    dividerStyle: 'star-rule',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(165deg, #072A1E 0%, #0D3D2A 46%, #4C0F14 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FFFFFF',
    openingBadge: 'Damai Sejahtera Natal',
    subtitleLine: 'Sukacita, kehangatan, dan harapan baik menyertai setiap kiriman',
  },
  ramadhan_awal: {
    sceneId: 'ramadhan_awal',
    layoutMode: 'horizon-lower',
    motionVariant: 'rise-horizon',
    dividerStyle: 'glow-arc',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(180deg, #042F2E 0%, #0F766E 52%, #78350F 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#5EEAD4',
    textPrimary: '#FEFCE8',
    openingBadge: 'Marhaban Ya Ramadhan',
    subtitleLine: 'Fajar suci menyapa, mengawali ibadah dengan hati bersih dan kerja tulus',
  },
  ramadhan_mid: {
    sceneId: 'ramadhan_mid',
    layoutMode: 'split-right',
    motionVariant: 'slide-right',
    dividerStyle: 'diamond',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(135deg, #052E2B 0%, #0B4F4A 48%, #1E1B4B 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#2DD4BF',
    textPrimary: '#FFFFFF',
    openingBadge: 'Bulan Penuh Berkah',
    subtitleLine: 'Ketekunan di siang hari, keberkahan di setiap amanah dan catatan keuangan',
  },
  nuzulul_quran: {
    sceneId: 'nuzulul_quran',
    layoutMode: 'arch-sanctuary',
    motionVariant: 'unfold-arch',
    dividerStyle: 'glow-arc',
    mascotSide: 'left',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(ellipse at 50% 62%, #1D4ED8 0%, #1E1B4B 52%, #050918 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#93C5FD',
    textPrimary: '#FEFCE8',
    openingBadge: "Malam Nuzulul Qur'an",
    subtitleLine: 'Cahaya petunjuk menerangi langkah kejujuran, disiplin, dan kebijaksanaan',
    showArch: true,
  },
  lebaran: {
    sceneId: 'lebaran',
    layoutMode: 'curtain-reveal',
    motionVariant: 'curtain-open',
    dividerStyle: 'diamond',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(170deg, #022C22 0%, #047857 52%, #064E3B 100%)',
    accentPrimary: '#FEF08A',
    accentSecondary: '#6EE7B7',
    textPrimary: '#FFFFFF',
    openingBadge: 'Selamat Hari Raya Idulfitri',
    subtitleLine: 'Mohon maaf lahir dan batin · Kembali fitri dengan kebersamaan yang hangat',
    showCurtain: true,
  },
  iduladha: {
    sceneId: 'iduladha',
    layoutMode: 'twin-pillar',
    motionVariant: 'unfold-arch',
    dividerStyle: 'double-line',
    mascotSide: 'left',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #111827 0%, #0F4C46 58%, #042F2E 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#99F6E4',
    textPrimary: '#FFFFFF',
    openingBadge: 'Selamat Hari Raya Iduladha',
    subtitleLine: 'Semangat keikhlasan, pengabdian, dan kepedulian bagi sesama',
  },
  islami: {
    sceneId: 'islami',
    layoutMode: 'centered-monument',
    motionVariant: 'drop-lantern',
    dividerStyle: 'star-rule',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(ellipse at 50% 30%, #065F46 0%, #05332A 55%, #021714 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#34D399',
    textPrimary: '#FFFFFF',
    openingBadge: 'Tahun Baru Hijriah',
    subtitleLine: 'Hijrah menuju tata kelola yang semakin rapi, jujur, dan berkah',
  },
  maulid: {
    sceneId: 'maulid',
    layoutMode: 'arch-sanctuary',
    motionVariant: 'drop-lantern',
    dividerStyle: 'diamond',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(145deg, #064E3B 0%, #0F3D3E 52%, #1E293B 100%)',
    accentPrimary: '#FEF08A',
    accentSecondary: '#6EE7B7',
    textPrimary: '#FFFFFF',
    openingBadge: 'Maulid Nabi Muhammad SAW',
    subtitleLine: 'Meneladani akhlak mulia, amanah, dan kejujuran dalam setiap karya',
    showArch: true,
  },
  isramikraj: {
    sceneId: 'isramikraj',
    layoutMode: 'sky-upper',
    motionVariant: 'float-zen',
    dividerStyle: 'glow-arc',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(180deg, #020617 0%, #172554 55%, #312E81 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#7DD3FC',
    textPrimary: '#F8FAFC',
    openingBadge: "Isra Mi'raj Nabi Muhammad SAW",
    subtitleLine: 'Perjalanan agung penuh hikmah, memperkokoh keteguhan dan tanggung jawab',
  },
  imlek: {
    sceneId: 'imlek',
    layoutMode: 'curtain-reveal',
    motionVariant: 'drop-lantern',
    dividerStyle: 'double-line',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(ellipse at 50% 35%, #991B1B 0%, #640D10 54%, #2B0404 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FEF9C3',
    openingBadge: 'Gong Xi Fa Cai',
    subtitleLine: 'Semoga tahun baru membawa kelancaran rezeki, kesehatan, dan kemakmuran',
    showCurtain: true,
  },
  hutri: {
    sceneId: 'hutri',
    layoutMode: 'diagonal-slash',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'chevron',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(125deg, #7F1D1D 0%, #B91C1C 45%, #1E293B 100%)',
    accentPrimary: '#FFFFFF',
    accentSecondary: '#FDE047',
    textPrimary: '#FFFFFF',
    openingBadge: 'Dirgahayu Republik Indonesia',
    subtitleLine: 'Merdeka berkarya, satukan negeri dari Kota Palu untuk Nusantara',
    showDiagonal: true,
  },
  pancasila: {
    sceneId: 'pancasila',
    layoutMode: 'twin-pillar',
    motionVariant: 'zoom-burst',
    dividerStyle: 'star-rule',
    mascotSide: 'left',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(circle at 50% 38%, #78350F 0%, #451A03 58%, #1C0B02 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FEF3C7',
    openingBadge: 'Hari Lahir Pancasila',
    subtitleLine: 'Bersatu dalam nilai luhur, kokoh dalam integritas dan gotong royong',
  },
  kebangkitan: {
    sceneId: 'kebangkitan',
    layoutMode: 'horizon-lower',
    motionVariant: 'rise-horizon',
    dividerStyle: 'wave',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(180deg, #1E1B4B 0%, #9A3412 62%, #7C2D12 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#FDBA74',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Kebangkitan Nasional',
    subtitleLine: 'Bangkit melangkah lebih maju, menyalakan harapan di seluruh penjuru',
  },
  kesaktian: {
    sceneId: 'kesaktian',
    layoutMode: 'split-left',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'vertical-spine',
    mascotSide: 'right',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(140deg, #18181B 0%, #3F0F12 52%, #7F1D1D 100%)',
    accentPrimary: '#FBBF24',
    accentSecondary: '#F87171',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Kesaktian Pancasila',
    subtitleLine: 'Teguh menjaga prinsip, disiplin, dan persatuan dalam pengabdian',
  },
  hut_tiki: {
    sceneId: 'hut_tiki',
    layoutMode: 'diagonal-slash',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'dash-track',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(128deg, #001B54 0%, #0040C0 52%, #991B1B 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#FFFFFF',
    textPrimary: '#FFFFFF',
    openingBadge: 'Dirgahayu TIKI',
    subtitleLine: 'Puluhan tahun menghubungkan harapan pelanggan ke seluruh Nusantara',
    showDiagonal: true,
  },
  hariibu: {
    sceneId: 'hariibu',
    layoutMode: 'split-left',
    motionVariant: 'float-zen',
    dividerStyle: 'dots',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(150deg, #500724 0%, #831843 52%, #3B0764 100%)',
    accentPrimary: '#FBCFE8',
    accentSecondary: '#FDE68A',
    textPrimary: '#FFF1F2',
    openingBadge: 'Selamat Hari Ibu',
    subtitleLine: 'Terima kasih atas doa tulus dan kasih sayang yang tak pernah padam',
  },
  valentine: {
    sceneId: 'valentine',
    layoutMode: 'corner-pin',
    motionVariant: 'float-zen',
    dividerStyle: 'dots',
    mascotSide: 'right',
    brandPos: 'top-right',
    bgCss: 'radial-gradient(ellipse at 70% 35%, #BE123C 0%, #6D0E2B 58%, #2E0412 100%)',
    accentPrimary: '#FECDD3',
    accentSecondary: '#FDE68A',
    textPrimary: '#FFF1F2',
    openingBadge: 'Hari Kasih Sayang',
    subtitleLine: 'Menebarkan kehangatan, apresiasi, dan kebaikan di setiap pengiriman',
  },
  nyepi: {
    sceneId: 'nyepi',
    layoutMode: 'centered-monument',
    motionVariant: 'float-zen',
    dividerStyle: 'none',
    mascotSide: 'left',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(180deg, #090920 0%, #1E1B4B 55%, #0F172A 100%)',
    accentPrimary: '#E0E7FF',
    accentSecondary: '#FDE68A',
    textPrimary: '#F8FAFC',
    openingBadge: 'Rahajeng Nyanggra Nyepi',
    subtitleLine: 'Keheningan membawa kejernihan pikiran, keseimbangan, dan kedamaian',
  },
  waisak: {
    sceneId: 'waisak',
    layoutMode: 'sky-upper',
    motionVariant: 'rise-horizon',
    dividerStyle: 'glow-arc',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(180deg, #271005 0%, #78350F 58%, #451A03 100%)',
    accentPrimary: '#FEF08A',
    accentSecondary: '#FDBA74',
    textPrimary: '#FFFBEB',
    openingBadge: 'Selamat Hari Raya Waisak',
    subtitleLine: 'Cahaya lentera kebijaksanaan menerangi kedamaian dan ketenteraman',
  },
  paskah: {
    sceneId: 'paskah',
    layoutMode: 'split-right',
    motionVariant: 'unfold-arch',
    dividerStyle: 'dots',
    mascotSide: 'left',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(145deg, #2E1065 0%, #5B21B6 48%, #1E3A8A 100%)',
    accentPrimary: '#FEF08A',
    accentSecondary: '#DDD6FE',
    textPrimary: '#FFFFFF',
    openingBadge: 'Selamat Hari Paskah',
    subtitleLine: 'Pembaruan harapan, sukacita, dan langkah baru yang penuh semangat',
  },
  jumatagung: {
    sceneId: 'jumatagung',
    layoutMode: 'editorial-frame',
    motionVariant: 'float-zen',
    dividerStyle: 'double-line',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(180deg, #09090B 0%, #2E1065 62%, #18181B 100%)',
    accentPrimary: '#E9D5FF',
    accentSecondary: '#FDE68A',
    textPrimary: '#F4F4F5',
    openingBadge: 'Memperingati Jumat Agung',
    subtitleLine: 'Hening mengenang kasih, ketulusan, dan pengorbanan yang agung',
    showEditorialBorder: true,
  },
  kenaikan: {
    sceneId: 'kenaikan',
    layoutMode: 'horizon-lower',
    motionVariant: 'rise-horizon',
    dividerStyle: 'glow-arc',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(180deg, #1E3A8A 0%, #0284C7 62%, #0C4A6E 100%)',
    accentPrimary: '#FEF08A',
    accentSecondary: '#BAE6FD',
    textPrimary: '#FFFFFF',
    openingBadge: 'Kenaikan Yesus Kristus',
    subtitleLine: 'Pandangan terang ke depan dalam iman, damai, dan pengharapan',
  },
  darmasamudra: {
    sceneId: 'darmasamudra',
    layoutMode: 'horizon-lower',
    motionVariant: 'wave-glide',
    dividerStyle: 'wave',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(180deg, #020617 0%, #0C4A6E 58%, #082F49 100%)',
    accentPrimary: '#38BDF8',
    accentSecondary: '#FDE68A',
    textPrimary: '#F0F9FF',
    openingBadge: 'Hari Dharma Samudera',
    subtitleLine: 'Menjaga semangat bahari dan kelancaran koneksi laut Nusantara',
  },
  tni: {
    sceneId: 'tni',
    layoutMode: 'split-left',
    motionVariant: 'slide-left',
    dividerStyle: 'chevron',
    mascotSide: 'right',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(145deg, #052E16 0%, #14532D 45%, #1E293B 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#4ADE80',
    textPrimary: '#FFFFFF',
    openingBadge: 'Dirgahayu TNI',
    subtitleLine: 'Disiplin, tangguh, dan sigap dalam menjaga keutuhan negeri',
  },
  veteran: {
    sceneId: 'veteran',
    layoutMode: 'twin-pillar',
    motionVariant: 'editorial-wipe',
    dividerStyle: 'double-line',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #1C1917 0%, #57534E 55%, #451A03 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#D6D3D1',
    textPrimary: '#FAFAF9',
    openingBadge: 'Hari Veteran Nasional',
    subtitleLine: 'Menghormati jasa para pejuang melalui karya terbaik setiap hari',
  },
  kejaksaan: {
    sceneId: 'kejaksaan',
    layoutMode: 'editorial-frame',
    motionVariant: 'unfold-arch',
    dividerStyle: 'vertical-spine',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(160deg, #1C1917 0%, #14532D 52%, #052E16 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#86EFAC',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Bhakti Adhyaksa',
    subtitleLine: 'Menjunjung keadilan, transparansi, dan ketertiban administrasi',
    showEditorialBorder: true,
  },
  pahlawan: {
    sceneId: 'pahlawan',
    layoutMode: 'diagonal-slash',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'chevron',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(135deg, #1C1917 0%, #7C2D12 52%, #7F1D1D 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#FB923C',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Pahlawan Nasional',
    subtitleLine: 'Meneruskan kobaran semangat juang dengan integritas dan dedikasi',
    showDiagonal: true,
  },
  sumpahpemuda: {
    sceneId: 'sumpahpemuda',
    layoutMode: 'diagonal-slash',
    motionVariant: 'slide-left',
    dividerStyle: 'dash-track',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(120deg, #7F1D1D 0%, #1E293B 54%, #0F172A 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#F87171',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Sumpah Pemuda',
    subtitleLine: 'Satu semangat, satu kolaborasi, melaju bersama memajukan bangsa',
    showDiagonal: true,
  },
  pramuka: {
    sceneId: 'pramuka',
    layoutMode: 'split-left',
    motionVariant: 'slide-left',
    dividerStyle: 'brackets',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #271507 0%, #5C3317 55%, #1E293B 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FEF3C7',
    openingBadge: 'Hari Pramuka',
    subtitleLine: 'Satyaku kudarmakan, tangguh dan terampil di setiap medan layanan',
  },
  guru: {
    sceneId: 'guru',
    layoutMode: 'editorial-frame',
    motionVariant: 'editorial-wipe',
    dividerStyle: 'double-line',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(145deg, #0F172A 0%, #1E3A8A 58%, #0F766E 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#7DD3FC',
    textPrimary: '#FFFFFF',
    openingBadge: 'Selamat Hari Guru Nasional',
    subtitleLine: 'Ilmu yang tulus menerangi jalan kemajuan setiap generasi',
    showEditorialBorder: true,
  },
  buku: {
    sceneId: 'buku',
    layoutMode: 'editorial-frame',
    motionVariant: 'editorial-wipe',
    dividerStyle: 'vertical-spine',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(150deg, #1E1B4B 0%, #312E81 55%, #4C1D95 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#C4B5FD',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Buku Nasional',
    subtitleLine: 'Setiap catatan rapi adalah jendela pengetahuan dan ketelitian',
    showEditorialBorder: true,
  },
  pers: {
    sceneId: 'pers',
    layoutMode: 'corner-pin',
    motionVariant: 'editorial-wipe',
    dividerStyle: 'brackets',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #0F172A 0%, #334155 58%, #18181B 100%)',
    accentPrimary: '#FBBF24',
    accentSecondary: '#E2E8F0',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Pers Nasional',
    subtitleLine: 'Kebenaran data, akurasi laporan, dan informasi yang terpercaya',
    showEditorialBorder: true,
  },
  tritura: {
    sceneId: 'tritura',
    layoutMode: 'split-left',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'vertical-spine',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(135deg, #18181B 0%, #7F1D1D 58%, #450A0A 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FFFFFF',
    openingBadge: 'Peringatan Tritura',
    subtitleLine: 'Menjaga semangat aspirasi dan integritas dalam melayani masyarakat',
  },
  batik: {
    sceneId: 'batik',
    layoutMode: 'editorial-frame',
    motionVariant: 'unfold-arch',
    dividerStyle: 'diamond',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(145deg, #1C0D05 0%, #5C280E 54%, #111827 100%)',
    accentPrimary: '#F59E0B',
    accentSecondary: '#FDE68A',
    textPrimary: '#FEF3C7',
    openingBadge: 'Hari Batik Nasional',
    subtitleLine: 'Merawat warisan budaya Nusantara dengan bangga di setiap langkah',
    showEditorialBorder: true,
  },
  kartini: {
    sceneId: 'kartini',
    layoutMode: 'split-right',
    motionVariant: 'float-zen',
    dividerStyle: 'glow-arc',
    mascotSide: 'left',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #2E1065 0%, #78350F 54%, #451A03 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#F0ABFC',
    textPrimary: '#FFFBEB',
    openingBadge: 'Selamat Hari Kartini',
    subtitleLine: 'Habis gelap terbitlah terang · Inspirasi kesetaraan dan karya nyata',
  },
  dokter: {
    sceneId: 'dokter',
    layoutMode: 'split-left',
    motionVariant: 'pulse-beat',
    dividerStyle: 'pulse-ecg',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #083344 0%, #0E7490 56%, #042F2E 100%)',
    accentPrimary: '#67E8F9',
    accentSecondary: '#FFFFFF',
    textPrimary: '#ECFEFF',
    openingBadge: 'Hari Dokter Nasional',
    subtitleLine: 'Dedikasi tulus menjaga kesehatan dan keselamatan sesama',
  },
  bidan: {
    sceneId: 'bidan',
    layoutMode: 'corner-pin',
    motionVariant: 'float-zen',
    dividerStyle: 'dots',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #064E3B 0%, #0F766E 50%, #831843 100%)',
    accentPrimary: '#FBCFE8',
    accentSecondary: '#99F6E4',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Bidan Nasional',
    subtitleLine: 'Pendampingan hangat dan penuh kepedulian di setiap awal kehidupan',
  },
  pmi: {
    sceneId: 'pmi',
    layoutMode: 'radial-burst',
    motionVariant: 'pulse-beat',
    dividerStyle: 'pulse-ecg',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #450A0A 0%, #991B1B 52%, #1E293B 100%)',
    accentPrimary: '#FFFFFF',
    accentSecondary: '#FCA5A5',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Palang Merah',
    subtitleLine: 'Kemanusiaan dan solidaritas hadir cepat untuk siapa saja',
  },
  gizi: {
    sceneId: 'gizi',
    layoutMode: 'split-right',
    motionVariant: 'rise-horizon',
    dividerStyle: 'dots',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(145deg, #064E3B 0%, #15803D 58%, #365314 100%)',
    accentPrimary: '#BEF264',
    accentSecondary: '#FEF08A',
    textPrimary: '#F7FEE7',
    openingBadge: 'Hari Gizi Nasional',
    subtitleLine: 'Gaya hidup sehat dan energi positif mengawali hari produktif',
  },
  tani: {
    sceneId: 'tani',
    layoutMode: 'horizon-lower',
    motionVariant: 'rise-horizon',
    dividerStyle: 'wave',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(180deg, #1A2E05 0%, #3F6212 52%, #78350F 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#BEF264',
    textPrimary: '#FEFCE8',
    openingBadge: 'Hari Tani Nasional',
    subtitleLine: 'Menghargai ketekunan yang menumbuhkan pangan dan kesejahteraan',
  },
  buruh: {
    sceneId: 'buruh',
    layoutMode: 'split-left',
    motionVariant: 'slide-left',
    dividerStyle: 'dash-track',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #18181B 0%, #334155 54%, #78350F 100%)',
    accentPrimary: '#FBBF24',
    accentSecondary: '#94A3B8',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Buruh Internasional',
    subtitleLine: 'Mengapresiasi kerja keras yang menggerakkan roda ekonomi bangsa',
  },
  pekerja: {
    sceneId: 'pekerja',
    layoutMode: 'corner-pin',
    motionVariant: 'slide-right',
    dividerStyle: 'brackets',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 56%, #1E293B 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#93C5FD',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Pekerja Indonesia',
    subtitleLine: 'Profesionalisme, sinergi, dan ketelitian dalam setiap proses kerja',
  },
  pasarmodal: {
    sceneId: 'pasarmodal',
    layoutMode: 'split-left',
    motionVariant: 'pulse-beat',
    dividerStyle: 'pulse-ecg',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #020617 0%, #064E3B 54%, #0F172A 100%)',
    accentPrimary: '#34D399',
    accentSecondary: '#FDE047',
    textPrimary: '#FFFFFF',
    openingBadge: 'Hari Pasar Modal',
    subtitleLine: 'Membangun transparansi dan pertumbuhan keuangan yang berkelanjutan',
  },
  keluarga: {
    sceneId: 'keluarga',
    layoutMode: 'centered-monument',
    motionVariant: 'float-zen',
    dividerStyle: 'dots',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(155deg, #451A03 0%, #9A3412 56%, #1E293B 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#FDBA74',
    textPrimary: '#FFFBEB',
    openingBadge: 'Hari Keluarga Nasional',
    subtitleLine: 'Kehangatan keluarga adalah sumber kekuatan dan semangat bekerja',
  },
  lansia: {
    sceneId: 'lansia',
    layoutMode: 'editorial-frame',
    motionVariant: 'float-zen',
    dividerStyle: 'double-line',
    mascotSide: 'left',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(150deg, #1C1917 0%, #44403C 52%, #713F12 100%)',
    accentPrimary: '#FDE68A',
    accentSecondary: '#E7E5E4',
    textPrimary: '#FAFAF9',
    openingBadge: 'Hari Lanjut Usia',
    subtitleLine: 'Menghormati kebijaksanaan dan pengalaman yang menjadi teladan kita',
    showEditorialBorder: true,
  },
  /* --- 12 DISTINCT MONTHLY THEMES --- */
  jan_newstart: {
    sceneId: 'jan_newstart',
    layoutMode: 'horizon-lower',
    motionVariant: 'rise-horizon',
    dividerStyle: 'dash-track',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(165deg, #082F49 0%, #0369A1 54%, #0F172A 100%)',
    accentPrimary: '#7DD3FC',
    accentSecondary: '#FDE68A',
    textPrimary: '#FFFFFF',
    openingBadge: 'Januari · Awal Baru',
    subtitleLine: 'Menata target segar dan catatan kas rapi sejak hari pertama',
  },
  feb_connect: {
    sceneId: 'feb_connect',
    layoutMode: 'radial-burst',
    motionVariant: 'pulse-beat',
    dividerStyle: 'dots',
    mascotSide: 'left',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(145deg, #1E1B4B 0%, #4338CA 52%, #312E81 100%)',
    accentPrimary: '#C7D2FE',
    accentSecondary: '#F9A8D4',
    textPrimary: '#FFFFFF',
    openingBadge: 'Februari · Terhubung',
    subtitleLine: 'Merangkai kepercayaan dan koneksi solid antar cabang & pelanggan',
  },
  mar_nusantara: {
    sceneId: 'mar_nusantara',
    layoutMode: 'split-right',
    motionVariant: 'wave-glide',
    dividerStyle: 'wave',
    mascotSide: 'left',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(155deg, #042F2E 0%, #0D9488 56%, #0F172A 100%)',
    accentPrimary: '#5EEAD4',
    accentSecondary: '#FDE68A',
    textPrimary: '#FFFFFF',
    openingBadge: 'Maret · Nusantara',
    subtitleLine: 'Menghubungkan pulau demi pulau dengan ketepatan dan komitmen',
  },
  apr_pelosok: {
    sceneId: 'apr_pelosok',
    layoutMode: 'split-left',
    motionVariant: 'slide-left',
    dividerStyle: 'chevron',
    mascotSide: 'right',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(140deg, #052E16 0%, #15803D 55%, #064E3B 100%)',
    accentPrimary: '#A3E635',
    accentSecondary: '#FEF08A',
    textPrimary: '#FFFFFF',
    openingBadge: 'April · Menjangkau Pelosok',
    subtitleLine: 'Langkah mantap menembus jarak demi layanan pengiriman merata',
  },
  may_express: {
    sceneId: 'may_express',
    layoutMode: 'diagonal-slash',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'dash-track',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(125deg, #001B54 0%, #0040C0 58%, #0284C7 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#7DD3FC',
    textPrimary: '#FFFFFF',
    openingBadge: 'Mei · Laju Ekspres',
    subtitleLine: 'Cepat, akurat, dan terukur dalam setiap pencatatan transaksi',
    showDiagonal: true,
  },
  jun_midyear: {
    sceneId: 'jun_midyear',
    layoutMode: 'editorial-frame',
    motionVariant: 'editorial-wipe',
    dividerStyle: 'brackets',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(160deg, #0F172A 0%, #1E3A8A 55%, #1E1B4B 100%)',
    accentPrimary: '#93C5FD',
    accentSecondary: '#FDE68A',
    textPrimary: '#FFFFFF',
    openingBadge: 'Juni · Evaluasi Tengah Tahun',
    subtitleLine: 'Meninjau capaian dengan data presisi untuk paruh tahun gemilang',
    showEditorialBorder: true,
  },
  jul_maritime: {
    sceneId: 'jul_maritime',
    layoutMode: 'horizon-lower',
    motionVariant: 'wave-glide',
    dividerStyle: 'wave',
    mascotSide: 'left',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(180deg, #082F49 0%, #0284C7 56%, #0369A1 100%)',
    accentPrimary: '#BAE6FD',
    accentSecondary: '#FDE047',
    textPrimary: '#FFFFFF',
    openingBadge: 'Juli · Semangat Maritim',
    subtitleLine: 'Tangguh mengarungi dinamika layanan dan menjaga kelancaran arus kas',
  },
  aug_archipelago: {
    sceneId: 'aug_archipelago',
    layoutMode: 'curtain-reveal',
    motionVariant: 'diagonal-cut',
    dividerStyle: 'chevron',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(140deg, #450A0A 0%, #B91C1C 48%, #0F172A 100%)',
    accentPrimary: '#FFFFFF',
    accentSecondary: '#FDE047',
    textPrimary: '#FFFFFF',
    openingBadge: 'Agustus · Bulan Kemerdekaan',
    subtitleLine: 'Semangat persatuan dan dedikasi menyatu di Agen Utama Kota Palu',
    showCurtain: true,
  },
  sep_harvest: {
    sceneId: 'sep_harvest',
    layoutMode: 'corner-pin',
    motionVariant: 'float-zen',
    dividerStyle: 'double-line',
    mascotSide: 'right',
    brandPos: 'top-right',
    bgCss: 'linear-gradient(155deg, #431407 0%, #9A3412 56%, #451A03 100%)',
    accentPrimary: '#FCD34D',
    accentSecondary: '#FDBA74',
    textPrimary: '#FFFBEB',
    openingBadge: 'September · Hangat Berkarya',
    subtitleLine: 'Memetik hasil kerja konsisten dengan rasa syukur dan rapi',
  },
  oct_global: {
    sceneId: 'oct_global',
    layoutMode: 'radial-burst',
    motionVariant: 'zoom-burst',
    dividerStyle: 'glow-arc',
    mascotSide: 'left',
    brandPos: 'top-center',
    bgCss: 'radial-gradient(circle at 50% 44%, #1D4ED8 0%, #1E1B4B 54%, #020617 100%)',
    accentPrimary: '#38BDF8',
    accentSecondary: '#C4B5FD',
    textPrimary: '#FFFFFF',
    openingBadge: 'Oktober · Wawasan Global',
    subtitleLine: 'Terhubung melampaui batas dengan standar pelaporan kelas dunia',
  },
  nov_mountain: {
    sceneId: 'nov_mountain',
    layoutMode: 'twin-pillar',
    motionVariant: 'slide-right',
    dividerStyle: 'brackets',
    mascotSide: 'right',
    brandPos: 'top-left',
    bgCss: 'linear-gradient(170deg, #0F172A 0%, #334155 50%, #0F766E 100%)',
    accentPrimary: '#5EEAD4',
    accentSecondary: '#FDE68A',
    textPrimary: '#F8FAFC',
    openingBadge: 'November · Tangguh & Kokoh',
    subtitleLine: 'Mantap menapaki target akhir tahun dengan pembukuan tanpa celah',
  },
  dec_yearend: {
    sceneId: 'dec_yearend',
    layoutMode: 'sky-upper',
    motionVariant: 'zoom-burst',
    dividerStyle: 'star-rule',
    mascotSide: 'right',
    brandPos: 'top-center',
    bgCss: 'linear-gradient(160deg, #020617 0%, #1E1B4B 50%, #312E81 100%)',
    accentPrimary: '#FDE047',
    accentSecondary: '#93C5FD',
    textPrimary: '#FFFFFF',
    openingBadge: 'Desember · Kilas Balik',
    subtitleLine: 'Menutup tahun dengan laporan presisi dan apresiasi terbaik bagi tim',
  },
};

export function resolveWelcomeDirectorSpec(theme: HolidayTheme): WelcomeDirectorSpec {
  const idLower = (theme.id || '').toLowerCase();
  const titleLower = (theme.title || '').toLowerCase();
  const badgeLower = (theme.badgeText || '').toLowerCase();
  const chipLower = (theme.sidebarChip || '').toLowerCase();

  if (
    idLower.includes('nuzul') ||
    titleLower.includes('nuzulul') ||
    badgeLower.includes('nuzulul') ||
    chipLower.includes('nuzulul')
  ) {
    return SPECS.nuzulul_quran;
  }
  if (
    idLower.includes('ramadhan_awal') ||
    badgeLower.includes('awal ramadhan') ||
    chipLower.includes('awal ramadhan') ||
    /hari ke-[123]\b/.test(badgeLower)
  ) {
    return SPECS.ramadhan_awal;
  }
  if (theme.motif === 'ramadhan') {
    return SPECS.ramadhan_mid;
  }

  if (SPECS[idLower as WelcomeSceneId]) {
    return SPECS[idLower as WelcomeSceneId];
  }
  if (SPECS[theme.motif as WelcomeSceneId]) {
    return SPECS[theme.motif as WelcomeSceneId];
  }

  return SPECS.may_express;
}
