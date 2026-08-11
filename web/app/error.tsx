'use client';

/**
 * Beklenmedik bir hata olduğunda gösterilen ekran.
 *
 * Bu olmadan Next'in temasız varsayılan ekranı geliyordu — beyaz zemin,
 * sistem yazı tipi, gecenin ortasında. Sayfanın kendi dilinde bir hata
 * ekranı, olan biteni daha az korkutucu yapıyor.
 *
 * Hata metnini kullanıcıya GÖSTERMİYORUZ: içinde sunucudan gelen ayrıntı
 * olabiliyor ve kullanıcının yapabileceği bir şey değil. Geliştirici
 * konsolda görüyor.
 */
import { useEffect } from 'react';
import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SkyBackdrop } from '@/components/SkyBackdrop';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-night">
      <SkyBackdrop />
      <SiteHeader variant="back" sticky={false} />

      <main className="relative z-1 grid flex-1 place-items-center px-6 py-[100px] text-center">
        <div className="flex flex-col items-center gap-3">
          <h1
            className="m-0 font-serif font-light text-title"
            style={{ fontSize: 'clamp(30px,4vw,44px)', lineHeight: 1.15 }}
          >
            The sky went quiet
          </h1>
          <p className="m-0 max-w-[400px] text-sm leading-relaxed font-light text-muted">
            Something broke on our side. It is probably passing — try again, and if it keeps
            happening, write to us from the home page.
          </p>

          <div className="mt-3 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={reset}
              className="sg-btn px-6 py-3 text-[13px] leading-none"
            >
              Try again
            </button>
            <Link href="/" className="sg-btn-ghost px-6 py-3 text-[13px] leading-none">
              Go home
            </Link>
          </div>

          {/* Destek isterken bu kod işe yarıyor: sunucu günlüğündeki
              kaydı birebir eşleştiriyor. */}
          {error.digest && (
            <p className="mt-2 mb-0 text-xs leading-none font-light text-faint">
              Reference: {error.digest}
            </p>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
