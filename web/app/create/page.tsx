import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { CreateClient } from './CreateClient';

export const metadata: Metadata = {
  title: 'Create your animation',
  robots: { index: false, follow: false },
};

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  return (
    // Bu ekranda yıldızlı arka plan yok: sağdaki önizleme zaten gerçek
    // gökyüzünü gösteriyor, ikisi yan yana durunca birbirini bozuyor.
    <div className="flex min-h-screen flex-col bg-night">
      <SiteHeader />
      <CreateClient editId={id ?? null} />
      <SiteFooter solid={false} />
    </div>
  );
}
