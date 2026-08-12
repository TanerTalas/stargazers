'use client';

/**
 * Kaydırdıkça beliren bölüm.
 *
 * Eleman ekrana girdiğinde saydamlığı ve konumu yerine oturuyor. Hangi
 * yönden geleceği `from` ile, mobilde farklı davranması gerekiyorsa
 * `fromMobile` ile veriliyor — yön kararı CSS'te, `matchMedia` ile
 * uğraşmadan (bkz. globals.css → `.sg-reveal`).
 *
 * Gözlemci elemanı BİR KEZ açıyor ve kendini bırakıyor: yukarı kaydırınca
 * tekrar kaybolup gelmesi, sayfayı gezinirken yorucu oluyor.
 *
 * `prefers-reduced-motion` açıksa hiç gizlenmiyor; JS çalışmazsa da
 * içerik görünür kalıyor (layout.tsx'teki noscript kuralı).
 */
import { useEffect, useRef, type ReactNode } from 'react';

type Direction = 'bottom' | 'left' | 'right';

export function Reveal({
  children,
  from = 'bottom',
  fromMobile,
  delay = 0,
  className,
}: {
  children: ReactNode;
  from?: Direction;
  /** Dar ekranda farklı bir yön gerekiyorsa. */
  fromMobile?: Direction;
  /** Saniye cinsinden gecikme — kartları sırayla getirmek için. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Hareket azaltma tercihi varsa animasyon hiç kurulmuyor.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.dataset.shown = 'true';
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          el.dataset.shown = 'true';
          observer.disconnect();
        }
      },
      {
        // Eleman ekranın altından biraz girdiğinde başlasın; tam kenarda
        // tetiklenince hareket gözden kaçıyor.
        rootMargin: '0px 0px -12% 0px',
        threshold: 0.01,
      },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`sg-reveal ${className ?? ''}`}
      data-from={from}
      data-from-mobile={fromMobile}
      style={delay ? { transitionDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}
