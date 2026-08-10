/**
 * Veri katmanı — şimdilik localStorage, sonra Supabase.
 *
 * Bu dosyanın tek işi, sayfaların veriye nasıl ulaştığını tek bir yerde
 * toplamak. Ekranların hiçbiri localStorage'ı doğrudan bilmiyor; hepsi
 * buradaki fonksiyonları çağırıyor ve hepsi `Promise` döndürüyor. Supabase
 * geldiğinde değişecek tek dosya bu: gövdeler `supabase.auth.*` ve
 * `supabase.from('animations')` çağrılarıyla değiştirilir, çağrı yerlerine
 * dokunulmaz.
 *
 * Şu anki halinin sınırları (backend gelince kendiliğinden kalkar):
 *  - Hesap ve animasyonlar yalnızca o tarayıcıda durur; paylaşılan bir link
 *    başka bir cihazda açılırsa veri bulunamaz.
 *  - Parola saklanmıyor, doğrulama kodu sorulmuyor: her kod kabul edilir.
 */
import { nanoid } from 'nanoid';
import { MAX_ANIMATIONS } from './site';

export type User = {
  id: string;
  email: string;
  /** Kayıt anında otomatik üretilir, giriş yaparken kullanılabilir. */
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

const KEY_USER = 'sg.user';
const KEY_ANIMS = 'sg.anims';

// ─── localStorage yardımcıları ──────────────────────────────────────────────
// Gizli sekmede ve depolama kapalıyken erişim exception atıyor; okuma da
// yazma da sessizce yutuluyor ki site çökmesin.

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* depolama yok ya da dolu — kullanıcıya gösterecek bir şey yok */
  }
}

function remove(key: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* yukarıdaki ile aynı */
  }
}

// ─── Oturum değişikliği yayını ──────────────────────────────────────────────
// Header her sayfada duruyor ve giriş durumunu göstermesi gerekiyor. Oturum
// değiştiğinde haberi olsun diye basit bir abone listesi tutuyoruz.

type Listener = () => void;
const listeners = new Set<Listener>();

/** Oturum ya da animasyon listesi değişince çağrılır. */
export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function announce() {
  listeners.forEach((fn) => fn());
}

// ─── Username üretimi ───────────────────────────────────────────────────────
// Supabase'de bu bir trigger olacak. Buradaki liste sahnenin sözlüğünden:
// hepsi gökyüzüne ait, kimsenin gerçek adına benzemeyen kelimeler.

const ADJECTIVES = ['quiet', 'distant', 'silver', 'drifting', 'northern', 'amber', 'gentle', 'pale'];
const NOUNS = ['comet', 'orbit', 'meteor', 'lantern', 'horizon', 'nebula', 'dusk', 'signal'];

