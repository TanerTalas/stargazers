import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SkyBackdrop } from '@/components/SkyBackdrop';
import { AccountClient } from './AccountClient';

export const metadata: Metadata = {
  title: 'Account',
  // Hesap sayfası kişisel; arama motorlarında görünmesinin anlamı yok.
  robots: { index: false, follow: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string }>;
}) {
  const { created } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col bg-night">
      <SkyBackdrop />
      <SiteHeader />
      <AccountClient createdSlug={created ?? null} />
      <SiteFooter />
    </div>
  );
}
