'use client';

/**
 * "Preview the scene" — sahneyi 16:9 bir kutuda, örnek bir yazıyla gösterir.
 *
 * Kontrol yok: bu, paylaşılan linki açan birinin göreceğinin birebir aynısı
 * olsun diye. Sahne oynar, biter, yazı belirir, imza gelir. Araya bir scrub
 * bar koymak beklemeyi kısaltırdı ama gösterdiği şey artık gerçek deneyim
 * olmazdı.
 *
 * Yazı katmanı Create ekranındaki önizlemeyle aynı bileşenden (`SceneStage`)
 * geliyor; kutuya oturan ölçüler için `size="inline"`.
 */
import { useState } from 'react';
import { EXAMPLE_ANIMATION } from '@/lib/site';
import { SceneStage } from '../SceneStage';
import { CloseButton, Overlay } from '../Overlay';

export function PreviewButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="sg-cta">
        Preview the scene
      </button>

      {open && (
        <Overlay onClose={() => setOpen(false)} padding="4vh 4vw">
          <div
            className="relative w-[min(1100px,100%)] overflow-hidden rounded-2xl border border-white/10 bg-black"
            style={{
              aspectRatio: '16/9',
              boxShadow: '0 40px 120px rgba(0,0,0,.7)',
              // Yazı ekrana değil bu kutuya göre ölçeklensin (cqw).
              containerType: 'inline-size',
            }}
          >
            <SceneStage
              msgs={[...EXAMPLE_ANIMATION.msgs]}
              sig={EXAMPLE_ANIMATION.sig}
              size="preview"
            />
            {/* Sahne z-1, yazı z-2; kapatma düğmesi ikisinin de üstünde kalmalı. */}
            <CloseButton onClick={() => setOpen(false)} className="z-10" />
          </div>
        </Overlay>
      )}
    </>
  );
}
