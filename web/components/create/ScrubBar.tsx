'use client';

/**
 * Önizleme kontrolü: oynat/duraklat ve uzun bir çizgi.
 *
 * Çizgi tıklanan saniyeye atlar — sabit adımlarla ilerleyen bir kontrol,
 * "şu kelimenin belirdiği anı görmek" işine yaramıyordu.
 *
 * İlerleme React state'i ile değil, `paint()` ile doğrudan DOM'a yazılarak
 * güncelleniyor: saniyede 60 kez render etmenin gereği yok. Ref'ler bu yüzden
 * bileşenin kendi içinde duruyor ve dışarıya yalnızca `paint` açılıyor —
 * ref'leri prop olarak gezdirmek hem dağınık hem de render sırasında ref
 * okumak demek.
 */
import { useImperativeHandle, useRef, type RefObject } from 'react';
import { mmss } from '@/lib/timing';

export type ScrubBarHandle = {
  /** Her karede çağrılır. */
  paint: (t: number, total: number) => void;
};

export function ScrubBar({
  playing,
  onTogglePlay,
  onSeekRatio,
  ref,
}: {
  playing: boolean;
  onTogglePlay: () => void;
  /** 0..1 arası konum. Süreyle çarpmak çağıranın işi. */
  onSeekRatio: (ratio: number) => void;
  ref?: RefObject<ScrubBarHandle | null>;
}) {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLSpanElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      paint(t, total) {
        const ratio = total > 0 ? Math.min(1, Math.max(0, t / total)) * 100 : 0;
        if (fill.current) fill.current.style.width = `${ratio.toFixed(2)}%`;
        if (knob.current) knob.current.style.left = `${ratio.toFixed(2)}%`;
        if (time.current) {
          time.current.textContent = `${mmss(Math.min(t, total))} / ${mmss(total)}`;
        }
      },
    }),
    [],
  );

  const startScrub = (e: React.PointerEvent) => {
    const el = track.current;
    if (!el) return;

    const apply = (clientX: number) => {
      const r = el.getBoundingClientRect();
      onSeekRatio(Math.min(1, Math.max(0, (clientX - r.left) / r.width)));
    };

    apply(e.clientX);

    // Sürüklerken imleç çubuğun dışına çıkabilir, o yüzden dinleyici
    // pencerede; bırakınca ikisi de kalkıyor.
    const move = (ev: PointerEvent) => apply(ev.clientX);
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  return (
    <div className="flex items-center gap-3.5">
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={playing ? 'Pause' : 'Play'}
        className="grid h-[38px] w-[38px] flex-none cursor-pointer place-items-center rounded-full border border-accent/25 bg-accent/10 text-[11px] leading-none text-title transition-colors hover:border-accent/55 hover:bg-accent/30"
      >
        {playing ? '❚❚' : '▶'}
      </button>

      <div
        ref={track}
        onPointerDown={startScrub}
        className="flex h-[26px] flex-1 cursor-pointer items-center touch-none"
      >
        <div className="relative h-[3px] w-full rounded-[3px] bg-white/[.12]">
          <div ref={fill} className="absolute inset-y-0 left-0 w-0 rounded-[3px] bg-accent" />
          <div
            ref={knob}
            className="absolute top-1/2 left-0 h-[11px] w-[11px] rounded-full bg-text"
            style={{ margin: '-5.5px 0 0 -5.5px', boxShadow: '0 0 10px rgba(143,180,255,.6)' }}
          />
        </div>
      </div>

      <span
        ref={time}
        className="min-w-[76px] flex-none text-right text-xs leading-none font-light text-muted tabular-nums"
      >
        0:00 / 0:00
      </span>
    </div>
  );
}
