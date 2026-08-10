'use client';

/** Veri katmanını React'e bağlayan küçük kancalar. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import type { Animation, User } from './store';
import { getAnimations, getUser, subscribe } from './store';

/**
 * İstemcide mi çalışıyoruz?
 *
 * Sunucu HTML'i her zaman "giriş yapılmamış" halini üretiyor. Oturumu bu
 * bayrak olmadan çizersek sunucu ve istemci çıktısı uyuşmaz (hydration
 * hatası), ya da bir an yanlış hâli gösterip düzeltiriz. Header bu yüzden
 * `ready` olana kadar iki taraftan hiçbirini göstermiyor.
 */
function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** O anki kullanıcı. */
export function useSession(): { user: User | null; ready: boolean } {
  const user = useSyncExternalStore(subscribe, getUser, () => null);
  return { user, ready: useMounted() };
}

/**
 * Giriş zorunlu sayfalar (Account, Create) için: oturum yoksa giriş
 * ekranına yollar. Supabase gelince bu iş middleware'e taşınacak ve
 * korumalı sayfa hiç render edilmeden sunucuda yönlendirilecek.
 */
export function useRequireUser(): { user: User | null; ready: boolean } {
  const { user, ready } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace('/sign-in');
  }, [ready, user, router]);

  return { user, ready };
}

/** Sunucu anlık görüntüsü de sabit kimlikte olmalı; her çağrıda yeni bir
    dizi döndürmek hydration sırasında sonsuz render'a yol açıyor. */
const NO_ANIMS: Animation[] = [];

/** Kullanıcının animasyonları; ekleme ve silmede kendini tazeler. */
export function useAnimations(): { anims: Animation[]; ready: boolean } {
  const anims = useSyncExternalStore(subscribe, getAnimations, () => NO_ANIMS);
  return { anims, ready: useMounted() };
}

/**
 * "Copy" → "Copied" → tekrar "Copy" davranışı.
 * Aynı kalıp Account sayfasında iki ayrı yerde kullanılıyor.
 */
export function useCopy(resetAfter = 1600): { copied: boolean; copy: (text: string) => void } {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), resetAfter);
    return () => clearTimeout(id);
  }, [copied, resetAfter]);

  const copy = useCallback((text: string) => {
    // Panoya yazma izni reddedilebilir (http üzerinden, ya da kullanıcı
    // engellerse). O durumda buton "Copied" demesin, yoksa kopyalanmadığı
    // halde kopyalandı sanılıyor.
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  }, []);

  return { copied, copy };
}
