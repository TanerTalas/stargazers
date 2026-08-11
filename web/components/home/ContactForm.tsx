'use client';

/**
 * İletişim formu. Gönderim `/api/contact`'a gidiyor; o uç şimdilik yalnızca
 * girdiyi doğrulayıp başarı dönüyor (Resend + Turnstile sonradan takılacak).
 * Form gönderildikten sonra yerini bir teşekkür mesajına bırakır.
 */
import { useState } from 'react';
import { Turnstile, turnstileEnabled } from '../Turnstile';

type State = 'idle' | 'sending' | 'sent' | 'error';

export function ContactForm() {
  const [state, setState] = useState<State>('idle');
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState('sending');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          message: form.get('message'),
          turnstileToken: token,
        }),
      });

      if (res.ok) {
        setState('sent');
        return;
      }

      // Sunucunun söylediğini göster: "çok fazla mesaj" ile "doğrulanamadı"
      // farklı sorunlar ve kullanıcının yapacağı şey de farklı.
      const data = await res.json().catch(() => null);
      setMessage(data?.error ?? '');
      setState('error');
    } catch {
      setMessage('');
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center">
        <span className="grid h-[34px] w-[34px] place-items-center rounded-full border border-accent/40 text-accent">
          ✓
        </span>
        <p className="m-0 font-serif text-lg leading-snug text-title">Message sent</p>
        <p className="m-0 text-sm leading-relaxed font-light text-[#b7c8ec]">
          Thank you — I will reply to you soon.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
      <label className="text-[11px] leading-none tracking-[2.2px] uppercase text-[#b7c8ec]">
        Get in touch
      </label>

      <input name="name" required placeholder="Your name" className="sg-input" />
      <input name="email" type="email" required placeholder="Your email" className="sg-input" />
      <textarea
        name="message"
        required
        rows={5}
        maxLength={2000}
        placeholder="Your message"
        className="sg-input resize-y leading-relaxed"
      />

      <Turnstile onToken={setToken} />

      {state === 'error' && (
        <p className="m-0 text-[13px] leading-snug font-light text-warn" role="alert">
          {message || 'That did not go through. Please try again, or write to the address on the left.'}
        </p>
      )}

      <button
        type="submit"
        // Turnstile kuruluysa token gelmeden gönderim yok; kullanıcı boşuna
        // doldurup sunucudan ret almasın.
        disabled={state === 'sending' || (turnstileEnabled && !token)}
        className="sg-btn self-start px-6 py-3 text-[13px] leading-none disabled:cursor-default disabled:opacity-60"
      >
        {state === 'sending' ? 'Sending…' : 'Send'}
      </button>
    </form>
  );
}
