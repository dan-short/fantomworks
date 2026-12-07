import type { Metadata } from 'next'
import { OfficeSubmissionForm } from '@/components/fw/OfficeSubmissionForm'
import { cardMetadata, OG_CARDS } from '@/lib/og-cards'

export const metadata: Metadata = cardMetadata(OG_CARDS.newLead)

export default function OfficeSubmissionPage() {
  return <OfficeSubmissionForm />
}
