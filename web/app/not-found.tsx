import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SkyBackdrop } from '@/components/SkyBackdrop';

export default function NotFound() {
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
            Nothing out here
          </h1>
          <p className="m-0 max-w-[380px] text-sm leading-relaxed font-light text-muted">
            This page does not exist. The sky, however, is still where you left it.
          </p>
          <Link href="/" className="sg-btn-ghost mt-2 px-6 py-3 text-[13px] leading-none">
            Go home
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
