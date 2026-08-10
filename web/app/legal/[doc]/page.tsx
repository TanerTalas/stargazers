import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { LEGAL, LEGAL_SLUGS, LEGAL_UPDATED, type LegalSlug } from '@/lib/legal';

/** Üç metin de sabit; build sırasında üretilsinler. */
export function generateStaticParams() {
  return LEGAL_SLUGS.map((doc) => ({ doc }));
}

function isLegalSlug(value: string): value is LegalSlug {
  return (LEGAL_SLUGS as readonly string[]).includes(value);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ doc: string }>;
}): Promise<Metadata> {
  const { doc } = await params;
  if (!isLegalSlug(doc)) return {};
  return { title: LEGAL[doc].title };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!isLegalSlug(doc)) notFound();

  const current = LEGAL[doc];

  return (
    <div className="flex min-h-screen flex-col bg-night">
      <SiteHeader variant="back" sticky={false} />

      <main className="flex-1 px-6 pt-16 pb-[110px]">
        <div className="mx-auto max-w-[680px]">
          {/* Sekmeler gerçek bağlantı: üç metnin de kendi adresi olsun ki
              footer'dan ya da dışarıdan doğrudan gelinebilsin. */}
          <div className="mb-11 flex flex-wrap gap-2">
            {LEGAL_SLUGS.map((slug) => {
              const on = slug === doc;
              return (
                <Link
                  key={slug}
                  href={`/legal/${slug}`}
                  aria-current={on ? 'page' : undefined}
                  className={`rounded-full px-4 py-[9px] text-xs leading-none tracking-[.4px] whitespace-nowrap transition-colors ${
                    on
                      ? 'border border-accent bg-accent text-ink'
                      : 'border border-white/10 bg-white/[.03] text-muted hover:text-text'
                  }`}
                >
                  {LEGAL[slug].title}
                </Link>
              );
            })}
          </div>

          <h1
            className="m-0 mb-2 font-serif font-light text-title"
            style={{ fontSize: 'clamp(30px,4vw,44px)', lineHeight: 1.15 }}
          >
            {current.title}
          </h1>
          <p className="m-0 mb-11 text-[13px] leading-none font-light text-faint">
            Last updated {LEGAL_UPDATED}
          </p>

          <div className="flex flex-col gap-[34px]">
            {current.body.map((s) => (
              <div key={s.h}>
                <h2 className="m-0 mb-2.5 font-serif text-xl leading-snug text-title">{s.h}</h2>
                <p
                  className="m-0 text-[15px] leading-[1.75] font-light text-muted-2"
                  style={{ textWrap: 'pretty' }}
                >
                  {s.p}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <SiteFooter solid={false} />
    </div>
  );
}
