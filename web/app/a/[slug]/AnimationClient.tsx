'use client';

/**
 * Paylaşılan linkin açtığı ekran.
 *
 * Sayfada scroll yok, kontrol yok, header yok — link tıklanınca yalnızca
 * sahne var. Intro bittikten sonra yazı sahnenin üstünde kelime kelime
 * beliriyor, ardından imza.
 *
 * Veri şu an tarayıcıda (localStorage) durduğu için mesaj yalnızca onu
 * oluşturan tarayıcıda bulunuyor. Supabase geldiğinde bu bileşenin aldığı
 * `animation` prop'u sunucudan dolacak ve bulunamama hâli sunucuda
 * `notFound()` ile karşılanacak — buradaki "link bulunamadı" ekranı o zaman
 * yalnızca gerçekten silinmiş linkler için kalır.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SceneStage } from '@/components/SceneStage';
import { getAnimationBySlug } from '@/lib/store';

/** Paylaşılan sayfanın ihtiyacı olan her şey. Sahibi, kimliği ve tarihi
    veritabanından hiç çıkmıyor — `animation_by_slug` yalnızca bu ikisini
    döndürüyor. */
type SharedAnimation = { msgs: string[]; sig: string };

export function AnimationClient({ slug }: { slug: string }) {
  const [anim, setAnim] = useState<SharedAnimation | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getAnimationBySlug(slug)
      .then((a) => {
        setAnim(a);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [slug]);

  if (!ready) {
    return <div className="fixed inset-0 bg-black" />;
  }

  if (!anim) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-night px-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <h1 className="m-0 font-serif text-[32px] leading-tight font-light text-title">
            This link has gone dark
          </h1>
          <p className="m-0 max-w-[380px] text-sm leading-relaxed font-light text-muted">
            The animation behind it was deleted, or the address is not quite right.
          </p>
          <Link
            href="/"
            className="sg-btn-ghost mt-2 px-6 py-3 text-[13px] leading-none"
          >
            Go to Stargazers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      <SceneStage msgs={anim.msgs} sig={anim.sig} size="full" />
    </div>
  );
}
