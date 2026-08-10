import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SkyBackdrop } from '@/components/SkyBackdrop';
import { SignInClient } from './SignInClient';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Stargazers to write your own animation.',
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  // `?tab=signup` ile gelinirse kayıt sekmesi açık başlar — Home'daki
  // "Sign up" düğmeleri buraya yolluyor.
  const { tab } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col bg-night">
      <SkyBackdrop />
      <SiteHeader variant="back" sticky={false} />

      <main className="relative z-1 grid flex-1 place-items-center px-6 py-[70px]">
        <SignInClient initialTab={tab === 'signup' ? 'signup' : 'signin'} />
      </main>

      <SiteFooter />
    </div>
  );
}
