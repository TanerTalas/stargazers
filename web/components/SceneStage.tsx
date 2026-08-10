'use client';

/**
 * Sahne + üstüne binen yazı.
 *
 * Create ekranındaki küçük önizleme ile paylaşılan link sayfası aynı
 * bileşen; ikisi arasındaki tek fark ölçüler (`size`). Ayrı ayrı yazılsalar
 * biri düzeltilip diğeri unutuluyor ve aynı animasyon iki yerde farklı
 * akıyor.
 *
 * Sahne bir iframe'de duruyor ve three.js kodu olduğu gibi kullanılıyor —
 * React Three Fiber'e çevirmenin getirisi yok. İletişim postMessage ile:
 *   sahne → sayfa : { type: 'ready' | 'time', t, duration, playing }
 *   sayfa → sahne : { cmd: 'play' | 'pause' | 'seek' | 'restart' }
 *
 * Yazı animasyonu React state'i ÜZERİNDEN GEÇMEZ: her karede yüzlerce
 * kelimenin opacity'si değişiyor, bunu render döngüsüne bağlarsak sahneyle
 * birlikte saniyede 60 kez yeniden çizim yapmak gerekir. Onun yerine rAF
 * içinde doğrudan DOM'a yazılıyor.
 */
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
  type RefObject,
} from 'react';
import { SCENE_SRC } from '@/lib/site';
import {
  DEFAULT_DURATION,
  RISE,
  clamp01,
  smooth,
  textPlan,
  textStart,
  totalDuration,
  words,
} from '@/lib/timing';

export type SceneStageHandle = {
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  restart: () => void;
  /** Sahne + yazı + kapanış, saniye. Scrub bar bunu uçtan uca gösterir. */
  total: () => number;
};

type Size = 'full' | 'inline' | 'preview';

/** Ölçekler arasındaki bütün farklar. */
const METRICS: Record<Size, {
  panel: CSSProperties;
  msgFont: string;
  sig: CSSProperties;
  lift: number;   // panelin belirirken yukarı süzülme mesafesi (px)
  wordLift: number;
  wordBlur: number;
}> = {
  full: {
    panel: { left: '6vw', top: '11vh', width: 'min(34vw, 460px)', minWidth: 250 },
    msgFont: '300 clamp(17px,2.1vw,32px)/1.62 var(--font-serif)',
    sig: { marginTop: 22, font: '300 clamp(9px,.95vw,13px)/1.4 var(--font-sans)', letterSpacing: '2.6px' },
    lift: 10,
    wordLift: 7,
    wordBlur: 3,
  },
  inline: {
    panel: { left: '6%', top: '11%', width: '36%', minWidth: 120 },
    msgFont: '300 clamp(11px,1.25vw,18px)/1.6 var(--font-serif)',
    sig: { marginTop: 12, font: '300 9px/1.4 var(--font-sans)', letterSpacing: '2.2px' },
    lift: 8,
    wordLift: 6,
    wordBlur: 2.4,
  },
  /**
   * Home'daki geniş önizleme kutusu.
   *
   * Ölçüler `cqw` — yani kutunun kendi genişliğine göre. `vw` kullansaydık
   * yazı ekrana göre ölçeklenirdi ve aynı bileşen Create'in ~500px'lik
   * kutusunda da Home'un ~1100px'lik kutusunda da aynı puntoda çıkardı;
   * geniş kutuda kaybolacak kadar küçük duruyordu. Kutuya
   * `container-type: inline-size` verilmesi şart (PreviewOverlay veriyor).
   */
  preview: {
    panel: { left: '6%', top: '11%', width: '36%', minWidth: 150 },
    msgFont: '300 clamp(13px,2.4cqw,28px)/1.6 var(--font-serif)',
    sig: { marginTop: 16, font: '300 clamp(9px,1.05cqw,13px)/1.4 var(--font-sans)', letterSpacing: '2.4px' },
    lift: 10,
    wordLift: 7,
    wordBlur: 3,
  },
};

/** Son yazılan değeri elemanın üstünde tutar — aynı değeri tekrar yazmamak için. */
type PaintedSpan = HTMLElement & { _sg?: number };

