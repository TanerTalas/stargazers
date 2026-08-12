/**
 * İletişim formu ucu.
 *
 * Sırayla: hız sınırı → girdi doğrulama → bot kontrolü → e-posta.
 *
 * Girdi sunucuda ayrıca doğrulanıyor çünkü tarayıcıdaki `required` ve
 * `maxLength` atlatılabilir; bu uca doğrudan istek atılabiliyor.
 *
 * "Gönderildi" demeden ÖNCE gerçekten gönderiyoruz. Bir süre öyle değildi:
 * uç yalnızca günlüğe yazıyordu ve kullanıcı mesajının ulaştığını sanıyordu.
 */
import { NextResponse } from 'next/server';
import { clientIp, rateLimitShared, tooManyRequests } from '@/lib/rate-limit';
import { verifyTurnstile } from '@/lib/turnstile';
import { headerSafe, mailConfigured, sendMail } from '@/lib/mail';
import { SITE } from '@/lib/site';

// nodemailer Node API'lerine ihtiyaç duyuyor, Edge'de çalışmıyor.
export const runtime = 'nodejs';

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

  if (!mailConfigured()) {
    // Ayar eksikken "gönderildi" demek, mesajı sessizce çöpe atmak olurdu.
    // Ziyaretçiye yapabileceği şeyi söylüyoruz.
    console.error('[contact] SMTP ayarlanmamış, mesaj gönderilemedi');
    return NextResponse.json(
      { error: `Our form is not working right now. Please write to ${SITE.email} instead.` },
      { status: 503 },
    );
  }

  try {
    await sendMail({
      to: SITE.email,
      subject: `Stargazers — ${headerSafe(name)}`,
      // Ziyaretçinin adresi Reply-To'da: gelen kutusunda "yanıtla" demek
      // doğrudan ona yazmak anlamına geliyor.
      replyTo: email,
      text: [`Kimden: ${name} <${email}>`, '', message].join('\n'),
    });
  } catch (err) {
    console.error('[contact] gönderilemedi', err);
    return NextResponse.json(
      { error: `That did not go through. Please write to ${SITE.email} instead.` },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
