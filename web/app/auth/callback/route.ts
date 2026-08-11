/**
 * OAuth dönüş noktası.
 *
 * Google ile giriş yapan kullanıcı buraya bir `code` ile dönüyor; burada
 * o kod oturum çerezine çevriliyor ve kullanıcı hesabına yollanıyor.
 * Sağlayıcı ayarlarında "Redirect URL" olarak bu adres tanımlı olmalı.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');

  // Açık yönlendirme olmasın: yalnızca kendi sitemizde bir yola izin var.
  const rawNext = searchParams.get('next') ?? '/account';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/account';

  if (!code) {
    return NextResponse.redirect(`${origin}/sign-in?error=oauth`);
  }

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/sign-in?error=oauth`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
