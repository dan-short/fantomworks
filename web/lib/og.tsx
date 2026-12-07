import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { OG_SIZE, type OgCard } from '@/lib/og-cards'

const STEEL = '#3f4a55'
const STEEL_INK = '#e8ebee'
const ACCENT = '#c1352b'
const PAPER = '#f4f1eb'
const INK = '#211e1b'
const MUTED = '#6b655d'
const FAINT = '#9a9288'
const HAIRLINE = '#d6cfc2'

type FontWeight = 400 | 500 | 600 | 700

async function googleFont(family: string, weight: FontWeight, text: string) {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`
    const css = await (await fetch(url)).text()
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1]
    if (!src) return null
    const res = await fetch(src)
    if (!res.ok) return null
    return { name: family, data: await res.arrayBuffer(), weight, style: 'normal' as const }
  } catch {
    return null
  }
}

export async function renderCard(card: OgCard) {
  const domain = new URL(card.origin).hostname
  const displayText = `FANTOMWORKS ${card.label.toUpperCase()} ${card.title.toUpperCase()}`
  const bodyText = `${card.subtitle} ${domain}`

  const [logo, display, displayMedium, body] = await Promise.all([
    readFile(join(process.cwd(), 'public/logo.png'), 'base64'),
    googleFont('Oswald', 700, displayText),
    googleFont('Oswald', 500, displayText),
    googleFont('Inter', 400, bodyText),
  ])
  const fonts = [display, displayMedium, body].filter((f) => f !== null)
  const displayFamily = display ? 'Oswald' : 'sans-serif'
  const bodyFamily = body ? 'Inter' : 'sans-serif'

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: PAPER }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 28,
            height: 168,
            padding: '0 72px',
            background: STEEL,
          }}
        >
          <div
            style={{
              display: 'flex',
              width: 112,
              height: 112,
              borderRadius: 56,
              boxShadow: '0 4px 14px rgba(0,0,0,.35)',
              backgroundImage: `url(data:image/png;base64,${logo})`,
              backgroundSize: '112px 112px',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
            <div
              style={{
                fontFamily: displayFamily,
                fontWeight: 700,
                fontSize: 58,
                letterSpacing: '0.03em',
                color: '#ffffff',
                lineHeight: 1,
              }}
            >
              FANTOMWORKS
            </div>
            <div
              style={{
                fontFamily: displayFamily,
                fontWeight: 500,
                fontSize: 28,
                letterSpacing: '0.16em',
                color: STEEL_INK,
                opacity: 0.7,
                lineHeight: 1,
              }}
            >
              {card.label.toUpperCase()}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, padding: '64px 72px 0' }}>
          <div style={{ display: 'flex', width: 112, height: 8, background: ACCENT, marginBottom: 34 }} />
          <div
            style={{
              display: 'flex',
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: card.title.length > 18 ? 84 : 116,
              letterSpacing: '0.02em',
              color: INK,
              lineHeight: 1,
            }}
          >
            {card.title.toUpperCase()}
          </div>
          <div
            style={{
              display: 'flex',
              fontFamily: bodyFamily,
              fontSize: 36,
              color: MUTED,
              marginTop: 28,
              lineHeight: 1.35,
              maxWidth: 1000,
            }}
          >
            {card.subtitle}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            margin: '0 72px',
            padding: '22px 0 30px',
            borderTop: `2px solid ${HAIRLINE}`,
            fontFamily: bodyFamily,
            fontSize: 26,
            color: FAINT,
          }}
        >
          <div style={{ display: 'flex' }}>{domain}</div>
          <div style={{ display: 'flex', width: 64, height: 8, background: ACCENT }} />
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  )
}