/**
 * Bir kelimenin o andaki hâlini yazar.
 *
 * İki şeye dikkat, ikisi de yazının takılmasına yol açıyordu:
 *
 *  - **Değişmeyen değer yeniden yazılmaz.** Ekrandaki kelimelerin çoğu her
 *    an ya tamamen görünmez ya tamamen net; yalnızca 4-5 tanesi geçiş
 *    hâlinde. Hepsine her karede stil atamak, tarayıcıyı boşuna yeniden
 *    boyamaya zorluyordu.
 *  - **Kelime netleşince filtre TAMAMEN kaldırılır.** `blur(0px)` bırakmak
 *    filtreyi kapatmıyor: eleman filtre katmanı olmayı sürdürüyor ve her
 *    karede yeniden rasterize ediliyor. Yazı sayısı arttıkça bunun bedeli
 *    doğrudan kare süresine biniyor.
 */
function paintWord(el: PaintedSpan, o: number, lift: number, blur: number) {
  // Binde bire yuvarla: değer oturduğunda yazma tamamen durur.
  const key = Math.round(o * 1000);
  if (el._sg === key) return;
  el._sg = key;

  el.style.opacity = (o * 0.92).toFixed(3);

  // Uçlarda dönüşüm ve filtre TAMAMEN kaldırılır. Net kelimede blur(0px)
  // bırakmak filtreyi kapatmıyor; görünmez kelimede de blur zaten
  // görünmüyor ama bedeli ödeniyor. Böylece her an yalnızca geçiş
  // hâlindeki 4-5 kelime filtre taşıyor.
  if (o <= 0 || o >= 1) {
    el.style.transform = '';
    el.style.filter = '';
    return;
  }

  el.style.transform = `translateY(${((1 - o) * lift).toFixed(2)}px)`;
  el.style.filter = `blur(${((1 - o) * blur).toFixed(2)}px)`;
}