function makeUsername(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}-${n}-${Math.floor(Math.random() * 9000) + 1000}`;
}

// ─── Oturum ─────────────────────────────────────────────────────────────────

/**
 * O anki kullanıcı, yoksa null. Sunucuda her zaman null döner.
 *
 * Sonuç önbelleğe alınıyor: React'in `useSyncExternalStore`'u her render'da
 * bu fonksiyonu çağırıyor ve veri değişmediği sürece AYNI nesneyi geri
 * almak zorunda. Her seferinde `JSON.parse`'ın yeni nesnesini döndürseydik
 * React durumu sürekli değişmiş sayıp sonsuz döngüye girerdi.
 */
let userRaw: string | null = null;
let userValue: User | null = null;

export function getUser(): User | null {
  if (typeof window === 'undefined') return null;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY_USER);
  } catch {
    return null;
  }
  if (raw !== userRaw) {
    userRaw = raw;
    try {
      userValue = raw ? (JSON.parse(raw) as User) : null;
    } catch {
      userValue = null;
    }
  }
  return userValue;
}

/**
 * Kullanıcıyı oturuma yazar. Aynı e-postayla tekrar giriliyorsa eski
 * username korunur — kullanıcı her girişte başka bir isim görmesin.
 */
function setUser(email: string): User {
  const existing = getUser();
  const user: User =
    existing && existing.email === email
      ? existing
      : { id: nanoid(12), email, username: makeUsername() };
  write(KEY_USER, user);
  announce();
  return user;
}

export async function signIn(identifier: string, _password: string): Promise<User> {
  // Supabase'de: username girildiyse sunucuda e-postaya çevrilip
  // signInWithPassword() çağrılacak. Şimdilik ne yazılırsa kabul.
  const email = identifier.includes('@') ? identifier : 'you@example.com';
  return setUser(email);
}

export async function signInWithGoogle(): Promise<User> {
  return setUser('you@gmail.com');
}

/**
 * Kayıt. Gerçekte burada e-posta gider ve kullanıcı kod ekranında bekler;
 * hesap ancak `verifyCode` sonrası açılır. O yüzden burada oturum açılmıyor.
 */
export async function signUp(email: string, _password: string): Promise<{ email: string }> {
  return { email };
}

/** Kod doğrulama. Backend gelene kadar altı haneli her şey kabul edilir. */
export async function verifyCode(email: string, _code: string): Promise<User> {
  return setUser(email);
}

export async function requestPasswordReset(email: string): Promise<{ email: string }> {
  return { email };
}

export async function resetPassword(_password: string): Promise<void> {
  /* Supabase'de updateUser({ password }) olacak. */
}

export async function signOut(): Promise<void> {
  remove(KEY_USER);
  announce();
}

// ─── Animasyonlar ───────────────────────────────────────────────────────────

function readAnims(): Animation[] {
  return read<Animation[]>(KEY_ANIMS, []);
}

/** Sunucuda ve depolama boşken dönen tek ve değişmez liste. */
const NO_ANIMS: Animation[] = [];

/** `getUser` ile aynı sebeple önbellekli: nesne kimliği sabit kalmalı. */
let animsRaw: string | null = null;
let animsValue: Animation[] = NO_ANIMS;

export function getAnimations(): Animation[] {
  if (typeof window === 'undefined') return NO_ANIMS;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY_ANIMS);
  } catch {
    return NO_ANIMS;
  }
  if (raw !== animsRaw) {
    animsRaw = raw;
    try {
      animsValue = raw ? (JSON.parse(raw) as Animation[]) : NO_ANIMS;
    } catch {
      animsValue = NO_ANIMS;
    }
  }
  return animsValue;
}

export async function listAnimations(): Promise<Animation[]> {
  return readAnims();
}

export async function getAnimation(id: string): Promise<Animation | null> {
  return readAnims().find((a) => a.id === id) ?? null;
}

/** Paylaşılan linkin açtığı sorgu. Giriş yapılmamış olabilir. */
export async function getAnimationBySlug(slug: string): Promise<Animation | null> {
  return readAnims().find((a) => a.slug === slug) ?? null;
}

export type AnimationInput = { msgs: string[]; sig: string };

/**
 * Yeni animasyon. Sınır aşılırsa hata atar — arayüz zaten `+` butonunu
 * gizliyor ama sınır burada da duruyor; Supabase'de aynı kural bir trigger
 * olarak veritabanında tekrar edilecek, çünkü arayüz atlatılabilir.
 */
export async function createAnimation(input: AnimationInput): Promise<Animation> {
  const anims = readAnims();
  if (anims.length >= MAX_ANIMATIONS) throw new Error('animation limit reached');

  const anim: Animation = {
    id: nanoid(12),
    // Artan sayı KULLANMA: 1, 2, 3… olsaydı başkasının mesajını sırayla
    // gezmek mümkün olurdu. Tahmin edilemez olması gerekiyor.
    slug: nanoid(10),
    msgs: input.msgs,
    sig: input.sig,
    createdAt: new Date().toISOString(),
  };

  write(KEY_ANIMS, anims.concat(anim));
  announce();
  return anim;
}

export async function updateAnimation(id: string, input: AnimationInput): Promise<Animation | null> {
  const anims = readAnims();
  const found = anims.find((a) => a.id === id);
  if (!found) return null;

  const updated = { ...found, ...input };
  write(KEY_ANIMS, anims.map((a) => (a.id === id ? updated : a)));
  announce();
  return updated;
}

export async function deleteAnimation(id: string): Promise<void> {
  write(KEY_ANIMS, readAnims().filter((a) => a.id !== id));
  announce();
}

/** Paylaşılabilir tam adres. */
export function shareUrl(slug: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}/a/${slug}`;
}
