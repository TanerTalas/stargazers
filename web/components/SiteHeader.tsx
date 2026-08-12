'use client';

/**
 * Sitenin her yerinde aynı davranan başlık.
 *
 * İki hâli var:
 *  - `variant="app"` (varsayılan): solda logo, sağda giriş durumuna göre
 *    ya Sign in / Sign up ya da profil menüsü.
 *  - `variant="back"`: Sign in ve Legal sayfalarında; sağda yalnızca
 *    "Back to the site". Bu sayfalarda hesap menüsü göstermenin anlamı yok.
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/hooks';
import { signOut } from '@/lib/store';
import { ArrowLeftIcon, LogoMark, ProfileGlyph } from './icons';

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-70">
      {/* Eskiden burada mavi bir nokta vardı; işaretin kendisi geldi.
          Hafif parıltı o noktadan kalan tek şey — koyu zeminde logonun
          düz bir çıkartma gibi durmasını engelliyor. */}
      <LogoMark size={22} className="drop-shadow-[0_0_7px_rgba(143,180,255,0.4)]" />
      <span className="font-serif text-[22px] leading-none tracking-[.6px] text-text">Stargazers</span>
    </Link>
  );
}

function AccountMenu({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Dışarı tıklayınca kapansın — menü açık kalıp sayfayı gezmek tuhaf duruyor.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', onDown);
      removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={wrap}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex cursor-pointer items-center gap-2.5 rounded-full border border-white/10 bg-white/[.04] py-[5px] pr-3 pl-[5px] text-[13px] leading-none whitespace-nowrap text-text transition-colors hover:border-accent/30 hover:bg-white/[.08]"
      >
        <span className="grid h-[30px] w-[30px] flex-none place-items-center overflow-hidden rounded-full border border-accent/30 bg-accent/15">
          <ProfileGlyph size={28} compact />
        </span>
        {username}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] min-w-40 rounded-xl border border-white/10 p-1.5 backdrop-blur-[14px]"
          style={{ background: 'rgba(12,14,22,.94)', boxShadow: '0 14px 44px rgba(0,0,0,.6)' }}
        >
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2.5 text-[13px] leading-none text-text transition-colors hover:bg-white/[.06] hover:text-text"
          >
            My account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              await signOut();
              setOpen(false);
              router.push('/');
            }}
            className="w-full cursor-pointer rounded-lg px-3 py-2.5 text-left text-[13px] leading-none text-text transition-colors hover:bg-white/[.06]"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function SiteHeader({
  variant = 'app',
  sticky = true,
}: {
  variant?: 'app' | 'back';
  sticky?: boolean;
}) {
  const { user, ready } = useSession();

  return (
    <header
      className={`${sticky ? 'sticky top-0' : 'relative'} z-40 flex h-[var(--header-h)] items-center justify-between gap-5 border-b sg-hairline bg-bar px-7`}
    >
      <Logo />

      {variant === 'back' ? (
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] leading-none font-light whitespace-nowrap text-muted transition-colors hover:text-text"
        >
          <ArrowLeftIcon />
          Back to the site
        </Link>
      ) : (
        // `ready` olmadan hiçbir şey çizilmiyor: sunucu oturumu bilmiyor,
        // bir tarafı seçip sonra değiştirsek görünür bir sıçrama olurdu.
        // Yükseklik header'ın diğer öğelerinden geliyor, zıplama yok.
        ready &&
        (user ? (
          <AccountMenu username={user.username} />
        ) : (
          <div className="flex items-center gap-2.5">
            <Link
              href="/sign-in"
              className="rounded-full px-4 py-2.5 text-[13px] leading-none tracking-[.2px] whitespace-nowrap text-text transition-colors hover:bg-white/[.07] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/sign-in?tab=signup"
              className="rounded-full border border-accent/25 bg-accent/10 px-[18px] py-2.5 text-[13px] leading-none tracking-[.2px] whitespace-nowrap text-text transition-colors hover:border-accent/50 hover:bg-accent/20 hover:text-text"
            >
              Sign up
            </Link>
          </div>
        ))
      )}
    </header>
  );
}
