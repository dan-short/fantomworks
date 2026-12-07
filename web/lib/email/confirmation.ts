import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { mintConfirmToken } from '@/lib/confirm-token'
import { createResendClient } from './client'
import { isEmailConfigured, mailFrom, mailReplyTo, siteUrl } from './config'
import { confirmationTokens, renderConfirmation } from './confirmation-content'
import { getConfirmationTemplate } from './template-store'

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
  const template = await getConfirmationTemplate(admin)
  const { subject, html, text } = renderConfirmation(template, confirmationTokens(firstName, vehicle), confirmUrl)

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
