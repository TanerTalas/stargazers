/**
 * Yazının beliriş animasyonlarını kurar.
 *
 * Buradaki her şey **bir kez** tanımlanır ve yürütmeyi tarayıcının kendi
 * animasyon motoru üstlenir. Eskiden bu iş her karede JS ile yapılıyordu:
 * `requestAnimationFrame` içinde her kelimenin opacity/transform/filter
 * değeri hesaplanıp DOM'a yazılıyordu. İki sorunu vardı:
 *
 *  - Sahnenin saati dışarıya saniyede 20 kez geliyor, çizim ise 60 kez
 *    yapılıyordu; arada kalan karelerde değer hiç değişmiyor, sonra
 *    zıplıyordu. Hareket basamaklı görünüyordu.
 *  - WebGL sahnesi ana iş parçacığını meşgul ettiğinde yazı da onunla
 *    birlikte takılıyordu.
 *
 * Animasyonlar motora devredilince ikisi de ortadan kalkıyor: sahne
 * tıkansa bile yazı kendi zaman çizelgesinde akıyor.
 *
 * Zamanların tamamı `textStart` anına göre (bkz. lib/timing.ts); sahneyle
 * hizalama tek bir `phase` değeriyle SceneStage'de yapılıyor.
 */
import { revealSchedule, type Timed } from './timing';

/** Kelimelerin ne kadar yükselip ne kadar bulanıklaşacağı — ölçeğe göre değişir. */
export type RevealMetrics = { wordLift: number; wordBlur: number; lift: number };

export type RevealTargets = {
  /** Panelin tamamı — süzülerek belirir. */
  panel: HTMLElement;
  /** Panel içindeki yazı kabı — opaklığı panelle birlikte açılır. */
  text: HTMLElement;
  /** Blok kapları; her birinin içinde kelime `span`'ları var. */
  blocks: HTMLElement[];
  signature: HTMLElement;
};

/** Kelimeler netken bu opaklıkta durur — tam beyaz gökyüzünde sert duruyordu. */
const WORD_OPACITY = 0.92;

/** Yumuşak giriş; sahnenin kamera hareketiyle aynı his. */
const EASE = 'cubic-bezier(0.33, 0, 0.15, 1)';

const ms = (t: Timed) => ({ delay: t.delay * 1000, duration: t.duration * 1000 });

/**
 * Animasyonları kurar ve hepsini DURAKLATILMIŞ olarak döndürür.
 *
 * Duraklatılmış başlamaları önemli: çağıran taraf önce sahnenin saatine
 * göre konumu ayarlıyor, sonra oynatıyor. Aksi halde animasyonlar bir an
 * için baştan oynayıp geri sıçrıyor.
 */
export function buildReveal(
  targets: RevealTargets,
  msgs: string[],
  metrics: RevealMetrics,
): Animation[] {
  const schedule = revealSchedule(msgs);
  const animations: Animation[] = [];

  /**
   * `fill` çoğu yerde `'both'`: animasyon başlamadan önceki ve bittikten
   * sonraki hâl de bu tanımdan gelsin, elemanın kendi stiline düşmesin.
   * Tek istisna bulanıklık — aşağıda anlatılıyor.
   */
  const add = (el: HTMLElement, frames: Keyframe[], timing: Timed, fill: FillMode = 'both') => {
    const anim = el.animate(frames, { ...ms(timing), fill, easing: EASE });
    anim.pause();
    animations.push(anim);
  };

  // ── panel: birkaç piksel yukarı süzülerek açılır ─────────────────────────
  add(
    targets.panel,
    [{ transform: `translateY(${metrics.lift}px)` }, { transform: 'translateY(0px)' }],
    schedule.panel,
  );
  add(targets.text, [{ opacity: 0 }, { opacity: 1 }], schedule.panel);

  // ── kelimeler ────────────────────────────────────────────────────────────
  schedule.blocks.forEach((block, bi) => {
    const container = targets.blocks[bi];
    if (!container) return;

    const spans = Array.from(container.children) as HTMLElement[];
    block.words.forEach((timing, j) => {
      const span = spans[j];
      if (!span) return;

      // Saydamlık ve kayma: ikisi de GPU'da yürüyor, sonrasında da
      // korunması gerekiyor — `fill: both`.
      add(
        span,
        [
          { opacity: 0, transform: `translateY(${metrics.wordLift}px)` },
          { opacity: WORD_OPACITY, transform: 'translateY(0px)' },
        ],
        timing,
      );

      // Bulanıklık AYRI ve `fill: 'none'`.
      //
      // Aynı animasyona koyup `filter: none` ile bitirmek işe yaramıyor:
      // tarayıcı filtre listesini `none`'a doğru ara değerlerken onu
      // `blur(0px)`'e çeviriyor ve `fill: both` o değeri kalıcı kılıyor.
      // Yarıçapı sıfır olsa da filtre kapanmıyor — eleman filtre katmanı
      // olmayı sürdürüp her karede yeniden rasterize ediliyor. Kelime
      // sayısı arttıkça bunun bedeli doğrudan kare süresine biniyor.
      //
      // `fill: 'none'` ile animasyon bittiği anda uygulanmayı bırakıyor ve
      // eleman filtresiz hâline dönüyor. Başlamadan önce de uygulanmıyor,
      // ama o sırada kelime zaten saydam olduğu için görünürde fark yok.
      add(
        span,
        [{ filter: `blur(${metrics.wordBlur}px)` }, { filter: 'blur(0px)' }],
        timing,
        'none',
      );
    });

    if (block.fadeOut) {
      add(container, [{ opacity: 1 }, { opacity: 0 }], block.fadeOut);
    }
  });

  // ── imza ─────────────────────────────────────────────────────────────────
  add(targets.signature, [{ opacity: 0 }, { opacity: 1 }], schedule.signature);

  return animations;
}
