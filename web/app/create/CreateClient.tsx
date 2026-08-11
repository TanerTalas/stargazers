'use client';

/**
 * Create / Edit animation.
 *
 * Solda metin, sağda önizleme. Metin birden fazla blok olabilir; her blok
 * kendi başına belirir ve bir sonraki gelmeden önce sönür — böylece uzun
 * bir mesaj tek seferde ekranı doldurmak yerine akıyor.
 *
 * Önizleme tıklanana kadar yüklenmiyor: three.js sahnesi her açılışta
 * modelleri indiriyor ve yalnızca yazı düzeltecek biri için bu gereksiz
 * bir bekleme.
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SceneStage, type SceneStageHandle } from '@/components/SceneStage';
import { EmojiField, insertAtCursor, useAutoGrow } from '@/components/create/EmojiField';
import { ScrubBar, type ScrubBarHandle } from '@/components/create/ScrubBar';
import { ArrowLeftIcon, PlayGlyph } from '@/components/icons';
import { useRequireUser } from '@/lib/hooks';
import { createAnimation, getAnimation, updateAnimation } from '@/lib/store';
import { DEFAULT_MSG, MAX_ANIMATIONS, MAX_MESSAGE, MAX_SIGNATURE, MAX_TEXTS } from '@/lib/site';

const LABEL = 'text-[11px] leading-none tracking-[2.4px] uppercase text-muted';
const HINT = 'text-xs leading-normal font-light text-faint';

function TextBlock({
  value,
  label,
  canRemove,
  onChange,
  onRemove,
}: {
  value: string;
  label: string;
  canRemove: boolean;
  onChange: (next: string) => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [picker, setPicker] = useState(false);
  useAutoGrow(ref, value);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] leading-none font-light tracking-[2px] uppercase text-faint">
          {label}
        </span>
        {/* Sayaç yalnızca sınıra yaklaşınca beliriyor. Hep görünse
            sayfadaki sakinliği bozuyor ve kimsenin ihtiyacı olmadığı
            hâlde her metin kutusuna bir rakam ekliyordu. */}
        {value.length > MAX_MESSAGE * 0.8 && (
          <span
            className={`ml-auto text-[11px] leading-none font-light tabular-nums ${
              value.length >= MAX_MESSAGE ? 'text-warn' : 'text-faint'
            }`}
          >
            {value.length} / {MAX_MESSAGE}
          </span>
        )}
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="cursor-pointer rounded-[7px] border border-[rgb(180_203_255/.22)] bg-transparent px-2.5 py-[5px] text-[11px] leading-none font-light whitespace-nowrap text-[#a9b6d0] transition-colors hover:border-accent/40 hover:bg-accent/15 hover:text-title"
          >
            Remove
          </button>
        )}
      </div>

      <div className="relative">
        <textarea
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={DEFAULT_MSG}
          maxLength={MAX_MESSAGE}
          className="sg-input min-h-[52px] resize-none overflow-hidden rounded-xl font-serif text-lg leading-[1.45]"
          style={{ padding: '13px 54px 13px 16px' }}
        />
        <EmojiField
          open={picker}
          onToggle={() => setPicker((v) => !v)}
          onClose={() => setPicker(false)}
          onPick={(emoji) => {
            insertAtCursor(ref.current, emoji, onChange);
            setPicker(false);
          }}
        />
      </div>
    </div>
  );
}

