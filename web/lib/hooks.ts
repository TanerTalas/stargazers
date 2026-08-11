'use client';

/**
 * Veri katmanını React'e bağlayan küçük kancalar.
 *
 * Okumalar artık ağdan geliyor (eskiden localStorage'dan senkron
 * okunuyordu), o yüzden hepsi "yükleniyor" durumunu taşıyor. Ekranların
 * gördüğü sözleşme aynı kaldı — `{ user, ready }` ve `{ anims, ready }` —
 * böylece Account, Create ve header'a dokunmak gerekmedi.
 */
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Animation, User } from './store';
import { listAnimations, getUser, subscribe } from './store';

/**
 * O anki kullanıcı.
 *
 * `ready` ilk okuma bitene kadar false. Sunucu HTML'i her zaman "giriş
 * yapılmamış" halini üretiyor; oturumu ready olmadan çizersek sunucu ve
 * istemci çıktısı uyuşmuyor. Header bu yüzden ready olana kadar iki
 * taraftan hiçbirini göstermiyor.
 */
export function useSession(): { user: User | null; ready: boolean } {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });

  useEffect(() => {
    let alive = true;

    const load = () => {
      getUser()
        .then((user) => {
          if (alive) setState({ user, ready: true });
        })
        .catch(() => {
          if (alive) setState({ user: null, ready: true });
        });
    };

    load();
    const unsubscribe = subscribe(load);

    return () => {
      // Bileşen gittikten sonra dönen cevap state'e yazmasın.
      alive = false;
      unsubscribe();
    };
  }, []);

  return state;
}

/**
 * Giriş zorunlu sayfalar için son çare.
 *
 * Asıl koruma middleware'de: giriş yapmamış biri /account ve /create'e
 * hiç ulaşamıyor, sunucuda yönlendiriliyor. Buradaki kontrol, oturum
 * sayfa açıkken düşerse (jeton süresi, başka sekmede çıkış) devreye
 * giriyor.
 */
export function useRequireUser(): { user: User | null; ready: boolean } {
  const { user, ready } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace('/sign-in');
  }, [ready, user, router]);

  return { user, ready };
}

/** Kullanıcının animasyonları; ekleme ve silmede kendini tazeler. */
export function useAnimations(): { anims: Animation[]; ready: boolean } {
  const [state, setState] = useState<{ anims: Animation[]; ready: boolean }>({
    anims: [],
    ready: false,
  });

  useEffect(() => {
    let alive = true;

    const load = () => {
      listAnimations()
        .then((anims) => {
          if (alive) setState({ anims, ready: true });
        })
        .catch(() => {
          // Giriş yapılmamışsa RLS boş döndürür; hata durumunda da
          // ekranı boş listeyle açık tutmak, kırık bir sayfadan iyi.
          if (alive) setState({ anims: [], ready: true });
        });
    };

    load();
    const unsubscribe = subscribe(load);

    return () => {
      // Bileşen gittikten sonra dönen cevap state'e yazmasın.
      alive = false;
      unsubscribe();
    };
  }, []);

  return state;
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
