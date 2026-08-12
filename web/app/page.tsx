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
import { Reveal } from '@/components/Reveal';
import { SITE } from '@/lib/site';

/** Adım kartlarının üstündeki küçük görseller. */

/**
 * Hesap sayfasındaki "+ Create an animation" kutusunun küçük bir kopyası —
 * kullanıcı oraya vardığında tıpatıp aynısını görsün diye.
 */
function StepArtStart() {
  return (
    <div className="grid h-28 place-items-center rounded-[11px] border border-accent/15 bg-accent/[.07] p-[18px]">
      <div className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-accent/30 bg-accent/[.06] py-4 text-[11px] leading-none font-light text-accent-soft">
        <span className="text-[15px] leading-none">+</span> Create an animation
      </div>
    </div>
  );
}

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

/**
 * Üç adım, kullanıcının gerçekten yaptığı sırayla: başlat, yaz, paylaş.
 *
 * Önizleme eskiden ayrı bir adımdı ama adım değil, bir özellik — akışı
 * anlatan listeye girince "izlemek zorunda mıyım?" hissi veriyordu. Şimdi
 * ikinci adımın gövdesinde bir cümle olarak duruyor.
 *
 * İlk adım hesap açmayı açıkça söylüyor: `+` düğmesi hesap sayfasında ve
 * giriş istiyor; kartta gizlersek ilk tıklamada beklenmedik bir kayıt
 * ekranı çıkıyor.
 */
const STEPS = [
  {
    label: 'STEP ONE',
    title: 'Start a new one',
    body: 'Sign up, then press + on your account page. It takes a minute.',
    art: <StepArtStart />,
  },
  {
    label: 'STEP TWO',
    title: 'Write your message',
    body: 'A line, a paragraph, a name. Add a signature if you want one, and play it back before you commit.',
    art: <StepArtWrite />,
  },
  {
    label: 'STEP THREE',
    title: 'Share the link',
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
        <section className="sg-hero relative flex items-center justify-center overflow-hidden px-7 py-20">
          <Reveal className="relative mx-auto flex max-w-[840px] flex-col items-center gap-[26px] text-center">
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
          </Reveal>
        </section>

        {/* ── Üç adım ───────────────────────────────────────────────────── */}
        <section className="border-t sg-hairline px-7 py-[100px]">
          <div className="mx-auto max-w-[1080px]">
            <Reveal from="left" className="mb-[54px]">
              <h2
                className="m-0 mb-3.5 font-serif font-light text-title"
                style={{ fontSize: 'clamp(28px,3.6vw,42px)', lineHeight: 1.2 }}
              >
                Make the animation your own
              </h2>
              <p className="m-0 max-w-[520px] text-[15px] leading-[1.7] font-light text-muted">
                The scene stays the same. The only thing you change is what it says.
              </p>
            </Reveal>

            <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
              {STEPS.map((s, i) => (
                <Reveal
                  key={s.label}
                  delay={i * 0.12}
                  className="sg-card flex flex-col gap-[18px] rounded-2xl p-[26px]"
                >
                  {s.art}
                  <div>
                    <div className="mb-2.5 text-[11px] leading-none tracking-[2.6px] text-accent">
                      {s.label}
                    </div>
                    <h3 className="m-0 mb-2 font-serif text-xl leading-snug text-title">{s.title}</h3>
                    <p className="m-0 text-sm leading-[1.65] font-light text-muted">{s.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal className="sg-card mt-[34px] flex flex-wrap items-center justify-between gap-[22px] rounded-2xl px-[30px] py-[34px] max-md:flex-col max-md:justify-center max-md:text-center">
              <h3 className="m-0 font-serif text-[26px] leading-[1.25] font-light text-title">
                Ready to write yours?
              </h3>
              <CreateCta
                signedOutLabel="Sign up"
                className="sg-btn px-7 py-[13px] text-[13px] leading-none"
              />
            </Reveal>
          </div>
        </section>

        {/* ── Hakkında + iletişim ───────────────────────────────────────── */}
        <section className="border-t sg-hairline px-7 pt-[100px] pb-[110px]">
          <div className="mx-auto grid max-w-[1080px] gap-16 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            <Reveal from="left">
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
            </Reveal>

            <Reveal from="right" fromMobile="bottom" className="sg-card rounded-2xl p-[30px]">
              <ContactForm />
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
