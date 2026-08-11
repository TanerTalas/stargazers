/**
 * İletişim formu ucu.
 *
 * Şu an yalnızca girdiyi doğruluyor ve sunucu günlüğüne yazıyor. E-posta
 * gönderimi (Resend) ve bot koruması (Turnstile) buraya eklenecek — form
 * tarafı hazır, değişmesi gereken tek yer bu dosya.
 *
 * Doğrulama sunucuda yapılıyor çünkü tarayıcıdaki `required` ve `maxLength`
 * atlatılabilir; bu uca doğrudan istek atılabiliyor.
 */
import { NextResponse } from 'next/server';
import { clientIp, rateLimitShared, tooManyRequests } from '@/lib/rate-limit';
import { verifyTurnstile } from '@/lib/turnstile';

const LIMITS = { name: 80, email: 160, message: 2000 };

type Payload = {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  turnstileToken?: unknown;
};

function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

export async function POST(request: Request) {
  const ip = clientIp(request);

  // Kimse buradan toplu mesaj yollayamasın. Gerçek bir kişi on dakikada
  // üç kereden fazla yazmaz.
  const limit = await rateLimitShared(`contact:${ip}`, 3, 10 * 60_000);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfter, 'Too many messages. Please try again later.');
  }

  let body: Payload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed request.' }, { status: 400 });
  }

  const name = clean(body.name, LIMITS.name);
  const email = clean(body.email, LIMITS.email);
  const message = clean(body.message, LIMITS.message);

  // Kabaca bir e-posta kontrolü. Adresin gerçekten çalıştığını ancak
  // e-posta gönderince öğrenebiliriz, burada amaç bariz saçmalığı elemek.
  if (!name || !message || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please fill in every field.' }, { status: 400 });
  }

  // Bot kontrolü doğrulamadan SONRA: geçersiz forma boşuna Cloudflare'a
  // gitmeye gerek yok.
  if (!(await verifyTurnstile(body.turnstileToken, ip))) {
    return NextResponse.json(
      { error: 'We could not verify that you are human. Please try again.' },
      { status: 400 },
    );
  }

  // TODO(backend): Resend ile tanertalas.dev@gmail.com adresine gönderim.
  console.info('[contact]', { name, email, length: message.length });

  return NextResponse.json({ ok: true });
}
