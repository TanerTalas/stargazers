'use client';

/**
 * Account — çizim, username ve animasyon linkleri.
 *
 * Link üretildikten sonra buraya `?created=<slug>` ile dönülüyor ve link
 * bir overlay'de gösteriliyor. Overlay'i Create ekranında göstermek yerine
 * buraya taşımanın sebebi: kullanıcı "tamam" dedikten sonra zaten olması
 * gereken yerde, listenin başında duruyor.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAnimations, useCopy, useRequireUser } from '@/lib/hooks';
import { deleteAnimation, shareUrl, type Animation } from '@/lib/store';
import { MAX_ANIMATIONS } from '@/lib/site';
import { ProfileGlyph } from '@/components/icons';
import { CloseButton, Overlay } from '@/components/Overlay';

/** Listede gösterilecek kısa özet: bloklar birleştirilir, uzunsa kırpılır. */
function summarize(anim: Animation): string {
  const text = anim.msgs.filter(Boolean).join(' · ');
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function AnimationRow({ anim, onDelete }: { anim: Animation; onDelete: () => void }) {
  const { copied, copy } = useCopy();
  const url = shareUrl(anim.slug);

  return (
    <div className="sg-card flex flex-col gap-3 rounded-[14px] px-[18px] py-4">
      <p
        className="m-0 font-serif text-[17px] leading-normal font-light text-title"
        style={{ textWrap: 'pretty' }}
      >
        {summarize(anim)}
      </p>

      <div className="flex items-stretch gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] border border-[rgb(180_203_255/.16)] bg-white/[.045] py-[5px] pr-3 pl-[5px]">
          <button
            type="button"
            onClick={() => copy(url)}
            className="flex-none cursor-pointer rounded-[7px] border border-accent/25 bg-accent/15 px-3.5 py-2 text-xs leading-none whitespace-nowrap text-text transition-colors hover:border-accent/60 hover:bg-accent/30"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <Link
            href={`/a/${anim.slug}`}
            title={url}
            className="min-w-0 flex-1 overflow-hidden text-xs leading-snug font-light overflow-ellipsis whitespace-nowrap text-accent-hi transition-colors hover:text-title"
          >
            {url.replace(/^https?:\/\//, '')}
          </Link>
        </div>

        <div className="flex flex-none flex-col gap-1.5">
          <Link
            href={`/create?id=${anim.id}`}
            className="rounded-lg border border-[rgb(180_203_255/.15)] bg-white/[.04] px-3.5 py-[7px] text-center text-xs leading-none text-text transition-colors hover:border-accent/40 hover:bg-accent/20 hover:text-text"
          >
            Edit
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="cursor-pointer rounded-lg border border-[rgb(180_203_255/.15)] bg-white/[.04] px-3.5 py-[7px] text-xs leading-none whitespace-nowrap text-danger transition-colors hover:border-[rgb(224_140_158/.42)] hover:bg-[rgb(224_140_158/.16)] hover:text-danger-hi"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Silme onayı.
 *
 * Silmek geri alınamıyor ve asıl bedeli kullanıcının kendi hesabında
 * değil, linki paylaştığı kişide: o link bir daha açılmıyor. Metin bunu
 * açıkça söylüyor, çünkü "emin misin?" tek başına neyin kaybolduğunu
 * anlatmıyor.
 */
function ConfirmDeleteOverlay({
  anim,
  busy,
  onCancel,
  onConfirm,
}: {
  anim: Animation;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Overlay onClose={onCancel} labelledBy="confirm-delete-title">
      <div
        className="relative w-[min(440px,100%)] rounded-[18px] border border-white/10 bg-ink px-8 pt-9 pb-8"
        style={{ boxShadow: '0 40px 120px rgba(0,0,0,.7)', animation: 'sg-rise .35s ease' }}
      >
        <h2
          id="confirm-delete-title"
          className="m-0 font-serif text-[26px] leading-tight font-light text-title"
        >
          Delete this animation?
        </h2>

        <p className="mt-3 mb-0 text-sm leading-relaxed font-light text-muted">
          The link stops working for everyone you sent it to, and the words go with it. This cannot
          be undone.
        </p>

        <p
          className="mt-4 mb-0 rounded-[10px] border border-white/[.08] bg-white/[.03] px-3.5 py-3 font-serif text-[15px] leading-normal font-light text-muted-2"
          style={{ textWrap: 'pretty' }}
        >
          {summarize(anim)}
        </p>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="sg-btn-ghost px-5 py-2.5 text-[13px] leading-none"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="cursor-pointer rounded-full border border-[rgb(224_140_158/.45)] bg-[rgb(224_140_158/.14)] px-5 py-2.5 text-[13px] leading-none tracking-[.6px] whitespace-nowrap text-danger-hi transition-colors hover:border-[rgb(224_140_158/.7)] hover:bg-[rgb(224_140_158/.26)] disabled:cursor-default disabled:opacity-60"
          >
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function NewLinkOverlay({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { copied, copy } = useCopy();
  const url = shareUrl(slug);

  return (
    <Overlay onClose={onClose} labelledBy="new-link-title">
      <div
        className="relative w-[min(480px,100%)] rounded-[18px] border border-white/10 bg-ink px-8 pt-[38px] pb-8"
        style={{ boxShadow: '0 40px 120px rgba(0,0,0,.7)', animation: 'sg-rise .35s ease' }}
      >
        <CloseButton onClick={onClose} className="!h-[30px] !w-[30px] !bg-white/[.05]" />

        <div className="flex flex-col items-center gap-2.5 text-center">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-accent/40 text-accent">
            ✓
          </span>
          <h2
            id="new-link-title"
            className="m-0 mt-1.5 font-serif text-[27px] leading-tight font-light text-title"
          >
            Your link is ready
          </h2>
          <p className="m-0 text-sm leading-relaxed font-light text-muted">
            Anyone with this link can watch it. Nothing to install.
          </p>
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-xl border border-white/[.12] bg-white/[.03] py-1.5 pr-1.5 pl-3.5">
          <span className="flex-1 text-xs leading-snug font-light break-all text-muted-2">
            {url.replace(/^https?:\/\//, '')}
          </span>
          <button
            type="button"
            onClick={() => copy(url)}
            className="sg-btn flex-none rounded-lg px-4 py-2.5 text-xs leading-none"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <Link
          href={`/a/${slug}`}
          className="mt-4 block text-center text-[13px] leading-none font-light text-muted hover:text-text"
        >
          Open it yourself
        </Link>
      </div>
    </Overlay>
  );
}

export function AccountClient({ createdSlug }: { createdSlug: string | null }) {
  const { user, ready } = useRequireUser();
  const { anims, ready: animsReady } = useAnimations();
  const [newSlug, setNewSlug] = useState(createdSlug);
  /** Silinmek üzere onay bekleyen animasyon. */
  const [pendingDelete, setPendingDelete] = useState<Animation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  // Adres çubuğundaki `?created=` yalnızca bir kez işe yarıyor; overlay
  // kapandıktan sonra sayfa yenilenirse tekrar açılmasın diye siliniyor.
  useEffect(() => {
    if (createdSlug) router.replace('/account');
  }, [createdSlug, router]);

  // Yönlendirme kararı verilene kadar boş dur: bir an hesap sayfasını
  // gösterip sonra giriş ekranına atmak sıçrama gibi görünüyor.
  if (!ready || !user) return null;

  const canCreate = anims.length < MAX_ANIMATIONS;

  return (
    <>
      <main className="relative z-1 flex-1 px-6 pt-20 pb-[110px]">
        <div className="mx-auto flex max-w-[560px] flex-col items-center">
          <ProfileGlyph size={132} />

          <p className="mt-[22px] mb-1 text-xs leading-none font-light tracking-[2.6px] uppercase text-muted">
            Your username
          </p>
          <p className="m-0 font-serif text-[27px] leading-tight tracking-[.8px] text-title">
            {user.username}
          </p>
          <p className="mt-2 mb-0 text-[13px] leading-normal font-light text-faint">
            You can sign in with this name or your email.
          </p>

          <div className="mt-14 flex w-full items-baseline justify-between gap-4">
            <h2 className="m-0 font-serif text-2xl leading-tight font-light text-title">
              My animation links
            </h2>
            <span className="text-xs leading-none font-light text-faint">
              {anims.length} of {MAX_ANIMATIONS}
            </span>
          </div>

          <div className="mt-[18px] flex w-full flex-col gap-3">
            {anims.map((a) => (
              <AnimationRow key={a.id} anim={a} onDelete={() => setPendingDelete(a)} />
            ))}

            {/* Liste okunmadan "+" göstermek, iki animasyonu olan birine bir
                an "yeni oluştur" demek olurdu. */}
            {animsReady && canCreate && (
              <Link
                href="/create"
                className="sg-add flex w-full items-center justify-center gap-2.5 rounded-[14px] p-[26px] text-sm leading-none font-light"
              >
                <span className="text-[19px] leading-none">+</span> Create an animation
              </Link>
            )}

            {animsReady && !canCreate && (
              <p className="mt-0.5 mb-0 text-[13px] leading-normal font-light text-faint">
                You have reached the limit of two animations. Delete one to make room.
              </p>
            )}
          </div>
        </div>
      </main>

      {newSlug && <NewLinkOverlay slug={newSlug} onClose={() => setNewSlug(null)} />}

      {pendingDelete && (
        <ConfirmDeleteOverlay
          anim={pendingDelete}
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await deleteAnimation(pendingDelete.id);
              setPendingDelete(null);
            } finally {
              // Silme başarısız olursa overlay açık kalıyor ki kullanıcı
              // tekrar deneyebilsin; düğme yeniden tıklanabilir olmalı.
              setDeleting(false);
            }
          }}
        />
      )}
    </>
  );
}
