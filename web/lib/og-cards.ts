import type { Metadata } from 'next'
import { LOG_ORIGIN, SITE_ORIGIN } from '@/lib/seo'

export type OgCard = {
  label: string
  title: string
  subtitle: string
  pageTitle: string
  description: string
  origin: string
}

export const OG_SIZE = { width: 1200, height: 630 }

export const OG_CARDS = {
  signIn: {
    label: 'Call Log',
    title: 'Staff Sign In',
    subtitle: 'Shop staff sign in with a FantomWorks account.',
    pageTitle: 'Sign In — FantomWorks Call Log',
    description: 'Staff sign in for the FantomWorks Call Log.',
    origin: LOG_ORIGIN,
  },
  calls: {
    label: 'Call Log',
    title: 'Call Log',
    subtitle: 'Project submissions by status and date received.',
    pageTitle: 'Call Log — FantomWorks',
    description: 'FantomWorks project submissions by status and date received.',
    origin: LOG_ORIGIN,
  },
  email: {
    label: 'Call Log',
    title: 'Email a Lead',
    subtitle: 'Send a lead an email from a saved template.',
    pageTitle: 'Email a Lead — FantomWorks',
    description: 'Send a lead an email from a saved template.',
    origin: LOG_ORIGIN,
  },
  templates: {
    label: 'Call Log',
    title: 'Email Templates',
    subtitle: 'Staff reply templates and the confirmation email.',
    pageTitle: 'Email Templates — FantomWorks',
    description: 'Staff reply templates and the submission confirmation email.',
    origin: LOG_ORIGIN,
  },
  newLead: {
    label: 'Call Log',
    title: 'New Lead',
    subtitle: 'Enter a lead from a phone call or a walk-in.',
    pageTitle: 'New Lead · Office — FantomWorks',
    description: 'Enter a lead from a phone call or a walk-in.',
    origin: LOG_ORIGIN,
  },
  confirm: {
    label: 'Project Submissions',
    title: 'Confirm Your Submission',
    subtitle: 'Confirm the project you submitted to FantomWorks.',
    pageTitle: 'Confirm your submission — FantomWorks',
    description: 'Confirm the project you submitted to FantomWorks.',
    origin: SITE_ORIGIN,
  },
} satisfies Record<string, OgCard>

export function cardForPath(path: string): OgCard | null {
  const pathname = path.split(/[?#]/)[0].replace(/\/+$/, '')
  if (pathname === '/calls') return OG_CARDS.calls
  if (/^\/calls\/[^/]+\/email$/.test(pathname)) return OG_CARDS.email
  if (pathname === '/templates') return OG_CARDS.templates
  if (pathname === '/new') return OG_CARDS.newLead
  return null
}

export function cardMetadata(card: OgCard): Metadata {
  return {
    metadataBase: new URL(card.origin),
    title: card.pageTitle,
    description: card.description,
    openGraph: {
      type: 'website',
      siteName: 'FantomWorks',
      title: card.pageTitle,
      description: card.description,
    },
    twitter: {
      card: 'summary_large_image',
      title: card.pageTitle,
      description: card.description,
    },
  }
}
