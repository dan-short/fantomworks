import type { Metadata } from 'next'
import { getConfirmationTemplate, getTemplates } from '@/lib/email/template-store'
import { mailFrom, siteUrl, staffMailFrom } from '@/lib/email/config'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { TemplateManager } from '@/components/fw/TemplateManager'
import { cardMetadata, OG_CARDS } from '@/lib/og-cards'
import { getVariables } from '@/lib/email/variable-store'

export const metadata: Metadata = cardMetadata(OG_CARDS.templates)

export default async function TemplatesPage(props: PageProps<'/templates'>) {
  const { view } = await props.searchParams
  const [templates, confirmation, variables] = await Promise.all([
    getTemplates(),
    getConfirmationTemplate(),
    getVariables(),
  ])
  return (
    <TemplateManager
      templates={templates}
      confirmation={confirmation}
      variables={variables}
      initialView={view === 'variables' ? 'variables' : 'templates'}
      senders={{ staff: staffMailFrom, confirmation: mailFrom }}
      sampleConfirmUrl={`${siteUrl}/confirm/example-link`}
      devMode={!isSupabaseConfigured}
    />
  )
}
