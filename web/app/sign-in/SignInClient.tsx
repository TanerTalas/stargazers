'use client';

/**
 * Tek sayfada beş görünüm: giriş, kayıt, kod doğrulama, şifre sıfırlama
 * isteği ve yeni şifre. Ayrı rotalara bölmedim — kullanıcı bunların arasında
 * ileri geri geziyor ve her seferinde sayfa yenilenmesi akışı kesiyor.
 *
 * Kod doğrulama iki yerden geliniyor (kayıt ve şifre sıfırlama), bu yüzden
 * "kod onaylandıktan sonra nereye gidilecek" ayrı bir durumda tutuluyor.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  requestPasswordReset,
  resetPassword,
  signIn,
  signInWithGoogle,
  signUp,
  verifyCode,
  verifyRecoveryCode,
} from '@/lib/store';
import { GoogleIcon } from '@/components/icons';
import { Turnstile, turnstileEnabled } from '@/components/Turnstile';
import { MAX_OTP } from '@/lib/site';

type View = 'signin' | 'signup' | 'code' | 'forgot' | 'reset';

const H1 = 'm-0 font-serif text-[32px] leading-tight font-light text-title';
const PRIMARY = 'sg-btn w-full rounded-[10px] py-[13px] text-[13px] leading-none';
const QUIET =
  'cursor-pointer self-center border-0 bg-transparent text-[13px] leading-none font-light text-muted transition-colors hover:text-text';

function GoogleButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border border-[rgb(180_203_255/.15)] bg-white/[.04] py-[13px] text-[13px] leading-none text-title transition-colors hover:border-accent/30 hover:bg-white/[.08]"
    >
      <GoogleIcon className="opacity-85" />
      Continue with Google
    </button>
  );
}

export function SignInClient({ initialTab }: { initialTab: 'signin' | 'signup' }) {
  const router = useRouter();
  const [view, setView] = useState<View>(initialTab);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  /** Kod ekranına nereden gelindi: kayıttan mı, şifre sıfırlamadan mı. */
  const [codeReason, setCodeReason] = useState<'signup' | 'forgot'>('signup');
  const [resendLabel, setResendLabel] = useState('Send it again');
  /**
   * Turnstile jetonu. Supabase'de captcha açıldığında GİRİŞ dahil bütün
   * auth çağrıları jeton istiyor, o yüzden tek bir yerde tutulup üç forma
   * da veriliyor. Jeton bir kez kullanılıyor: başarısız denemeden sonra
   * widget'ı sıfırlamak için `formKey` artırılıyor.
   */
  const [token, setToken] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  const go = (next: View) => {
    setView(next);
    setError('');
  };

  /** Formu gönderirken hem "busy" hem hata yönetimini tek yerde tut. */
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      // Supabase'in mesajları kullanıcıya doğrudan gösterilebilecek
      // kadar anlaşılır ("Invalid login credentials", "User already
      // registered"). Hepsini "bir şeyler ters gitti"ye çevirmek,
      // kullanıcının düzeltebileceği hatayı da gizliyordu.
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong.');
      // Turnstile jetonu tek kullanımlık; başarısız denemeden sonra
      // widget yenilenmezse ikinci deneme kesin başarısız oluyor.
      setToken(null);
      setFormKey((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const onSignIn = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      await signIn(String(f.get('id') ?? ''), String(f.get('pw') ?? ''), token);
      router.push('/account');
    });
  };

  // Google'a yönlendirme tarayıcı tarafından yapılıyor; buradan ayrıca
  // gezinmeye çalışmak yönlendirmeyle yarışıyor.
  const onGoogle = () => run(() => signInWithGoogle());

  const onSignUp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') ?? '');
    if (f.get('pw') !== f.get('pw2')) {
      setError('The two passwords do not match.');
      return;
    }
    run(async () => {
      const { needsCode } = await signUp(email, String(f.get('pw') ?? ''), token);

      // E-posta doğrulaması kapalıysa Supabase oturumu doğrudan veriyor;
      // kullanıcıyı olmayan bir kodu beklemeye bırakmanın anlamı yok.
      if (!needsCode) {
        router.push('/account');
        return;
      }

      setPendingEmail(email);
      setCodeReason('signup');
      setResendLabel('Send it again');
      go('code');
    });
  };

  const onForgot = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    run(async () => {
      await requestPasswordReset(email, token);
      setPendingEmail(email);
      setCodeReason('forgot');
      setResendLabel('Send it again');
      go('code');
    });
  };

  const onCode = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') ?? '');
    run(async () => {
      if (codeReason === 'signup') {
        await verifyCode(pendingEmail, code);
        router.push('/account');
      } else {
        // Şifre sıfırlamada kod BURADA doğrulanmalı: yeni parolayı
        // yazabilmek için önce o kodun açtığı oturum gerekiyor.
        await verifyRecoveryCode(pendingEmail, code);
        go('reset');
      }
    });
  };

  const onReset = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('pw') !== f.get('pw2')) {
      setError('The two passwords do not match.');
      return;
    }
    run(async () => {
      await resetPassword(String(f.get('pw') ?? ''));
      go('signin');
    });
  };

  const errorLine = error ? (
    <p className="m-0 text-[13px] leading-snug font-light text-warn" role="alert">
      {error}
    </p>
  ) : null;

  const tab = (on: boolean) =>
    `cursor-pointer rounded-full border-0 px-4 py-2.5 text-[13px] leading-none tracking-[.4px] transition-colors ${
      on ? 'bg-accent text-ink' : 'bg-transparent text-muted hover:text-text'
    }`;

  return (
    <div className="w-full max-w-[400px]">
      {(view === 'signin' || view === 'signup') && (
        <div className="sg-card mb-[34px] grid grid-cols-2 gap-1.5 rounded-full p-[5px]">
          <button type="button" onClick={() => go('signin')} className={tab(view === 'signin')}>
            Sign in
          </button>
          <button type="button" onClick={() => go('signup')} className={tab(view === 'signup')}>
            Sign up
          </button>
        </div>
      )}

      {view === 'signin' && (
        <form onSubmit={onSignIn} className="flex flex-col gap-3.5">
          <h1 className={`${H1} mb-1.5`}>Welcome back</h1>
          <input name="id" required placeholder="Email or username" className="sg-input" />
          <input name="pw" type="password" required placeholder="Password" className="sg-input" />
          <Turnstile key={formKey} onToken={setToken} />
          {errorLine}
          <button type="submit" disabled={busy || (turnstileEnabled && !token)} className={PRIMARY}>
            Sign in
          </button>
          <GoogleButton onClick={onGoogle} />
          <button type="button" onClick={() => go('forgot')} className={`${QUIET} mt-1`}>
            Forgot password?
          </button>
        </form>
      )}

      {view === 'signup' && (
        <form onSubmit={onSignUp} className="flex flex-col gap-3.5">
          <h1 className={`${H1} mb-1.5`}>Create an account</h1>
          <input name="email" type="email" required placeholder="Email" className="sg-input" />
          <input name="pw" type="password" required placeholder="Password" className="sg-input" />
          <input
            name="pw2"
            type="password"
            required
            placeholder="Confirm password"
            className="sg-input"
          />
          <Turnstile key={formKey} onToken={setToken} />
          {errorLine}
          <button type="submit" disabled={busy || (turnstileEnabled && !token)} className={PRIMARY}>
            Create account
          </button>
          <GoogleButton onClick={onGoogle} />
        </form>
      )}

      {view === 'code' && (
        <form onSubmit={onCode} className="flex flex-col gap-4">
          <h1 className={`${H1} mb-0.5`}>Check your inbox</h1>
          <p className="m-0 text-sm leading-relaxed font-light text-muted">
            We sent a six-digit code to <span className="text-text">{pendingEmail}</span>. Did the
            code arrive?
          </p>
          <input
            name="code"
            required
            inputMode="numeric"
            maxLength={MAX_OTP}
            placeholder={'0'.repeat(MAX_OTP)}
            autoComplete="one-time-code"
            // Harf aralığı sekiz hane sığsın diye daraltıldı; dokuz
            // piksellik aralıkta son haneler kutunun dışına taşıyordu.
            className="sg-input text-center text-[22px] leading-none tracking-[6px]"
            style={{ padding: 15 }}
          />
          {errorLine}
          <button type="submit" disabled={busy} className={PRIMARY}>
            Confirm
          </button>
          <button
            type="button"
            onClick={() => setResendLabel('A new code is on its way')}
            className={QUIET}
          >
            {resendLabel}
          </button>
        </form>
      )}

      {view === 'forgot' && (
        <form onSubmit={onForgot} className="flex flex-col gap-4">
          <h1 className={`${H1} mb-0.5`}>Reset your password</h1>
          <p className="m-0 text-sm leading-relaxed font-light text-muted">
            Enter the email on your account and we will send you a code.
          </p>
          <input name="email" type="email" required placeholder="Email" className="sg-input" />
          <Turnstile key={formKey} onToken={setToken} />
          {errorLine}
          <button type="submit" disabled={busy || (turnstileEnabled && !token)} className={PRIMARY}>
            Send code
          </button>
          <button type="button" onClick={() => go('signin')} className={QUIET}>
            Back to sign in
          </button>
        </form>
      )}

      {view === 'reset' && (
        <form onSubmit={onReset} className="flex flex-col gap-4">
          <h1 className={`${H1} mb-0.5`}>New password</h1>
          <input name="pw" type="password" required placeholder="New password" className="sg-input" />
          <input
            name="pw2"
            type="password"
            required
            placeholder="Confirm new password"
            className="sg-input"
          />
          {errorLine}
          <button type="submit" disabled={busy} className={PRIMARY}>
            Reset password
          </button>
        </form>
      )}
    </div>
  );
}
