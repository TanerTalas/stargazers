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
 * ── Yazı neden böyle sürülüyor ───────────────────────────────────────────
 *
 * Yazı animasyonu React state'inden geçmez, ama artık her karede JS ile de
 * çizilmez. İki ayrı katman var:
 *
 *  1. **Yerel saat.** Sahne kendi zamanını dışarıya saniyede yalnızca 20 kez
 *     yolluyor (main.js'teki 0.05 sn eşiği), oysa ekran 60 Hz. Doğrudan o
 *     değerle çizince iki karede bir hiçbir şey değişmiyor, üçüncüde
 *     zıplıyordu — yazı basamaklı akıyordu. Artık saati burada kendimiz
 *     ilerletiyoruz; sahneden geleni yalnızca sapmayı düzeltmek için
 *     kullanıyoruz.
 *  2. **Animasyonlar tarayıcının motorunda.** Hangi kelimenin ne zaman ne
 *     yapacağı bir kez tanımlanıp Web Animations API'ye veriliyor
 *     (lib/reveal.ts). Kare başına JS kalmıyor; WebGL sahnesi ana iş
 *     parçacığını tıkasa bile yazı kendi çizelgesinde akıyor.
 *
 * Buradaki rAF döngüsünün tek işi kalıyor: saati ilerletmek, animasyonların
 * sahneden kaymadığından emin olmak ve `onFrame` ile scrub bar'ı beslemek.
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
import { buildReveal, type RevealMetrics } from '@/lib/reveal';
import { DEFAULT_DURATION, textStart, totalDuration, words } from '@/lib/timing';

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

/**
 * Sahnenin saati ile animasyonların arasındaki izin verilen sapma (ms).
 * Bunu aşınca hepsi yeniden hizalanır; altında kaldıkça hiç dokunulmaz ve
 * animasyonlar tarayıcının motorunda kesintisiz akar.
 */
const RESYNC_MS = 50;

/**
 * Sahnenin saatinden bu kadar büyük bir fark, akış değil ATLAMA demektir
 * (scrub, restart ya da sahnenin geç yüklenmesi). Yumuşak düzeltmek yerine
 * doğrudan oraya zıplanır.
 */
const SNAP_S = 0.25;

/** Sapma her karede bu oranda kapatılır — gözle görülmeyen bir hizalama. */
const CATCHUP = 0.1;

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

  /**
   * Yerel saat. Sahnenin saatinin bir KOPYASI değil, kendi başına ilerleyen
   * bir saat: her karede `performance.now()` farkı kadar artıyor. Sahneden
   * gelen değer yalnızca sapmayı düzeltiyor (bkz. `onMessage`).
   */
  const t = useRef(0);
  const duration = useRef(DEFAULT_DURATION);
  const playing = useRef(true);

  /** Tarayıcıya devredilmiş kelime/blok/imza animasyonları. */
  const anims = useRef<Animation[]>([]);

  // rAF döngüsü bir kez kurulur; içindeki closure eski msgs'i görmesin diye
  // güncel değerler ref üstünden okunur. Yazma işi render'da değil, her
  // render'dan SONRA çalışan bir effect'te: render sırasında ref'e yazmak
  // React'in eş zamanlı (concurrent) render'ında yarıda kesilen bir denemenin
  // değerini kalıcı bırakabiliyor.
  const live = useRef({ msgs, m, onFrame });
  useEffect(() => {
    live.current = { msgs, m, onFrame };
  });

  /**
   * Animasyonları saatin gösterdiği ana getirir.
   *
   * Oynarken hepsi ortak bir `startTime` ile kilitlenir; sapma eşiği
   * aşılmadıkça hiç dokunulmaz, yani kareler boyunca tek bir DOM yazması
   * bile olmaz. Duraklatılmışken `currentTime` doğrudan sürülür — scrub
   * çubuğu böyle çalışıyor.
   */
  const syncAnimations = useCallback(() => {
    const list = anims.current;
    if (!list.length) return;

    // Yazının kendi saati: yazının belirmeye başladığı ana göre konum.
    // Negatif olabilir — yazı henüz başlamamış demektir.
    const phase = (t.current - textStart(duration.current)) * 1000;

    if (!playing.current) {
      for (const a of list) {
        if (a.playState !== 'paused') a.pause();
        a.currentTime = phase;
      }
      return;
    }

    const timelineNow = Number(document.timeline.currentTime ?? 0);
    const wantedStart = timelineNow - phase;
    const reference = list[0];

    // Duraklatılmış bir animasyonun `startTime`'ı null; önce oynatmak
    // gerekiyor. Ama bitmiş bir animasyonda `play()` başa sarıyor, o yüzden
    // devam ettirdiğimiz kareyi KOŞULSUZ hizalıyoruz — yoksa geç bir andan
    // devam edince kelimeler bir an baştan oynuyor.
    const resumed = reference.playState === 'paused';
    if (resumed) {
      for (const a of list) a.play();
    }

    const currentStart = reference.startTime == null ? null : Number(reference.startTime);
    if (resumed || currentStart == null || Math.abs(currentStart - wantedStart) > RESYNC_MS) {
      for (const a of list) a.startTime = wantedStart;
    }
  }, []);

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
        // Saati hemen taşı: arayüz sahnenin yankısını beklemeden tepki versin.
        t.current = Math.max(0, to);
        syncAnimations();
        send('seek', { t: t.current });
      },
      restart: () => {
        t.current = 0;
        playing.current = true;
        syncAnimations();
        send('restart');
      },
      total: () => totalDuration(live.current.msgs, duration.current),
    }),
    [send, syncAnimations],
  );

  // ── sahneden gelen haberler ───────────────────────────────────────────────
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.sg !== 1) return;
      if (d.type === 'ready') duration.current = d.duration || DEFAULT_DURATION;
      if (d.type === 'time') {
        duration.current = d.duration || duration.current;
        playing.current = !!d.playing;

        // Sahnenin saati saniyede 20 kez geliyor; onu doğrudan kullanmak
        // yazıyı basamaklı akıtıyordu. Bunun yerine yerel saati ona doğru
        // çekiyoruz: küçük fark yumuşakça kapanır, büyük fark (atlama,
        // yeniden başlatma, sahnenin geç yüklenmesi) doğrudan uygulanır.
        const drift = d.t - t.current;
        t.current += Math.abs(drift) > SNAP_S ? drift : drift * CATCHUP;
      }
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, []);

  // ── animasyonların kurulması ──────────────────────────────────────────────
  // Metin değişince (Create ekranında her tuşta) baştan kurulur: kelime
  // sayısı ve dolayısıyla bütün gecikmeler değişiyor. Animasyon sayısı
  // küçük olduğu için maliyeti önemsiz.
  //
  // Diziyi doğrudan bağımlılık yapamayız: her render'da yeni bir dizi gelip
  // animasyonlar boş yere yeniden kurulurdu. NUL ayırıcı bir mesajın içinde
  // geçemeyeceği için anahtar geri dönüştürülebilir.
  const msgsKey = msgs.join('\u0000');
  useEffect(() => {
    const panel = panelRef.current;
    const text = textRef.current;
    const holder = msgRef.current;
    const signature = sigRef.current;
    if (!panel || !text || !holder || !signature) return;

    const metrics: RevealMetrics = { lift: m.lift, wordLift: m.wordLift, wordBlur: m.wordBlur };
    anims.current = buildReveal(
      { panel, text, blocks: Array.from(holder.children) as HTMLElement[], signature },
      msgsKey.split('\u0000'),
      metrics,
    );

    // Kurulur kurulmaz doğru ana getir, yoksa bir kare baştan oynayıp
    // geri sıçrıyor.
    syncAnimations();

    return () => {
      for (const a of anims.current) a.cancel();
      anims.current = [];
    };
  }, [msgsKey, m, syncAnimations]);

  // ── saatin ilerletilmesi ──────────────────────────────────────────────────
  // Kelimelere artık burada dokunulmuyor; döngünün işi saati ilerletmek,
  // animasyonların kaymadığından emin olmak ve scrub bar'ı beslemek.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);

      // Sekme arka plana alınıp geri gelince aradaki bütün süre tek karede
      // gelir; sınırlamazsak sahne bir anda ileri sıçrıyor.
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (playing.current) t.current += dt;

      const { msgs: list, onFrame: report } = live.current;
      report?.(t.current, totalDuration(list, duration.current), playing.current);

      syncAnimations();
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [syncAnimations]);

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
