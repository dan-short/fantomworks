import type { Metadata } from 'next'
import { DEFAULT_LANDING, safeNext } from '@/lib/auth-redirect'
import { cardForPath, cardMetadata, OG_CARDS, OG_SIZE } from '@/lib/og-cards'
import { LoginForm } from './login-form'

export async function generateMetadata(props: PageProps<'/login'>): Promise<Metadata> {
  const { next } = await props.searchParams
  const target = safeNext(typeof next === 'string' ? next : '')
  const targetCard = target ? cardForPath(target) : null
  const card = targetCard ?? OG_CARDS.signIn
  const url = targetCard && target ? `${target.split(/[?#]/)[0]}/opengraph-image` : '/opengraph-image'
  const images = [{ url, ...OG_SIZE, alt: card.pageTitle }]
  const metadata = cardMetadata(card)
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images },
    twitter: { ...metadata.twitter, images },
  }
}

export default async function LoginPage(props: PageProps<'/login'>) {
  const { next } = await props.searchParams
  const destination = safeNext(typeof next === 'string' ? next : '') ?? DEFAULT_LANDING

  return (
    <main className="grid min-h-dvh place-items-center bg-stone-50 p-6 text-stone-900">
      <div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">FantomWorks</h1>
          <p className="text-sm text-stone-500">Call Log — staff sign in</p>
        </div>

        <LoginForm next={destination} />

        <p className="mt-6 text-center text-xs text-stone-400">
          Accounts are created by an administrator. No public sign-up.
        </p>
      </div>
    </main>
  )
}
