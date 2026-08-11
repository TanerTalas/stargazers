'use client';

/**
 * Veri katmanı — Supabase.
 *
 * Ekranların hiçbiri Supabase'i bilmiyor; hepsi buradaki fonksiyonları
 * çağırıyor. Sorgular tarayıcıdan gidiyor ama güvenlik arayüze
 * bırakılmadı: hangi satırı kimin göreceğini veritabanındaki RLS
 * kuralları belirliyor (bkz. supabase/migrations/0001_init.sql). Buradaki
 * bir hata başkasının verisini açığa çıkaramaz.
 *
 * Sınırlar da veritabanında: kullanıcı başına iki animasyon bir trigger,
 * metin uzunlukları CHECK kısıtı. Arayüz bunları ayrıca gösteriyor ama
 * asıl yerleri orası — API'ye doğrudan istek atılabilir.
 */
import { supabaseBrowser } from './supabase/client';

export type User = {
  id: string;
  email: string;
  /** Kayıt anında bir trigger üretiyor; giriş yaparken kullanılabilir. */
  username: string;
};

export type Animation = {
  id: string;
  /** Paylaşılan linkteki tahmin edilemez kısa kod. */
  slug: string;
  /** Sırayla beliren metin blokları. */
  msgs: string[];
  /** İsteğe bağlı imza; mesajın altında biraz sonra belirir. */
  sig: string;
  createdAt: string;
};

export type AnimationInput = { msgs: string[]; sig: string };

/** Veritabanındaki animations satırı. */
type AnimationRow = {
  id: string;
  slug: string;
  msgs: string[];
  sig: string | null;
  created_at: string;
};

const toAnimation = (row: AnimationRow): Animation => ({
  id: row.id,
  slug: row.slug,
  msgs: row.msgs,
  sig: row.sig ?? '',
  createdAt: row.created_at,
});

// ─── Değişiklik yayını ──────────────────────────────────────────────────────
// Header her sayfada duruyor ve giriş durumunu göstermesi gerekiyor;
// animasyon listesi de ekleme/silmede kendini tazelemeli.

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function announce() {
  listeners.forEach((fn) => fn());
}

// Supabase oturum değiştirdiğinde de haber ver (başka sekmede çıkış
// yapılması, jetonun yenilenmesi, e-posta linkiyle dönüş...).
if (typeof window !== 'undefined') {
  supabaseBrowser().auth.onAuthStateChange(() => announce());
}

// ─── Oturum ─────────────────────────────────────────────────────────────────

/**
 * O anki kullanıcı, yoksa null.
 *
 * `getUser()` jetonu Supabase'e doğrulatıyor; `getSession()` çerezdekini
 * olduğu gibi döndürdüğü için kimlik kararı verirken kullanılmamalı.
 */
export async function getUser(): Promise<User | null> {
  const supabase = supabaseBrowser();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? '',
    // Profil satırı trigger ile açılıyor; yine de gelmezse arayüz boş
    // bir isim yerine bir şey göstersin.
    username: profile?.username ?? '…',
  };
}