export function SceneStage({
  msgs,
  sig,
  size = 'full',
  onFrame,
  ref,
  className,
}: {
  msgs: string[];
  sig: string;
  size?: Size;
  /** Her karede çağrılır; scrub bar ve süre yazısı bununla sürülür. */
  onFrame?: (t: number, total: number, playing: boolean) => void;
  ref?: RefObject<SceneStageHandle | null>;
  className?: string;
}) {
  const m = METRICS[size];

  const frameRef = useRef<HTMLIFrameElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const msgRef = useRef<HTMLDivElement>(null);
  const sigRef = useRef<HTMLDivElement>(null);

  /** Sahnenin saati. Sahne kendi ilerletir, biz yalnızca dinleriz. */
  const t = useRef(0);
  const duration = useRef(DEFAULT_DURATION);
  const playing = useRef(true);
  // rAF döngüsü bir kez kurulur; içindeki closure eski msgs'i görmesin diye
  // güncel değerler ref üstünden okunur. Yazma işi render'da değil, her
  // render'dan SONRA çalışan bir effect'te: render sırasında ref'e yazmak
  // React'in eş zamanlı (concurrent) render'ında yarıda kesilen bir denemenin
  // değerini kalıcı bırakabiliyor.
  const live = useRef({ msgs, m, onFrame });
  useEffect(() => {
    live.current = { msgs, m, onFrame };
  });

  const send = useCallback((cmd: string, extra?: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage({ sg: 1, cmd, ...extra }, '*');
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      play: () => {
        playing.current = true;
        send('play');
      },
      pause: () => {
        playing.current = false;
        send('pause');
      },
      seek: (to: number) => {
        t.current = Math.max(0, to);
        send('seek', { t: t.current });
      },
      restart: () => {
        t.current = 0;
        playing.current = true;
        send('restart');
      },
      total: () => totalDuration(live.current.msgs, duration.current),
    }),
    [send],
  );

  // ── sahneden gelen haberler ───────────────────────────────────────────────
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.sg !== 1) return;
      if (d.type === 'ready') duration.current = d.duration || DEFAULT_DURATION;
      if (d.type === 'time') {
        duration.current = d.duration || duration.current;
        t.current = d.t;
        playing.current = !!d.playing;
      }
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, []);

  // ── yazının kareye kare sürülmesi ─────────────────────────────────────────
  useEffect(() => {
    let raf = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const { msgs: list, m: metrics, onFrame: report } = live.current;
      const panel = panelRef.current;

      const total = totalDuration(list, duration.current);
      report?.(t.current, total, playing.current);
      if (!panel) return;

      // Yazının belirmeye başladığı an — sahnenin bitişinden LEAD kadar önce.
      const begin = textStart(duration.current);
      const appear = smooth((t.current - begin) / RISE);

      panel.style.transform = `translateY(${((1 - appear) * metrics.lift).toFixed(3)}px)`;
      if (textRef.current) textRef.current.style.opacity = appear.toFixed(3);

      const holder = msgRef.current;
      if (!holder) return;

      // Yazı saati ana saatten türer; duraklatma ve ileri sarma yazıyı da
      // birlikte götürsün diye.
      const tt = Math.max(0, t.current - (begin + RISE));
      const { plan, sigStart } = textPlan(list);
      const blocks = holder.children;

      for (let bi = 0; bi < blocks.length; bi++) {
        const step = plan[bi];
        if (!step) continue;
        const local = tt - step.start;
        // Son blok sönmez, ekranda kalır; aradakiler bir sonrakine yer açar.
        const out =
          bi === blocks.length - 1 ? 0 : clamp01((local - (step.reveal + 1.6)) / 1.0);

        const spans = blocks[bi].children as HTMLCollectionOf<HTMLElement>;
        for (let j = 0; j < spans.length; j++) {
          // Kelimeler 0.2 sn arayla, her biri 0.95 sn'de netleşir.
          const o = clamp01((local - (0.7 + j * 0.2)) / 0.95) * (1 - out);
          paintWord(spans[j], o, metrics.wordLift, metrics.wordBlur);
        }
      }

      if (sigRef.current) {
        sigRef.current.style.opacity = clamp01((tt - sigStart) / 1.0).toFixed(3);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const signature = sig.trim() ? `— ${sig.trim()}` : '';

  return (
    <div className={`absolute inset-0 ${className ?? ''}`}>
      <div className="absolute inset-0 z-1">
        <iframe
          ref={frameRef}
          src={SCENE_SRC}
          title="Stargazers scene"
          className="block h-full w-full border-0"
        />
      </div>

      {/* `text-left` açıkça yazılı: bu panel ortalanmış bir bölümün içinde de
          durabiliyor (Home'un hero'su text-center) ve imza kapsayıcıdan
          hizalama miras alıp mesajın altında ortalanıyordu. */}
      <div ref={panelRef} className="pointer-events-none absolute z-2 text-left" style={m.panel}>
        <div ref={textRef} style={{ opacity: 0 }}>
          {/* Bloklar üst üste duruyor (hepsi aynı grid hücresinde): biri
              sönerken diğeri belirirken sayfa zıplamasın diye. */}
          <div
            ref={msgRef}
            className="grid"
            style={{
              font: m.msgFont,
              color: '#e9eefb',
              letterSpacing: size === 'full' ? '.6px' : '.4px',
              textWrap: 'pretty',
              textShadow: '0 2px 22px rgba(0,0,0,.65)',
            }}
          >
            {(msgs.length ? msgs : ['']).map((msg, bi) => (
              <div
                key={bi}
                className="flex flex-wrap content-start gap-x-[.3em]"
                style={{ gridArea: '1/1' }}
              >
                {words(msg).map((w, wi) => (
                  <span key={wi} className="inline-block" style={{ opacity: 0 }}>
                    {w}
                  </span>
                ))}
              </div>
            ))}
          </div>

          <div
            ref={sigRef}
            className="uppercase"
            style={{
              ...m.sig,
              color: '#9dbcff',
              opacity: 0,
              textShadow: '0 2px 18px rgba(0,0,0,.7)',
            }}
          >
            {signature}
          </div>
        </div>
      </div>
    </div>
  );
}
