'use client';

/**
 * "Create yours" bağlantısı. Giriş yapılmışsa doğrudan editöre, yapılmamışsa
 * kayıt sekmesine gider — kullanıcıyı önce boş bir editöre sokup sonra
 * kaydederken girişe yollamak, yazdığını kaybettirme riski taşıyor.
 */
import Link from 'next/link';
import { useSession } from '@/lib/hooks';

export function CreateCta({
  className,
  signedOutLabel,
  signedInLabel = 'Create an animation',
}: {
  className: string;
  /** Giriş yapılmamışken yazan metin; hero'da "Create yours", şeritte "Sign up". */
  signedOutLabel: string;
  signedInLabel?: string;
}) {
  const { user, ready } = useSession();
  const href = user ? '/create' : '/sign-in?tab=signup';

  return (
    <Link href={href} className={className}>
      {/* Oturum okunana kadar giriş yapılmamış hâlin yazısı duruyor: buton
          boş kalmasın, ama okunduktan sonra doğru yere gitsin. */}
      {ready && user ? signedInLabel : signedOutLabel}
    </Link>
  );
}
