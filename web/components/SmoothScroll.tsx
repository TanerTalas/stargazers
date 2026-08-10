'use client';

/**
 * Lenis ile yumuşatılmış scroll.
 *
 * Lenis tekerlek olayını yakalayıp scroll konumunu kendi eğrisiyle sürüyor.
 * NATIVE scroll'u kullanıyor (transform değil), bu yüzden `position: sticky`
 * olan header ve `position: fixed` olan yıldız arka planı olduğu gibi
 * çalışmaya devam ediyor — bu proje için önemli, çünkü ikisi de her sayfada
 * var.
 *
 * Üç yerde bilerek devre dışı:
 *
 *  - **`prefers-reduced-motion`** açıksa hiç kurulmuyor. Yumuşatılmış scroll,
 *    hareket duyarlılığı olan biri için sayfayı kullanılmaz hâle getirebilir;
 *    sitenin geri kalanı da bu tercihe zaten uyuyor (globals.css).
 *  - **Paylaşılan animasyon sayfasında** (`/a/...`) scroll diye bir şey yok;
 *    sayfa tamamen `fixed`. Orada Lenis'i kurmak boşuna.
 *  - **Overlay açıkken** durduruluyor (`useScrollLock`), yoksa arkadaki
 *    sayfa overlay'in altından kayıyor.
 */
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';

/**
 * Scroll'u geçici olarak kilitlemek isteyenlere verilen tutamak.
 *
 * Lenis örneğinin kendisi değil: örnek ancak mount'tan sonra kurulabiliyor
 * ve onu state'e koymak her kurulumda fazladan bir render turu demek. Bu
 * nesne ilk render'dan itibaren sabit, çağrılar içeride o anki örneğe
 * yönleniyor. Lenis kapalıyken (reduced motion, /a/ sayfası) çağrılar
 * sessizce hiçbir şey yapmıyor.
 */
export type ScrollLock = { stop: () => void; start: () => void };

const ScrollLockContext = createContext<ScrollLock | null>(null);

export function useScrollLock(): ScrollLock | null {
  return useContext(ScrollLockContext);
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const instance = useRef<Lenis | null>(null);
  const pathname = usePathname();

  // Paylaşılan animasyon sayfası tamamen fixed; scroll edilecek bir şey yok.
  const enabled = !pathname.startsWith('/a/');

  const controls = useMemo<ScrollLock>(
    () => ({
      stop: () => instance.current?.stop(),
      start: () => instance.current?.start(),
    }),
    [],
  );

  useEffect(() => {
    if (!enabled) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      // Scroll'un ağırlığı buradan ayarlanıyor: hedefe oturması ne kadar
      // sürüyor. Büyüdükçe daha çok süzülüyor, küçüldükçe native scroll'a
      // yaklaşıyor. 1.1 hızlı geliyordu.
      //
      // Bunu büyütmek MESAFEYİ değiştirmiyor, yalnızca oturma süresini —
      // tekerleğin bir tıkında gidilen yol için `wheelMultiplier` var
      // (varsayılan 1). Onu düşürmek "ağır" yerine "hantal" hissettiriyor,
      // o yüzden ona dokunulmadı.
      duration: 1.6,
      // Sonu yavaşlayan üstel eğri — Lenis'in kendi önerdiği varsayılan.
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      // Dokunmatikte yumuşatma YOK: parmakla kaydırmada işletim sisteminin
      // kendi ivmesi zaten var, üstüne binince gecikmeli ve kaygan duruyor.
      syncTouch: false,
    });

    instance.current = lenis;

    let raf = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      instance.current = null;
    };
  }, [enabled]);

  // Sayfa değişince başa dön. Lenis kendi hedefini tuttuğu için, App
  // Router'ın yaptığı `window.scrollTo` ile arasında kalıp yeni sayfayı
  // ortasından açabiliyor.
  useEffect(() => {
    instance.current?.scrollTo(0, { immediate: true });
  }, [pathname]);

  return <ScrollLockContext.Provider value={controls}>{children}</ScrollLockContext.Provider>;
}
