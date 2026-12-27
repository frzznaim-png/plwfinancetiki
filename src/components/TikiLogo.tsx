interface TikiLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export function TikiLogo({
  variant = 'light',
  size = 'md',
  showSubtitle = false,
}: TikiLogoProps) {
  const isDark = variant === 'dark';

  // Exact crop frame to show the full TiKi globe + airplane + wordmark
  // cleanly without excessive top/bottom whitespace from the square source image.
  const frameClass =
    size === 'sm'
      ? 'h-6 w-[108px]'
      : size === 'lg'
        ? 'h-10 w-[180px]'
        : 'h-8 w-[142px]';

  const imgEl = (
    <div className={`${frameClass} overflow-hidden shrink-0 flex items-center justify-center`}>
      <img
        src="/assets/aistudio/image_b0f2eab0.png"
        alt="Logo TIKI"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center select-none pointer-events-none"
      />
    </div>
  );

  return (
    <div className="inline-flex items-center gap-3 select-none shrink-0">
      {isDark ? (
        <div className="bg-white rounded-lg px-2.5 py-1.5 shadow-sm inline-flex items-center justify-center shrink-0">
          {imgEl}
        </div>
      ) : (
        <div className="inline-flex items-center justify-center shrink-0">
          {imgEl}
        </div>
      )}

      {showSubtitle && (
        <div
          className={`flex flex-col leading-tight border-l pl-3 ${
            isDark ? 'border-white/30' : 'border-slate-300/80'
          }`}
        >
          <span
            className={`text-[11px] font-bold tracking-[0.04em] whitespace-nowrap ${
              isDark ? 'text-white/95' : 'text-[#002B7F]'
            }`}
          >
            PT. TIKI IRHANA BERKAH
          </span>
          <span
            className={`text-[10px] font-medium whitespace-nowrap ${
              isDark ? 'text-blue-200' : 'text-slate-500'
            }`}
          >
            #PaketmuDuniaku
          </span>
        </div>
      )}
    </div>
  );
}
