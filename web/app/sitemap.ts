import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { LEGAL_SLUGS } from '@/lib/legal';

/**
 * Site haritası.
 *
 * Yalnızca herkese açık ve kalıcı sayfalar. Paylaşılan animasyonlar
 * (`/a/...`) BİLEREK yok: kişiseller ve adreslerinin gizli kalması
 * gerekiyor. Hesap ve editör de giriş istiyor.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  return [
    { url: SITE.url, lastModified: now, changeFrequency: 'monthly', priority: 1 },
    {
      url: `${SITE.url}/sign-in`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    ...LEGAL_SLUGS.map((slug) => ({
      url: `${SITE.url}/legal/${slug}`,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];
}