export function CreateClient({ editId }: { editId: string | null }) {
  const { user, ready } = useRequireUser();
  const router = useRouter();

  const [msgs, setMsgs] = useState<string[]>(['']);
  const [sig, setSig] = useState('');
  const [sigPicker, setSigPicker] = useState(false);
  const [loaded, setLoaded] = useState(!editId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(true);

  const sigRef = useRef<HTMLInputElement>(null);
  const stage = useRef<SceneStageHandle>(null);
  const scrub = useRef<ScrubBarHandle>(null);

  // Düzenleme: kayıtlı metni yükle. Bulunamazsa hesap sayfasına dön —
  // silinmiş bir animasyonu düzenleme ekranında tutmanın anlamı yok.
  useEffect(() => {
    if (!editId) return;
    getAnimation(editId).then((a) => {
      if (!a) {
        router.replace('/account');
        return;
      }
      setMsgs(a.msgs.length ? a.msgs : ['']);
      setSig(a.sig);
      setLoaded(true);
    });
  }, [editId, router]);

  const setMsg = (i: number, value: string) =>
    setMsgs((list) => list.map((m, j) => (j === i ? value : m)));

  const startPreview = () => {
    setMounted(true);
    setPlaying(true);
    stage.current?.restart();
  };

  const togglePlay = () => {
    if (!mounted) return startPreview();
    if (playing) stage.current?.pause();
    else stage.current?.play();
    setPlaying(!playing);
  };

  const onSeekRatio = (ratio: number) => {
    if (!mounted) {
      startPreview();
      return;
    }
    stage.current?.seek(ratio * (stage.current?.total() ?? 0));
  };

  async function save() {
    // Boş bloklar kaydedilmez; hepsi boşsa örnek cümle yazılır ki
    // paylaşılan link boş bir gökyüzüne açılmasın.
    const cleaned = msgs.map((m) => m.trim()).filter(Boolean);
    const payload = { msgs: cleaned.length ? cleaned : [DEFAULT_MSG], sig: sig.trim() };

    setSaving(true);
    setError('');
    try {
      if (editId) {
        await updateAnimation(editId, payload);
        router.push('/account');
      } else {
        const anim = await createAnimation(payload);
        router.push(`/account?created=${anim.slug}`);
      }
    } catch {
      // Tek gerçekçi hata: bu arada başka bir sekmede sınır dolmuş olması.
      setError(`You can only keep ${MAX_ANIMATIONS} animations. Delete one first.`);
      setSaving(false);
    }
  }

  if (!ready || !user || !loaded) return null;

  return (
    <main className="flex-1 px-6 pt-14 pb-[100px]">
      <div className="mx-auto max-w-[1080px]">
        <Link
          href="/account"
          className="inline-flex items-center gap-2 text-[13px] leading-none font-light text-muted hover:text-text"
        >
          <ArrowLeftIcon />
          Back to my account
        </Link>

        <h1
          className="mt-5 mb-10 font-serif font-light text-title"
          style={{ fontSize: 'clamp(30px,4vw,44px)', lineHeight: 1.15 }}
        >
          {editId ? 'Edit your animation' : 'Create your animation'}
        </h1>

        <div className="grid items-start gap-9 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
          {/* ── Sol: metin ──────────────────────────────────────────────── */}
          <div className="flex flex-col gap-[26px]">
            <div className="flex flex-col gap-3.5">
              <label className={LABEL}>Enter the text to display</label>

              {msgs.map((m, i) => (
                <TextBlock
                  key={i}
                  value={m}
                  label={msgs.length > 1 ? `Text ${i + 1}` : 'Text'}
                  canRemove={msgs.length > 1}
                  onChange={(v) => setMsg(i, v)}
                  onRemove={() => setMsgs((list) => list.filter((_, j) => j !== i))}
                />
              ))}

              {msgs.length < MAX_TEXTS && (
                <button
                  type="button"
                  onClick={() => setMsgs((list) => [...list, ''])}
                  className="sg-add flex items-center gap-2.5 self-start rounded-full px-[18px] py-2.5 text-[13px] leading-none font-light whitespace-nowrap"
                >
                  <span className="text-[17px] leading-none">+</span> Add another text
                </button>
              )}

              <span className={HINT}>
                Each text appears on its own and fades before the next one.
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <label className={LABEL}>Signature — optional</label>
              <div className="relative">
                <input
                  ref={sigRef}
                  value={sig}
                  onChange={(e) => setSig(e.target.value)}
                  placeholder="Taner"
                  maxLength={MAX_SIGNATURE}
                  className="sg-input rounded-xl tracking-[1px]"
                  style={{ padding: '14px 54px 14px 16px' }}
                />
                <EmojiField
                  align="middle"
                  open={sigPicker}
                  onToggle={() => setSigPicker((v) => !v)}
                  onClose={() => setSigPicker(false)}
                  onPick={(emoji) => {
                    insertAtCursor(sigRef.current, emoji, setSig);
                    setSigPicker(false);
                  }}
                />
              </div>
              <span className={HINT}>Appears under the message, a moment later.</span>
            </div>

            {error && (
              <p className="m-0 text-[13px] leading-snug font-light text-warn" role="alert">
                {error}
              </p>
            )}

            <div className="mt-1.5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="sg-btn px-[26px] py-[13px] text-[13px] leading-none disabled:cursor-default disabled:opacity-60"
              >
                {editId ? 'Save changes' : 'Create the link'}
              </button>
              <Link
                href="/account"
                className="sg-btn-ghost px-6 py-[13px] text-[13px] leading-none"
              >
                Cancel
              </Link>
            </div>
          </div>

          {/* ── Sağ: önizleme ───────────────────────────────────────────── */}
          <div className="flex flex-col gap-3.5">
            <div
              className="relative overflow-hidden rounded-[14px] border border-white/[.09] bg-black"
              style={{ aspectRatio: '16/10' }}
            >
              {mounted ? (
                <SceneStage
                  ref={stage}
                  msgs={msgs}
                  sig={sig}
                  size="inline"
                  onFrame={(t, total) => scrub.current?.paint(t, total)}
                />
              ) : (
                <div
                  className="absolute inset-0 grid place-items-center"
                  style={{
                    background:
                      'radial-gradient(700px 320px at 50% 0%, #14203f 0%, #080b18 55%, #04050d 100%)',
                  }}
                >
                  <button
                    type="button"
                    onClick={startPreview}
                    className="flex cursor-pointer items-center gap-3 rounded-full border border-accent/30 px-[26px] py-3.5 text-xs leading-none tracking-[1.8px] whitespace-nowrap uppercase text-text backdrop-blur-[10px] transition-colors hover:border-accent/55 hover:bg-accent/20"
                    style={{ background: 'rgba(5,6,15,.55)' }}
                  >
                    <PlayGlyph size={10} className="text-accent" />
                    Preview
                  </button>
                </div>
              )}
            </div>

            <ScrubBar
              ref={scrub}
              playing={mounted && playing}
              onTogglePlay={togglePlay}
              onSeekRatio={onSeekRatio}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