/** E-posta ya da kullanıcı adıyla giriş. */
export async function signIn(
  identifier: string,
  password: string,
  captchaToken?: string | null,
): Promise<User> {
  const id = identifier.trim();
  let email = id;

  if (!id.includes('@')) {
    // Kullanıcı adı verilmiş. Username → e-posta çevirisi tarayıcıda
    // yapılamaz: profiles'ı okumak için giriş gerekiyor ve zaten
    // e-postaları herkese açmak istemiyoruz. Sunucu hallediyor.
    const res = await fetch('/api/auth/email-for-username', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: id }),
    });
    if (!res.ok) throw new Error('Wrong username or password.');
    email = (await res.json()).email;
  }

  const { error } = await supabaseBrowser().auth.signInWithPassword({
    email,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error) throw new Error(error.message);

  const user = await getUser();
  if (!user) throw new Error('Could not start a session.');
  announce();
  return user;
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabaseBrowser().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth/callback?next=/account` },
  });
  if (error) throw new Error(error.message);
}

/**
 * Kayıt.
 *
 * Doğrulama açıkken Supabase oturum döndürmüyor; kullanıcı e-postasındaki
 * kodu girmek zorunda. Kapalıyken oturum doğrudan geliyor. Dönen
 * `needsCode` arayüzün hangi ekranı göstereceğini belirliyor, yani
 * doğrulama ayarı değişince arayüzde bir şey değiştirmek gerekmiyor.
 */
export async function signUp(
  email: string,
  password: string,
  captchaToken?: string | null,
): Promise<{ email: string; needsCode: boolean }> {
  const { data, error } = await supabaseBrowser().auth.signUp({
    email,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error) throw new Error(error.message);

  announce();
  return { email, needsCode: !data.session };
}

/** Kayıt sonrası e-postayla gelen altı haneli kod. */
export async function verifyCode(email: string, code: string): Promise<User> {
  const { error } = await supabaseBrowser().auth.verifyOtp({
    email,
    token: code.trim(),
    type: 'email',
  });
  if (error) throw new Error(error.message);

  const user = await getUser();
  if (!user) throw new Error('Could not start a session.');
  announce();
  return user;
}

export async function requestPasswordReset(
  email: string,
  captchaToken?: string | null,
): Promise<{ email: string }> {
  const { error } = await supabaseBrowser().auth.resetPasswordForEmail(
    email.trim(),
    captchaToken ? { captchaToken } : undefined,
  );
  if (error) throw new Error(error.message);
  return { email };
}

/** Şifre sıfırlama kodunu doğrular; sonrasında yeni parola yazılabilir. */
export async function verifyRecoveryCode(email: string, code: string): Promise<void> {
  const { error } = await supabaseBrowser().auth.verifyOtp({
    email,
    token: code.trim(),
    type: 'recovery',
  });
  if (error) throw new Error(error.message);
  announce();
}

export async function resetPassword(password: string): Promise<void> {
  const { error } = await supabaseBrowser().auth.updateUser({ password });
  if (error) throw new Error(error.message);
  announce();
}

export async function signOut(): Promise<void> {
  await supabaseBrowser().auth.signOut();
  announce();
}

// ─── Animasyonlar ───────────────────────────────────────────────────────────

export async function listAnimations(): Promise<Animation[]> {
  const { data, error } = await supabaseBrowser()
    .from('animations')
    .select('id, slug, msgs, sig, created_at')
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map(toAnimation);
}

export async function getAnimation(id: string): Promise<Animation | null> {
  const { data } = await supabaseBrowser()
    .from('animations')
    .select('id, slug, msgs, sig, created_at')
    .eq('id', id)
    .maybeSingle();

  return data ? toAnimation(data) : null;
}

/**
 * Paylaşılan linkin açtığı sorgu. Giriş yapılmamış olabilir.
 *
 * Tabloya değil, `animation_by_slug` fonksiyonuna soruyor: o fonksiyon
 * yalnızca slug'ı bilinen tek satırı ve yalnızca gösterilecek alanları
 * döndürüyor. Tabloyu listelemek mümkün değil — sahibi, kimliği, tarihi
 * dışarı hiç çıkmıyor.
 */
export async function getAnimationBySlug(
  slug: string,
): Promise<{ msgs: string[]; sig: string } | null> {
  const { data, error } = await supabaseBrowser().rpc('animation_by_slug', {
    wanted_slug: slug,
  });

  if (error || !data || data.length === 0) return null;
  return { msgs: data[0].msgs, sig: data[0].sig ?? '' };
}

/** Tahmin edilemez kısa kod. Artan sayı KULLANILMAZ: sırayla gezip
    başkasının mesajını okumak mümkün olurdu. */
function makeSlug(): string {
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export async function createAnimation(input: AnimationInput): Promise<Animation> {
  const supabase = supabaseBrowser();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('You need to be signed in.');

  const { data, error } = await supabase
    .from('animations')
    .insert({ owner_id: user.id, slug: makeSlug(), msgs: input.msgs, sig: input.sig })
    .select('id, slug, msgs, sig, created_at')
    .single();

  if (error) {
    // İki animasyon sınırı veritabanındaki bir trigger; mesajı olduğu
    // gibi göstermek yerine arayüzün anladığı hâle çeviriyoruz.
    if (error.message.includes('animation limit reached')) {
      throw new Error('animation limit reached');
    }
    throw new Error(error.message);
  }

  announce();
  return toAnimation(data);
}

export async function updateAnimation(
  id: string,
  input: AnimationInput,
): Promise<Animation | null> {
  const { data, error } = await supabaseBrowser()
    .from('animations')
    .update({ msgs: input.msgs, sig: input.sig })
    .eq('id', id)
    .select('id, slug, msgs, sig, created_at')
    .maybeSingle();

  if (error) throw new Error(error.message);
  announce();
  return data ? toAnimation(data) : null;
}

export async function deleteAnimation(id: string): Promise<void> {
  const { error } = await supabaseBrowser().from('animations').delete().eq('id', id);
  if (error) throw new Error(error.message);
  announce();
}

/** Paylaşılabilir tam adres. */
export function shareUrl(slug: string): string {
  const base =
    typeof window !== 'undefined'
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL ?? '');
  return `${base}/a/${slug}`;
}
