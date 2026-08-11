import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/**
 * Arama motorlarına ne taranabilir, ne taranamaz.
 *
 * `/a/` KAPALI olmalı: paylaşılan animasyonların adresi tahmin edilemez
 * olsa da, arama sonuçlarına düşerse o koruma anlamını yitirir. Sayfanın
 * kendi meta etiketlerinde de `noindex` var; burası ikinci katman
 * (robots.txt taramayı, meta indekslemeyi engelliyor).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/a/', // paylaşılan animasyonlar — kişisel
        '/account', // giriş gerektiriyor
        '/create',
        '/api/',
        '/auth/',
      ],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
