/**
 * E-posta gönderimi (yalnızca sunucu).
 *
 * Şimdilik tek kullanıcısı iletişim formu. Kullanıcı doğrulama
 * e-postalarını Supabase kendi SMTP ayarıyla gönderiyor — burası ona
 * karışmıyor.
 *
 * Sağlayıcıya bağlı bir şey yok: dört ortam değişkeni değişirse başka bir
 * SMTP sunucusuna geçmek yeterli.
 */
import nodemailer from 'nodemailer';

export type MailInput = {
  to: string;
  subject: string;
  text: string;
  /** "Yanıtla" dendiğinde gidilecek adres — ziyaretçinin kendi e-postası. */
  replyTo?: string;
};

function config() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  // Gmail uygulama parolasını boşluklarla gösteriyor; kullanıcının
  // temizlemesini beklemek yerine burada siliyoruz.
  const pass = process.env.SMTP_PASSWORD?.replace(/\s/g, '');
  const port = Number(process.env.SMTP_PORT ?? 465);

  if (!host || !user || !pass) return null;
  return { host, port, user, pass };
}

/** SMTP ayarlanmış mı? Uçlar buna göre "gönderildi" demeye karar veriyor. */
export function mailConfigured(): boolean {
  return config() !== null;
}

/**
 * Başlık alanlarına giren metinden satır sonlarını atar.
 *
 * Konu ya da gönderen adına satır sonu sızarsa araya kendi başlığını
 * ekleyen bir istek yazılabiliyor (header injection). nodemailer başlıkları
 * kodluyor ama bu tür girdiyi hiç içeri almamak daha temiz.
 */
export function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function sendMail(input: MailInput): Promise<void> {
  const cfg = config();
  if (!cfg) throw new Error('SMTP is not configured');

  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    // 465 örtük TLS; diğer portlarda STARTTLS.
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  await transport.sendMail({
    // Gmail, kimliği doğrulanan adresten başkası adına göndermeyi
    // reddediyor; gönderen her zaman SMTP_USER olmak zorunda.
    from: `Stargazers <${cfg.user}>`,
    to: input.to,
    subject: headerSafe(input.subject),
    text: input.text,
    replyTo: input.replyTo ? headerSafe(input.replyTo) : undefined,
  });
}
