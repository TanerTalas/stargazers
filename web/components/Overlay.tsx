'use client';

/**
 * Ortak overlay: karartılmış zemin, ortada bir kutu, sağ üstte kapatma.
 * Zemine tıklamak da Escape de kapatır — ikisi de beklenen davranış.
 */
import { useEffect, type ReactNode } from 'react';

export function Overlay({
  onClose,
  children,
  padding = '24px',
  labelledBy,
}: {
  onClose: () => void;
  children: ReactNode;
  padding?: string;
  labelledBy?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    // Arkadaki sayfa kaymasın; overlay kapanınca eski haline döner.
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={onClose}
      className="fixed inset-0 z-80 grid place-items-center backdrop-blur-lg"
      style={{ background: 'rgba(3,4,10,.86)', padding, animation: 'sg-fade .3s ease' }}
    >
      {/* Kutunun içine yapılan tıklama zemine ulaşıp overlay'i kapatmasın. */}
      <div onClick={(e) => e.stopPropagation()} className="contents">
        {children}
      </div>
    </div>
  );
}

export function CloseButton({
  onClick,
  className = '',
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className={`absolute right-3.5 top-3.5 grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-full border border-white/15 text-base leading-none font-light text-text backdrop-blur-[10px] transition-colors hover:bg-white/15 ${className}`}
      style={{ background: 'rgba(5,6,15,.6)' }}
    >
      ×
    </button>
  );
}
