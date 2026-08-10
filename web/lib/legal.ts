/**
 * Legal metinleri. Üçü de aynı sayfada, üstteki sekmelerle geçiliyor.
 *
 * Bunlar avukat işi değil, projenin gerçekte ne yaptığını sade bir dille
 * anlatan metinler. Veri gerçekten saklanmaya başladığında (Supabase)
 * Privacy Policy'nin "Keeping it" ve "Third parties" başlıklarının gözden
 * geçirilmesi gerekiyor.
 */
import { SITE } from './site';

export type LegalSection = { h: string; p: string };
export type LegalDoc = { slug: string; title: string; body: LegalSection[] };

export const LEGAL_SLUGS = ['terms', 'privacy', 'cookies'] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const LEGAL_UPDATED = '9 August 2026';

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
        p: 'An email address, a password, an automatically generated username, and the text of the animations you create. Nothing else is asked of you.',
      },
      {
        h: 'Why we collect it',
        p: 'The email identifies your account and lets you reset your password. The animation text exists so the link you share has something to show.',
      },
      {
        h: 'Who can see it',
        p: 'Your email is never shown publicly. The text of an animation is visible to anyone holding its link, so treat the link as the private part.',
      },
      {
        h: 'Keeping it',
        p: `Data stays until you delete the animation or ask for the account to be removed. Write to ${SITE.email} and it will be deleted, along with every animation attached to it.`,
      },
      {
        h: 'Third parties',
        p: 'If you sign in with Google, Google tells us your email address and nothing more. No analytics and no advertising services are used on this site.',
      },
    ],
  },

  cookies: {
    slug: 'cookies',
    title: 'Cookie Policy',
    body: [
      {
        h: 'What we use',
        p: 'Only what is needed to keep you signed in. A single stored value remembers your session so you are not asked to sign in on every page.',
      },
      {
        h: 'What we do not use',
        p: 'No advertising cookies, no analytics, no third-party trackers. Nothing follows you off this site.',
      },
      {
        h: 'Turning it off',
        p: 'You can clear this storage from your browser settings at any time. Doing so signs you out; nothing else is lost.',
      },
    ],
  },
};
