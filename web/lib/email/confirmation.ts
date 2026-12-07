import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { mintConfirmToken } from '@/lib/confirm-token'
import { createResendClient } from './client'
import { isEmailConfigured, mailFrom, mailReplyTo, siteUrl } from './config'
import { renderConfirmation } from './confirmation-content'
import { getConfirmationTemplate } from './template-store'
import { getVariables } from './variable-store'
import { LEAD_FIELDS, tokensFor, type LeadValues } from './variables'

type SendParams = {
  submissionId: number
  email: string
  firstName: string
  vehicle: string
}

export async function sendSubmissionConfirmation({
  submissionId,
  email,
  firstName,
  vehicle,
}: SendParams): Promise<{ ok: boolean; error?: string }> {
  if (!isEmailConfigured || !isSupabaseConfigured) return { ok: false, error: 'email not configured' }

  const admin = createAdminClient()
  const { token, tokenHash, expiresAt } = mintConfirmToken()

  const { data: row, error: insertError } = await admin
    .from('submission_confirmations')
    .insert({
      submission_id: submissionId,
      token_hash: tokenHash,
      email,
      expires_at: expiresAt.toISOString(),
    })
    .select('id')
    .single()

  if (insertError) return { ok: false, error: insertError.message }

  const confirmUrl = `${siteUrl}/confirm/${token}`
  const [template, variables, lead] = await Promise.all([
    getConfirmationTemplate(admin),
    getVariables(admin),
    admin.from('submissions').select(LEAD_FIELDS.join(', ')).eq('id', submissionId).maybeSingle(),
  ])
  if (lead.error) console.error('[confirmation] lead read failed, using form values', lead.error.message)
  const tokens = tokensFor(variables, (lead.data as LeadValues | null) ?? { first_name: firstName })
  if (!lead.data && vehicle.trim() && 'vehicle' in tokens) tokens.vehicle = vehicle.trim()
  const { subject, html, text } = renderConfirmation(template, tokens, confirmUrl)

  const { data, error } = await createResendClient().emails.send(
    {
      from: mailFrom,
      to: [email],
      replyTo: mailReplyTo,
      subject,
      html,
      text,
    },
    { idempotencyKey: `submission-confirmation/${submissionId}` },
  )

  if (error) {
    await admin.from('submission_confirmations').update({ send_error: error.message }).eq('id', row.id)
    return { ok: false, error: error.message }
  }

  await admin
    .from('submission_confirmations')
    .update({
      sent_at: new Date().toISOString(),
      provider_message_id: data?.id ?? null,
    })
    .eq('id', row.id)

  return { ok: true }
}
