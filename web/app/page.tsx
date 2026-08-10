/**
 * Home — tanıtım, üç adım, iletişim.
 * Sade tutuluyor: sahnenin kendisi zaten anlatıyor, sayfa onu boğmamalı.
 */
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SkyBackdrop } from '@/components/SkyBackdrop';
import { PreviewButton } from '@/components/home/PreviewOverlay';
import { ContactForm } from '@/components/home/ContactForm';
import { CreateCta } from '@/components/home/CreateCta';
import { GitHubIcon, LinkedInIcon, MailIcon } from '@/components/icons';
import { SITE } from '@/lib/site';

/** Adım kartlarının üstündeki küçük görseller. */
function StepArtWrite() {
  return (
    <div className="grid h-28 place-items-center rounded-[11px] border border-accent/15 bg-accent/[.07] p-[18px]">
      <div className="flex w-full flex-col items-start gap-2">
        <div className="h-[7px] w-[78%] rounded bg-text/30" />
        <div className="h-[7px] w-[54%] rounded bg-text/[.18]" />
        <div className="h-[7px] w-[32%] rounded bg-accent/45" />
      </div>
    </div>
  );
}

function StepArtWatch() {
  return (
    <div className="grid h-28 place-items-center gap-3.5 rounded-[11px] border border-accent/15 bg-accent/[.07]">
      <div className="grid h-[46px] w-[46px] place-items-center rounded-full border border-accent/50">
        <span
          className="ml-1 block h-0 w-0"
          style={{
            borderLeft: '11px solid var(--color-accent)',
            borderTop: '7px solid transparent',
            borderBottom: '7px solid transparent',
          }}
        />
      </div>
      <div
        className="h-[3px] w-[64%] rounded-[3px]"
        style={{ background: 'linear-gradient(90deg,#8fb4ff 42%,rgba(255,255,255,.14) 42%)' }}
      />
    </div>
  );
}

function StepArtShare() {
  return (
    <div className="grid h-28 place-items-center rounded-[11px] border border-accent/15 bg-accent/[.07] p-[18px]">
      <div
        className="flex items-center gap-2 rounded-full border border-accent/30 px-3.5 py-2.5 text-[11px] leading-none tracking-[1px] text-muted-2"
        style={{ background: 'rgba(5,6,15,.5)' }}
      >
        stargazers/●●●●●
        <span className="h-3.5 w-px bg-white/15" />
        <span className="text-accent">COPY</span>
      </div>
    </div>
  );
}

const STEPS = [
  {
    label: 'STEP ONE',
    title: 'Write your message',
    body: 'A line, a paragraph, a name. Add a signature if you want one.',
    art: <StepArtWrite />,
  },
  {
    label: 'STEP TWO',
    title: 'Watch it back',
    body: 'Play the whole thing in place and scrub to any moment.',
    art: <StepArtWatch />,
  },
  {
    label: 'STEP THREE',
    title: 'Send the link',
    body: 'One link, nothing to install. It opens straight into the sky.',
    art: <StepArtShare />,
  },
];

