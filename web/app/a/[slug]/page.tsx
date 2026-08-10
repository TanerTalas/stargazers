import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { AnimationClient } from './AnimationClient';

/**
 * Paylaşılan animasyonun sosyal medya önizlemesi.
 *
 * Mesajın kendisi ÖNİZLEMEYE KOYULMAZ. WhatsApp ya da iMessage bağlantıyı
 * açan herkese kartı gösteriyor; kişisel bir cümlenin sohbet penceresinde
 * daha açılmadan görünmesi, sürprizi de mahremiyeti de bozar. Kart yalnızca
 * "birisi sana bir şey yazdı" diyor.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  return {
    title: 'Someone wrote you something',
    description: 'Open it to see the sky, and what they said.',
    alternates: { canonical: `${SITE.url}/a/${slug}` },
    // Paylaşılan linkler indekslenmemeli: adres tahmin edilemez olsa da
    // arama sonuçlarına düşerse o koruma anlamını yitirir.
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      title: 'Someone wrote you something',
      description: 'Open it to see the sky, and what they said.',
      url: `${SITE.url}/a/${slug}`,
      images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Stargazers' }],
    },
  };
}

export default async function SharedAnimationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <AnimationClient slug={slug} />;
}
