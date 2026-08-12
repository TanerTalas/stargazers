import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Work_Sans } from 'next/font/google';
import { SITE } from '@/lib/site';
import { SmoothScroll } from '@/components/SmoothScroll';
import './globals.css';

/**
 * İki yazı tipi: başlıklar ince bir serif, gövde metni sakin bir grotesk.
 * Ağırlıklar prototipte kullanılanlarla sınırlı — fazlası indirilecek
 * dosyayı büyütüyor, karşılığı yok.
 */
const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-cormorant',
  display: 'swap',
});

const workSans = Work_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-work-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: 'Stargazers',
    template: '%s · Stargazers',
  },
  description: SITE.tagline,
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    title: 'Stargazers',
    description: SITE.tagline,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Stargazers' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Stargazers',
    description: SITE.tagline,
    images: ['/og.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#05060f',
  colorScheme: 'dark',
};

/**
 * Bütün sayfalar istek anında render ediliyor.
 *
 * Sebebi CSP: `proxy.ts` her isteğe özel bir nonce üretiyor ve Next satır
 * içi script'lerini onunla imzalıyor. Build sırasında üretilen bir HTML'in
 * içindeki nonce ise o isteğin nonce'uyla eşleşemez — statik kalan
 * sayfalarda hiçbir script çalışmıyordu. Sayfa sunucu HTML'iyle
 * göründüğü için sorun gözle fark edilmiyor, yalnızca üretim
 * derlemesinde ortaya çıkıyor (geliştirmede her sayfa zaten dinamik).
 *
 * Bedeli bu site için önemsiz: sayfalar küçük ve asıl ağırlık olan sahne
 * dosyaları `public/` altından statik servis edilmeye devam ediyor.
 * Karşılığında `script-src`'te `'unsafe-inline'` yok.
 */
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${workSans.variable}`}>
      <head>
        {/*
          JS çalışmazsa kaydırınca beliren bölümler sonsuza kadar görünmez
          kalırdı. İçeriği bir animasyonun arkasına saklamak, o animasyon
          hiç çalışmayacaksa kabul edilemez.
        */}
        <noscript>
          <style>{'.sg-reveal{opacity:1!important;transform:none!important}'}</style>
        </noscript>
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