const CONTACT = [
  { href: `mailto:${SITE.email}`, label: SITE.email, icon: <MailIcon />, external: false },
  { href: SITE.linkedin, label: 'linkedin.com/in/tanertalas', icon: <LinkedInIcon size={16} />, external: true },
  { href: SITE.github, label: 'github.com/TanerTalas', icon: <GitHubIcon size={16} />, external: true },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-night">
      <SkyBackdrop />
      <SiteHeader />

      <main className="relative z-1 flex-1">
        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden px-7 pt-[130px] pb-[120px]">
          <div className="relative mx-auto flex max-w-[840px] flex-col items-center gap-[26px] text-center">
            <h1
              className="m-0 font-serif font-light tracking-[.5px] text-title-hi"
              style={{ fontSize: 'clamp(42px,7vw,86px)', lineHeight: 1.08, textWrap: 'balance' }}
            >
              Words under a sky
              <br />
              made for them
            </h1>

            <p
              className="m-0 max-w-[440px] text-base leading-[1.7] font-light text-muted-2"
              style={{ textWrap: 'pretty' }}
            >
              Write something, send a link. The stars come out for them, and your words arrive with
              the quiet.
            </p>

            <div className="mt-1.5 flex flex-wrap justify-center gap-3">
              <PreviewButton />
              <CreateCta
                signedOutLabel="Create yours"
                signedInLabel="Create yours"
                className="sg-btn-ghost px-9 py-[18px] text-[15px] leading-none"
              />
            </div>
          </div>
        </section>

        {/* ── Üç adım ───────────────────────────────────────────────────── */}
        <section className="border-t sg-hairline px-7 py-[100px]">
          <div className="mx-auto max-w-[1080px]">
            <h2
              className="m-0 mb-3.5 font-serif font-light text-title"
              style={{ fontSize: 'clamp(28px,3.6vw,42px)', lineHeight: 1.2 }}
            >
              Make the animation your own
            </h2>
            <p className="m-0 mb-[54px] max-w-[520px] text-[15px] leading-[1.7] font-light text-muted">
              The scene stays the same. The only thing you change is what it says.
            </p>

            <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
              {STEPS.map((s) => (
                <div key={s.label} className="sg-card flex flex-col gap-[18px] rounded-2xl p-[26px]">
                  {s.art}
                  <div>
                    <div className="mb-2.5 text-[11px] leading-none tracking-[2.6px] text-accent">
                      {s.label}
                    </div>
                    <h3 className="m-0 mb-2 font-serif text-xl leading-snug text-title">{s.title}</h3>
                    <p className="m-0 text-sm leading-[1.65] font-light text-muted">{s.body}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="sg-card mt-[34px] flex flex-wrap items-center justify-between gap-[22px] rounded-2xl px-[30px] py-[34px]">
              <h3 className="m-0 font-serif text-[26px] leading-[1.25] font-light text-title">
                Ready to write yours?
              </h3>
              <CreateCta
                signedOutLabel="Sign up"
                className="sg-btn px-7 py-[13px] text-[13px] leading-none"
              />
            </div>
          </div>
        </section>

        {/* ── Hakkında + iletişim ───────────────────────────────────────── */}
        <section className="border-t sg-hairline px-7 pt-[100px] pb-[110px]">
          <div className="mx-auto grid max-w-[1080px] gap-16 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            <div>
              <h2
                className="m-0 mb-4 font-serif font-light text-title"
                style={{ fontSize: 'clamp(28px,3.6vw,42px)', lineHeight: 1.2 }}
              >
                About this project
              </h2>
              <p
                className="m-0 mb-4 max-w-[460px] text-[15px] leading-[1.75] font-light text-muted-2"
                style={{ textWrap: 'pretty' }}
              >
                Stargazers started as a portfolio piece: a three.js scene about two people looking up
                at the same sky. The site around it came later, so other people could put their own
                words in it.
              </p>
              <p
                className="m-0 mb-[30px] max-w-[460px] text-[15px] leading-[1.75] font-light text-muted-2"
                style={{ textWrap: 'pretty' }}
              >
                If you liked it, I would be glad to hear from you.
              </p>

              <div className="flex max-w-[330px] flex-col items-stretch gap-2.5">
                {CONTACT.map((c) => (
                  <a
                    key={c.href}
                    href={c.href}
                    {...(c.external ? { target: '_blank', rel: 'noopener' } : {})}
                    className="sg-card-link flex items-center gap-3.5 rounded-xl py-[11px] pr-4 pl-3 text-sm leading-none text-title hover:text-title"
                  >
                    <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[9px] border border-accent/25 bg-accent/15 text-accent-hi">
                      {c.icon}
                    </span>
                    {c.label}
                  </a>
                ))}
              </div>
            </div>

            <div className="sg-card rounded-2xl p-[30px]">
              <ContactForm />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
