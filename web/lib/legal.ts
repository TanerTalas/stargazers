/**
 * Legal metinleri. Üçü de aynı sayfada, üstteki sekmelerle geçiliyor.
 *
 * Bunlar avukat işi değil, projenin gerçekte ne yaptığını sade bir dille
 * anlatan metinler. Değeri de buradan geliyor: her cümlenin kodda bir
 * karşılığı var. Aşağıdaki maddeler nereye baktığını söylüyor —
 * davranış değişirse metin de değişmeli, yoksa metin yalan söylemeye
 * başlıyor:
 *
 *  - toplanan veri     → supabase/migrations/0001_init.sql (profiles,
 *                        animations) ve app/api/contact/route.ts
 *  - IP saklama        → lib/rate-limit.ts + migrations/0004_rate_limits.sql
 *  - üçüncü taraflar   → lib/turnstile.ts (Cloudflare), lib/mail.ts (Google),
 *                        lib/supabase/* (Supabase), barındırma (Vercel)
 *  - çerezler          → lib/supabase/client.ts (oturum httpOnly çerezde;
 *                        giriş yapılmadan önce site hiçbir çerez kurmuyor)
 *  - paylaşılan linkin → migrations/0001_init.sql, `animation_by_slug`
 *    ne gösterdiği       yalnızca `msgs` ve `sig` döndürüyor
 *
 * Metin değişince `LEGAL_UPDATED` da değişmeli.
 */
import { SITE } from './site';

export type LegalSection = { h: string; p: string };
export type LegalDoc = { slug: string; title: string; body: LegalSection[] };

export const LEGAL_SLUGS = ['terms', 'privacy', 'cookies'] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const LEGAL_UPDATED = '12 August 2026';

export const LEGAL: Record<LegalSlug, LegalDoc> = {
  terms: {
    slug: 'terms',
    title: 'Terms of Service',
    body: [
      {
        h: 'What this service is',
        p: 'Stargazers lets you write a short message, place it inside an animated night-sky scene, and share the result as a link. The service is offered as it is, free of charge, as a personal project.',
      },
      {
        h: 'Your account',
        p: 'You need an account to create animations. Keep your password to yourself. You are responsible for what happens under your account, and you may delete your animations at any time from your account page.',
      },
      {
        h: 'Your content',
        p: 'The text you write stays yours. By creating a link you allow us to store that text and show it to anyone who opens the link. Do not publish content that is unlawful, hateful, or that harasses another person.',
      },
      {
        h: 'Limits',
        p: 'Each account can hold up to two animations at a time. We may change this limit, or remove content that breaks these terms, without notice.',
      },
      {
        h: 'Availability',
        p: 'This is a personal project and may be paused, changed, or taken offline. Please do not rely on it as the only copy of anything you care about.',
      },
      { h: 'Contact', p: `Questions about these terms can go to ${SITE.email}.` },
    ],
  },

  privacy: {
    slug: 'privacy',
    title: 'Privacy Policy',
    body: [
      {
        h: 'What we collect',
        p: 'When you create an account: an email address, a password, and a username we generate for you. When you make an animation: the text you write. When you use the contact form: the name, email address, and message you type. And on every request, like any website, your IP address is visible to us.',
      },
      {
        h: 'Why we collect it',
        p: 'The email identifies your account and lets you reset your password. The animation text exists so the link you share has something to show. What you send through the contact form is there so we can read it and write back. Your IP address is counted, never profiled: it is what stops one person from flooding the forms.',
      },
      {
        h: 'Who can see it',
        p: 'Your email address is never shown publicly, not even on a shared link — that page is served by a function that returns the message and the signature and nothing else. The text of an animation is visible to anyone holding its link, so treat the link as the private part. Messages from the contact form go to one personal inbox.',
      },
      {
        h: 'Keeping it',
        p: `Your account and animations stay until you delete an animation or ask for the account to be removed; write to ${SITE.email} and it goes, along with every animation attached to it. The records used to count requests hold an IP address for about an hour and are then thrown away. A message you send through the contact form stays in the inbox it arrived in, like any other email.`,
      },
      {
        h: 'Who else touches it',
        p: 'Four companies, each for one job. Supabase stores the database and runs sign-in. Vercel hosts the site and keeps short-lived request logs that include IP addresses. Cloudflare runs the "are you human" check that sits on every form here, and receives your IP address when it does. Google delivers our email, and if you sign in with Google it tells us your email address and nothing more.',
      },
      {
        h: 'What is not happening',
        p: 'No analytics, no advertising, no tracking pixels. Nothing here is sold, rented, or handed to anyone beyond the four services above.',
      },
    ],
  },

  cookies: {
    slug: 'cookies',
    title: 'Cookie Policy',
    body: [
      {
        h: 'Before you sign in',
        p: 'Nothing. Browse the site, watch the scene, open a shared link — none of it stores anything on your device. That is why there is no cookie banner to dismiss.',
      },
      {
        h: 'After you sign in',
        p: 'One thing: your session, kept in a cookie so you are not asked to sign in again on every page. Your browser holds it; scripts on the page cannot read it.',
      },
      {
        h: 'The human check',
        p: 'Every form here — signing in, signing up, resetting a password, writing to us — loads Cloudflare Turnstile to tell people from bots. It runs in its own frame and may keep a value under Cloudflare’s domain, not ours, to remember that the check passed. It is not there to advertise to you or to follow you elsewhere.',
      },
      {
        h: 'What we do not use',
        p: 'No advertising cookies, no analytics, and nothing of ours that follows you off this site.',
      },
      {
        h: 'Turning it off',
        p: 'You can clear this storage from your browser settings at any time. Doing so signs you out; nothing else is lost.',
      },
    ],
  },
};
