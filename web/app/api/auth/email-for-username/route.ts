/**
 * Kullanıcı adı → e-posta çevirisi.
 *
 * Giriş ekranı "Email or username" diyor. Supabase yalnızca e-postayla
 * giriş yaptırdığı için, kullanıcı adı yazıldığında araya bu uç giriyor.
 *
 * Neden sunucuda: çeviri `profiles` tablosunu okumayı gerektiriyor, ama
 * o tabloyu giriş yapmamış birine açamayız — açsak herkes kullanıcı
 * adlarını e-postalarla eşleştirebilirdi. Burada service_role kullanılıyor
 * ve dışarı YALNIZCA giriş denemesi için gereken e-posta çıkıyor.
 *
 * Not: bu uç, kullanıcı adının varlığını doğrulayarak bir bilgi sızdırıyor
 * (deneyen, hangi kullanıcı adının kayıtlı olduğunu anlayabilir). Bunu
 * kabul ediyoruz çünkü kullanıcı adları zaten paylaşılan linklerde
 * görünmüyor ve rastgele üretiliyor — kimseyi tanımlamıyorlar. Toplu
 * denemeyi paylaşımlı hız sayacı kesiyor.
 */
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { clientIp, rateLimitShared, tooManyRequests } from '@/lib/rate-limit';

export async function POST(request: Request) {
  // Bu uç bir kullanıcı adının kayıtlı olup olmadığını doğruluyor; sınır
  // olmadan kullanıcı adı listesi çıkarılabilirdi. Giriş yaparken bir kişi
  // dakikada birkaç deneme yapar, fazlası betiktir.
  const limit = await rateLimitShared(`username-lookup:${clientIp(request)}`, 8, 60_000);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfter, 'Too many attempts. Please try again in a minute.');
  }

  let username: unknown;
  try {
    ({ username } = await request.json());
  } catch {
    return NextResponse.json({ error: 'Malformed request.' }, { status: 400 });
  }

  if (typeof username !== 'string' || !username.trim() || username.length > 64) {
    return NextResponse.json({ error: 'Unknown username.' }, { status: 404 });
  }

  const admin = supabaseAdmin();
  if (!admin) {
    // Anahtar tanımlı değil. Kullanıcıya "sunucu bozuk" demek yerine
    // yapabileceği şeyi söylüyoruz.
    return NextResponse.json(
      { error: 'Signing in with a username is not available yet. Please use your email.' },
      { status: 503 },
    );
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('username', username.trim())
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: 'Unknown username.' }, { status: 404 });
  }

  const { data, error } = await admin.auth.admin.getUserById(profile.id);
  if (error || !data.user?.email) {
    return NextResponse.json({ error: 'Unknown username.' }, { status: 404 });
  }

  return NextResponse.json({ email: data.user.email });
}
