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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${workSans.variable}`}>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
