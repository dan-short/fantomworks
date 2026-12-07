import type { Metadata } from 'next'
import { getConfirmationTemplate, getTemplates } from '@/lib/email/template-store'
import { mailFrom, siteUrl, staffMailFrom } from '@/lib/email/config'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { TemplateManager } from '@/components/fw/TemplateManager'
import { cardMetadata, OG_CARDS } from '@/lib/og-cards'

export const metadata: Metadata = cardMetadata(OG_CARDS.templates)

export default async function TemplatesPage() {
  const [templates, confirmation] = await Promise.all([getTemplates(), getConfirmationTemplate()])
  return (
    <TemplateManager
      templates={templates}
      confirmation={confirmation}
      senders={{ staff: staffMailFrom, confirmation: mailFrom }}
      sampleConfirmUrl={`${siteUrl}/confirm/example-link`}
      devMode={!isSupabaseConfigured}
    />
  )
}
