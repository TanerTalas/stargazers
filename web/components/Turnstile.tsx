'use client';

/**
 * Cloudflare Turnstile — bot koruması.
 *
 * Hız sınırı aynı IP'den gelen seli kesiyor ama dağıtık bir botneti
 * kesmiyor; bu widget onun için. Kullanıcı çoğu zaman hiçbir şey yapmıyor,
 * Cloudflare arka planda karar veriyor.
 *
 * Site anahtarı tanımlı değilse bileşen hiçbir şey çizmiyor ve token
 * olarak null bildiriyor. Böylece depoyu klonlayan biri Turnstile
 * kurmadan da siteyi çalıştırabiliyor; sunucu tarafı da aynı şekilde
 * anahtar yoksa doğrulamayı atlıyor (bkz. lib/turnstile.ts).
 */
import { useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Script'i bir kez yükler; aynı sayfada birden fazla widget olabilir. */
let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = SCRIPT_SRC;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('Turnstile yüklenemedi'));
    document.head.appendChild(el);
  });

  return scriptPromise;
}

export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  // Callback her render'da yeni gelebilir; widget'ı bir kez kurup güncel
  // fonksiyonu ref üstünden çağırıyoruz. Yazma işi render'da değil,
  // render'dan sonra çalışan bir effect'te.
  const report = useRef(onToken);
  useEffect(() => {
    report.current = onToken;
  });

  useEffect(() => {
    if (!SITE_KEY) return;
    const el = holder.current;
    if (!el) return;

    let widgetId: string | null = null;
    let cancelled = false;

    loadScript()
      .then(() => {
        if (cancelled || !window.turnstile || !el) return;
        widgetId = window.turnstile.render(el, {
          sitekey: SITE_KEY,
          theme: 'dark',
          callback: (token) => report.current(token),
          // Token'ın ömrü var; dolduğunda formu geçersiz say.
          'expired-callback': () => report.current(null),
          'error-callback': () => report.current(null),
        });
      })
      .catch(() => {
        // Cloudflare'a ulaşılamadı. Kullanıcıyı formdan mahrum bırakmak
        // yerine token'sız bırakıyoruz; kararı sunucu veriyor.
        report.current(null);
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, []);

  if (!SITE_KEY) return null;
  return <div ref={holder} className="min-h-[65px]" />;
}

/** Turnstile yapılandırılmış mı? Form gönderimini buna göre kilitliyoruz. */
export const turnstileEnabled = Boolean(SITE_KEY);
