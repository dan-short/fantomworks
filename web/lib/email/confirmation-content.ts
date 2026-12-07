import { composeSections, escapeHtml, paragraphHtml, wrapEmailHtml, type EmailParts } from './compose'
import { fillTokens, type EmailTemplate, type TemplateTokens } from './templates'
import { shopPhone } from './config'

export const CONFIRMATION_SLUG = 'submission-confirmation'

export const CONFIRMATION_BUTTON = 'Confirm my submission'

export const DEFAULT_CONFIRMATION: EmailTemplate = {
  id: CONFIRMATION_SLUG,
  label: 'Submission Confirmation',
  blurb:
    'Sent automatically when someone submits a project online. The confirm button sits between the header and the body.',
  group: 'Move forward',
  subject: 'FantomWorks — we got your {{vehicle}}',
  header:
    '{{first}}, we received your submission for the {{vehicle}}.\n\nBefore anything else, please confirm this is a good email address for you — it is how we will reach you if Dan cannot get you by phone.',
  body: [
    'Thank you for your project submission. You have been added to the call log. If you have submitted a reasonable project with reasonable expectations, you should expect a return call typically within 2–4 weeks from Dan Short, as quickly as he can review the submissions and reach out. He is the sole reviewer and receives overwhelming requests.',
    'If you do not receive a response within four weeks, and you have accurately followed the guidelines of the project estimating tool, please call the shop during normal business hours at {{shop_phone}} and inquire about your project.',
    'If you submitted a project with an unrealistic budget based on the budget estimating tool, or you are requesting work that does not fit our shop because of year, make, or model, then you will receive a generic email stating we cannot take on your project. If you submit a project with an insulting budget, the submission will be deleted and you will not receive a response.',
    'Dan sometimes calls during the day but typically calls in the evenings between 6:00 PM and 9:30 PM EST. He will call you from a 757 area code. Only about 10% of those calls are answered because of call screening.',
    'He returns thousands of phone calls each year. If you are unable to answer when he calls and you do not return his call, he will move on to the next one. Because virtually every human in the USA has caller ID, he does not bother leaving voicemails. If you get a call from a 757 589-XXXX number in the evening, it is likely him. He may try you again on a different day according to your requested schedule, or he may email you. If he tries to contact you three times without an answer or a return call, he will delete the submission and move on.',
    'We appreciate your patience and look forward to speaking with you about your project. We strive to provide only the best in customer service, but please keep in mind we are a small crew and our ability to answer phones is limited by the personnel available.',
  ].join('\n\n'),
  footer: 'Sincerely,\nThe FantomWorks Team\n\nReplying to this email is fine — it reaches us directly.',
  suggestedStatus: null,
}

export const CONFIRMATION_TOKENS: (keyof TemplateTokens)[] = ['first', 'vehicle', 'shop_phone']

export function confirmationTokens(firstName: string, vehicle: string): TemplateTokens {
  const first = firstName.trim() || 'there'
  return {
    first,
    last: '',
    name: first,
    vehicle: vehicle.trim() || 'project',
    budget: 'the budget you gave us',
    phone: 'the number we have on file',
    shop_phone: shopPhone,
  }
}

export function renderConfirmation(
  t: EmailParts,
  tokens: TemplateTokens,
  confirmUrl: string,
): { subject: string; html: string; text: string } {
  const { header, body, footer } = composeSections({
    subject: '',
    header: fillTokens(t.header, tokens),
    body: fillTokens(t.body, tokens),
    footer: fillTokens(t.footer, tokens),
  })
  const url = escapeHtml(confirmUrl)

  const button = `<p style="margin:4px 0 24px"><a href="${url}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:4px;font-weight:600">${CONFIRMATION_BUTTON}</a></p>
<p style="margin:0 0 24px;font-size:13px;color:#555">If the button does not work, paste this into your browser:<br /><span style="word-break:break-all">${url}</span></p>`

  const html = wrapEmailHtml(
    [...header.map(paragraphHtml), button, ...body.map(paragraphHtml), ...footer.map(paragraphHtml)].join('\n'),
  )

  const text = [...header, `Confirm here: ${confirmUrl}`, ...body, ...footer].join('\n\n')

  return { subject: fillTokens(t.subject, tokens), html, text }
}
