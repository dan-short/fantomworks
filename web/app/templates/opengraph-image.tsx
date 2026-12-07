import { OG_CARDS } from '@/lib/og-cards'
import { renderCard } from '@/lib/og'

export const alt = 'FantomWorks Call Log: email templates'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return renderCard(OG_CARDS.templates)
}
