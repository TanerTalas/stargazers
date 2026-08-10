/**
 * Sitedeki bütün ikonlar. Hepsi tek çizgi, 24'lük ızgara, `currentColor` —
 * renk her zaman kapsayıcıdan gelsin ki hover geçişleri tek yerde kalsın.
 */

type IconProps = { size?: number; className?: string };

/**
 * Sitenin logosu — favicon'daki işaretin aynısı (`app/icon.svg`).
 *
 * Favicon'da işaretin altında siyah yuvarlak bir zemin var; header'ın
 * zemini zaten koyu olduğu için burada yalnızca işaret kullanılıyor.
 *
 * Renkler paletten geliyor: büyük yıldız başlık rengi, küçüğü vurgu rengi.
 * Favicon'daki sabit değerlerin (#eef2fb, #8fb4ff) karşılığı zaten bunlar,
 * yani tema bir gün değişirse logo da onunla birlikte değişsin.
 */
export function LogoMark({ size = 22, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ display: 'block' }}
    >
      <path
        d="M24 3c1.6 12.6 7.8 18.8 20.4 21-12.6 2.2-18.8 8.4-20.4 21-1.6-12.6-7.8-18.8-20.4-21C15.8 21.8 22 15.6 24 3Z"
        fill="var(--color-title)"
      />
      <path
        d="M39.5 6.5c.5 3.9 2.4 5.8 6.3 6.5-3.9.7-5.8 2.6-6.3 6.5-.5-3.9-2.4-5.8-6.3-6.5 3.9-.7 5.8-2.6 6.3-6.5Z"
        fill="var(--color-accent)"
        opacity=".85"
      />
    </svg>
  );
}

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function MailIcon({ size = 16, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} {...stroke} className={className} aria-hidden="true">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

export function LinkedInIcon({ size = 14, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} {...stroke} className={className} aria-hidden="true">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

export function GitHubIcon({ size = 14, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} {...stroke} className={className} aria-hidden="true">
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.7A5.2 5.2 0 0 0 19.9 5a4.9 4.9 0 0 0-.1-3.6s-1.1-.3-3.7 1.4a12.6 12.6 0 0 0-6.6 0C6.9 1.1 5.8 1.4 5.8 1.4A4.9 4.9 0 0 0 5.7 5a5.2 5.2 0 0 0-1.4 3.6c0 5.2 3.2 6.4 6.2 6.7a3.4 3.4 0 0 0-.9 2.6V22" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      {...stroke}
      strokeWidth={1.8}
      className={className}
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </svg>
  );
}

export function GoogleIcon({ size = 15, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className} aria-hidden="true">
      <path d="M21.35 11.1H12v3.24h5.36c-.24 1.5-1.9 4.4-5.36 4.4a6.24 6.24 0 1 1 0-12.48c1.79 0 2.99.77 3.68 1.43l2.5-2.41A9.4 9.4 0 0 0 12 2.5a9.5 9.5 0 1 0 .12 19c5.48 0 9.1-3.85 9.1-9.28 0-.62-.06-1.1-.15-1.12z" />
    </svg>
  );
}

/** Boşluk üçgeni — "oynat" düğmelerinde. */
export function PlayGlyph({ size = 10, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        display: 'block',
        width: 0,
        height: 0,
        borderLeft: `${size}px solid currentColor`,
        borderTop: `${size * 0.6}px solid transparent`,
        borderBottom: `${size * 0.6}px solid transparent`,
      }}
    />
  );
}

/**
 * Hesap çizimi. Herkeste aynı, değiştirilemez; kullanıcı fotoğrafı yok.
 * `compact` header'daki 28px rozet için: yalnızca yüz görünsün diye
 * viewBox kırpılıyor, alt gövde ve yıldızlar dışarıda kalıyor.
 */
export function ProfileGlyph({
  size = 132,
  compact = false,
  className,
}: {
  size?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox={compact ? '30 14 60 62' : '0 0 120 120'}
      width={size}
      height={size}
      fill="none"
      stroke="var(--color-accent)"
      strokeWidth={compact ? 2.6 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={compact ? 'true' : undefined}
      aria-label={compact ? undefined : 'Profile illustration'}
      style={{ display: 'block' }}
    >
      <circle cx="60" cy="44" r="26" />
      <path d="M36 36c6-14 20-20 24-8 3-8 20-10 24 8" />
      <circle cx="50" cy="47" r={compact ? 2.8 : 2.6} fill="var(--color-accent)" stroke="none" />
      <circle cx="70" cy="47" r={compact ? 2.8 : 2.6} fill="var(--color-accent)" stroke="none" />
      <path d="M55 56a5 5 0 0 0 10 0" />
      {!compact && (
        <>
          <path d="M41 52a4 4 0 0 0 4 4M79 52a4 4 0 0 1-4 4" opacity=".5" />
          <path d="M60 70v6" />
          <path d="M38 100c0-13 10-24 22-24s22 11 22 24" />
          <path d="M38 100h44" />
          <path d="M92 26l1.6 4.4 4.4 1.6-4.4 1.6L92 38l-1.6-4.4L86 32l4.4-1.6z" opacity=".85" />
          <path d="M25 62l1 2.8 2.8 1-2.8 1L25 70l-1-2.8-2.8-1 2.8-1z" opacity=".6" />
        </>
      )}
    </svg>
  );
}
