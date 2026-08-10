/**
 * Yazının sahneye biniş zamanlaması.
 *
 * Zaman çizelgesi tek bir saatten türer (`t`, sahnenin kendi saati):
 *
 *   0 ─────────── duration ──── +RISE ──────── +hold ──── +FALL
 *   sahne oynar   intro biter   yazı belirir   yazı durur  kapanış
 *
 * Yazı saati (`tt`) ana saatten çıkarılır; böylece duraklatma ve ileri sarma
 * yazıyı da birlikte götürür. Create ekranındaki önizleme ile paylaşılan
 * link sayfası bu dosyayı ortak kullanır — ikisinin birbirinden ayrılıp
 * farklı hızlarda akması mümkün olmasın diye.
 */
import { DEFAULT_MSG } from './site';

/**
 * Yazı, sahne bitmeden BU KADAR SANİYE ÖNCE belirmeye başlar.
 *
 * Sahne 14.5 sn; çocuklar 11.6'da gökyüzüne bakmayı bitiriyor. Yazının
 * sahnenin tam bitişini beklemesi araya ölü bir boşluk koyuyordu. 3 sn
 * öne alınca yazı, kamera son yavaşlamasını yaparken giriyor ve iki
 * hareket birbirine bağlanıyor.
 */
export const LEAD = 3;

/** Yazının belirmeye başladığı an (sahne saatinde). */
export const textStart = (sceneDuration: number) => Math.max(0, sceneDuration - LEAD);

/** Yazının tamamen görünür hâle gelmesi bu kadar sürer. */
export const RISE = 2.6;
/** Yazı gittikten sonraki kapanış payı. */
export const FALL = 2.2;

/** Sahne yüklenmeden önce varsayılan süre; iframe `ready` deyince güncellenir. */
export const DEFAULT_DURATION = 14.5;

export type TextBlockPlan = {
  /** Bloğun yazı saatinde başladığı an. */
  start: number;
  /** Bütün kelimelerin belirmesi ne kadar sürer. */
  reveal: number;
  /** Belirme + bekleme + sönme, yani bloğun toplam ömrü. */
  dur: number;
};

export type TextPlan = {
  plan: TextBlockPlan[];
  /** İmzanın belirmeye başladığı an (yazı saatinde). */
  sigStart: number;
  /** Yazı bölümünün toplam uzunluğu. */
  hold: number;
};

/** Bir metni kelimelere ayırır. Boşsa örnek cümle kullanılır. */
export function words(text: string): string[] {
  return (text || DEFAULT_MSG).trim().split(/\s+/).filter(Boolean);
}

/**
 * Her metin bloğu için ne zaman başlayacağını ve ne kadar süreceğini hesaplar.
 * Uzun metin daha uzun sürer: kelime başına 0.2 sn.
 */
export function textPlan(msgs: string[]): TextPlan {
  const list = msgs.length ? msgs : [''];
  let start = 0;

  const plan = list.map((m) => {
    const n = words(m).length || 1;
    const reveal = 0.7 + n * 0.2 + 0.95;
    const item = { start, reveal, dur: reveal + 1.6 + 1.0 };
    start += item.dur;
    return item;
  });

  const last = plan[plan.length - 1];
  const sigStart = last.start + last.reveal + 1.1;
  return { plan, sigStart, hold: sigStart + 1.0 + 1.8 };
}

/** Sahne + yazı + kapanış: scrub bar'ın uçtan uca gösterdiği süre. */
export function totalDuration(msgs: string[], sceneDuration: number): number {
  return textStart(sceneDuration) + RISE + textPlan(msgs).hold + FALL;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0..1 arası yumuşak S eğrisi. */
export const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** 92 → "1:32" */
export const mmss = (s: number) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
