/**
 * Alt bilgi: telif, legal sayfaları ve iki sosyal ikon.
 * Her sayfada birebir aynı — Home dışında zemin rengi taşımıyor.
 */
import Link from 'next/link';
import { SITE } from '@/lib/site';
import { GitHubIcon, LinkedInIcon } from './icons';

const LEGAL_LINKS = [
  { href: '/legal/terms', label: 'Terms of Service' },
  { href: '/legal/privacy', label: 'Privacy Policy' },
  { href: '/legal/cookies', label: 'Cookie Policy' },
];

export function SiteFooter({ solid = true }: { solid?: boolean }) {
  return (
    <footer
      className={`relative z-1 border-t sg-hairline px-7 py-[18px] max-md:py-7 ${solid ? 'bg-bar' : ''}`}
    >
      {/* Geniş ekranda telif solda, linkler sağda. Dar ekranda hepsi alt
          alta ve ortalı — sarmalanınca satırlar birbirine karışıp
          hangisinin nereye ait olduğu okunmuyordu. */}
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-x-6 gap-y-2.5 max-md:flex-col max-md:gap-y-4 max-md:text-center">
        <span className="text-xs leading-normal font-light text-muted">
          © 2026 {SITE.author}. All rights reserved.
        </span>

        <div className="flex flex-wrap items-center gap-x-[18px] gap-y-1.5 max-md:flex-col max-md:gap-y-3.5">
          {LEGAL_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-xs leading-none font-light text-muted transition-colors hover:text-text"
            >
              {l.label}
            </Link>
          ))}

          <div className="ml-0.5 flex gap-1 max-md:mt-0.5 max-md:ml-0 max-md:gap-2">
            <a
              href={SITE.linkedin}
              target="_blank"
              rel="noopener"
              aria-label="LinkedIn"
              className="grid h-[26px] w-[26px] place-items-center rounded-[7px] text-muted transition-colors hover:bg-white/[.06] hover:text-text"
            >
              <LinkedInIcon />
            </a>
            <a
              href={SITE.github}
              target="_blank"
              rel="noopener"
              aria-label="GitHub"
              className="grid h-[26px] w-[26px] place-items-center rounded-[7px] text-muted transition-colors hover:bg-white/[.06] hover:text-text"
            >
              <GitHubIcon />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
