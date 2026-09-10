/**
 * Oturum tazeleme + korumalı rotalar.
 *
 * Next 16'da bu dosyanın adı `middleware.ts` değil `proxy.ts`; eski ad
 * hâlâ çalışıyor ama kullanımdan kaldırılmış sayılıyor.
 *
 * İki iş yapıyor:
 *
 *  1. **Çerezi tazeler.** Supabase'in erişim jetonu kısa ömürlü; her
 *     istekte yenilenmezse kullanıcı bir süre sonra sunucu tarafında
 *     "giriş yapmamış" görünmeye başlıyor.
 *  2. **Korumalı sayfaları kapatır.** Account ve Create'e giriş yapmadan
 *     ulaşılamıyor. Bu kontrol eskiden yalnızca tarayıcıdaydı
 *     (`useRequireUser`); orada kalması sayfanın bir an açılıp sonra
 *     yönlenmesi demekti ve sunucudan gelen veriyi korumuyordu.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { appCsp } from './lib/csp';

/** Giriş isteyen rotalar. */
const PROTECTED = ['/account', '/create'];

/**
 * İsteğe özel nonce.
 *
 * Next, gelen istekteki CSP başlığında bir nonce görürse kendi ürettiği
 * satır içi script'leri o jetonla imzalıyor. Bu yüzden nonce'u hem
 * isteğe (Next okusun diye) hem de cevaba (tarayıcı uygulasın diye)
 * koyuyoruz.
 */
function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export async function proxy(request: NextRequest) {
  const nonce = makeNonce();
  const csp = appCsp(nonce);

  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', csp);

  let response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', csp);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          // Cevap baştan kuruluyor; nonce'lu başlıkları ve CSP'yi tekrar
          // koymak şart, yoksa oturum tazelenen isteklerde CSP kayboluyor.
          response = NextResponse.next({ request: { headers } });
          response.headers.set('content-security-policy', csp);
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() jetonu Supabase'e doğrulatır. getSession() çerezdeki veriyi
  // olduğu gibi döndürüyor, yani kurcalanmış bir çereze güvenmiş oluruz —
  // yetki kararı verirken kullanılmamalı.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const redirectTo = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = '';
    const res = NextResponse.redirect(url);
    res.headers.set('content-security-policy', csp);
    return res;
  };

  if (!user && PROTECTED.some((p) => pathname.startsWith(p))) {
    return redirectTo('/sign-in');
  }

  // Giriş yapmışken giriş ekranında işi yok.
  if (user && pathname === '/sign-in') {
    return redirectTo('/account');
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Statik dosyalar ve sahne hariç her şey. Sahne (`/scene`) ile
     * modeller (`/assets`) public/ altından servis ediliyor; her karede
     * oturum doğrulamanın anlamı yok.
     *
     * `/api/health` de dışarıda: sağlık kontrolü oturum tazelemeye bağlı
     * olmamalı. Buradan geçse her çağrı gereksiz bir Auth turu ekler ve
     * ölçtüğümüz süre veritabanının değil, auth'un süresi olur.
     */
    '/((?!_next/static|_next/image|favicon.ico|api/health|scene|assets|og.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|glb)$).*)',
  ],
};
