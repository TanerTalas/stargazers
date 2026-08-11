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

/** Giriş isteyen rotalar. */
const PROTECTED = ['/account', '/create'];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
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

  if (!user && PROTECTED.some((p) => pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Giriş yapmışken giriş ekranında işi yok.
  if (user && pathname === '/sign-in') {
    const url = request.nextUrl.clone();
    url.pathname = '/account';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Statik dosyalar ve sahne hariç her şey. Sahne (`/scene`) ile
     * modeller (`/assets`) public/ altından servis ediliyor; her karede
     * oturum doğrulamanın anlamı yok.
     */
    '/((?!_next/static|_next/image|favicon.ico|scene|assets|og.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|glb)$).*)',
  ],
};
