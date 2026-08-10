'use client';

/**
 * Emoji seçici. Metin alanının sağ üstüne oturur, seçilen emojiyi imlecin
 * bulunduğu yere yazar — sonuna eklemek, cümlenin ortasına bir kalp koymak
 * isteyeni engelliyordu.
 */
import { useEffect, useRef, type RefObject } from 'react';

const EMOJI = ['❤️', '🤍', '💫', '✨', '⭐', '🌙', '🫶', '👍', '🥹', '🌸', '🎂', '🎉'];

/**
 * Seçilen emojiyi alanın imlecine yerleştirir ve imleci emojinin arkasına
 * taşır. React değeri kontrol ettiği için imleci elle geri koymak şart:
 * yoksa her eklemeden sonra imleç metnin sonuna atlıyor.
 */
export function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  emoji: string,
  onChange: (next: string) => void,
) {
  if (!el) return;
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;

  onChange(el.value.slice(0, start) + emoji + el.value.slice(end));

  requestAnimationFrame(() => {
    el.focus();
    const pos = start + emoji.length;
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      /* bazı tarayıcılarda number/email alanlarında desteklenmiyor */
    }
  });
}

export function EmojiField({
  open,
  onToggle,
  onClose,
  onPick,
  /** Dikey konum: textarea'da üste sabit, tek satırlık alanda ortalanmış. */
  align = 'top',
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onPick: (emoji: string) => void;
  align?: 'top' | 'middle';
}) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', onDown);
      removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <div ref={wrap}>
      <button
        type="button"
        onClick={onToggle}
        aria-label="Insert an emoji"
        aria-expanded={open}
        className="absolute right-[9px] grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-[9px] border border-[rgb(180_203_255/.16)] bg-white/[.045] text-base leading-none text-accent-hi transition-colors hover:border-accent/45 hover:bg-accent/25 hover:text-title"
        style={align === 'top' ? { top: 9 } : { top: '50%', transform: 'translateY(-50%)' }}
      >
        ☺
      </button>

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+8px)] z-20 grid gap-1 rounded-xl border border-white/[.12] p-2 backdrop-blur-[14px]"
          style={{
            gridTemplateColumns: 'repeat(6,34px)',
            background: 'rgba(12,14,22,.96)',
            boxShadow: '0 16px 44px rgba(0,0,0,.6)',
          }}
        >
          {EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => onPick(e)}
              className="h-[34px] w-[34px] cursor-pointer rounded-lg border-0 bg-transparent text-lg leading-none transition-colors hover:bg-white/[.09]"
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Metin uzadıkça kutuyu büyütür — kaydırma çubuğu çıkmasın. */
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [ref, value]);
}
