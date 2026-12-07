'use server'
import 'server-only'
import { revalidatePath } from 'next/cache'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createClient } from '@/lib/supabase/server'
import { getConfirmationTemplate, getTemplates } from '@/lib/email/template-store'
import { toVariableRow } from '@/lib/email/variable-store'
import {
  BUILTIN_KEYS,
  DEFAULT_VARIABLES,
  VARIABLE_KEY_PATTERN,
  isLeadField,
  variableKeysIn,
  type EmailVariable,
  type VariableFormat,
  type VariableKind,
} from '@/lib/email/variables'

export type VariableResult = { ok: true } | { ok: false; error: string }

const READ_ONLY = 'Variables are read-only until Supabase is configured.'
const KINDS: VariableKind[] = ['field', 'combine', 'text']
const FORMATS: VariableFormat[] = ['typed', 'money', 'title']

function clean(v: EmailVariable): EmailVariable | string {
  const key = v.key.trim()
  if (!VARIABLE_KEY_PATTERN.test(key)) return 'Use lower case letters, numbers and _ for the name, starting with a letter.'
  if (!KINDS.includes(v.kind)) return 'Pick where the value comes from.'
  const fields = [...new Set(v.fields.filter(isLeadField))]
  const text = v.text.slice(0, 500)
  if (v.kind === 'text' && !text.trim()) return 'A fixed text variable needs its text.'
  if (v.kind !== 'text' && fields.length === 0) return 'Pick at least one lead field.'
  return {
    key,
    label: v.label.trim().slice(0, 80) || key,
    kind: v.kind,
    fields: v.kind === 'text' ? [] : v.kind === 'field' ? fields.slice(0, 1) : fields,
    separator: v.separator.slice(0, 10),
    text: v.kind === 'text' ? text : '',
    format: FORMATS.includes(v.format) ? v.format : 'typed',
    fallback: v.fallback.slice(0, 200),
    builtin: BUILTIN_KEYS.includes(key),
  }
}

async function client() {
  if (!isSupabaseConfigured) return null
  return createClient()
}

async function templatesUsing(key: string) {
  const [templates, confirmation] = await Promise.all([getTemplates(), getConfirmationTemplate()])
  return [...templates, confirmation]
    .filter((t) => [t.subject, t.header, t.body, t.footer].some((part) => variableKeysIn(part).includes(key)))
    .map((t) => t.label)
}

function done() {
  revalidatePath('/templates')
  revalidatePath('/calls')
}

export async function saveVariable(variable: EmailVariable, originalKey: string | null): Promise<VariableResult> {
  const v = clean(variable)
  if (typeof v === 'string') return { ok: false, error: v }

  const supabase = await client()
  if (!supabase) return { ok: false, error: READ_ONLY }

  if (originalKey && originalKey !== v.key) {
    if (BUILTIN_KEYS.includes(originalKey)) return { ok: false, error: 'Built-in variables keep their names.' }
    const used = await templatesUsing(originalKey)
    if (used.length) return { ok: false, error: `{{${originalKey}}} is used in ${used.join(', ')}. Keep the name, or take it out of those templates first.` }
  }
  if (!originalKey && BUILTIN_KEYS.includes(v.key)) return { ok: false, error: `{{${v.key}}} already exists.` }

  const now = new Date().toISOString()
  if (originalKey) {
    const { data, error } = await supabase
      .from('email_variables')
      .update({ ...toVariableRow(v), updated_at: now })
      .eq('key', originalKey)
      .select('key')
    if (error) return { ok: false, error: error.code === '23505' ? `{{${v.key}}} already exists.` : error.message }
    if (data.length > 0) {
      done()
      return { ok: true }
    }
  }

  const { data: last } = await supabase
    .from('email_variables')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()
  const { error } = await supabase
    .from('email_variables')
    .insert({ ...toVariableRow(v), sort_order: (last?.sort_order ?? -1) + 1, updated_at: now })
  if (error) return { ok: false, error: error.code === '23505' ? `{{${v.key}}} already exists.` : error.message }

  done()
  return { ok: true }
}

export async function resetVariable(key: string): Promise<VariableResult> {
  const original = DEFAULT_VARIABLES.find((v) => v.key === key)
  if (!original) return { ok: false, error: 'Only built-in variables have a default to restore.' }

  const supabase = await client()
  if (!supabase) return { ok: false, error: READ_ONLY }

  const { error } = await supabase
    .from('email_variables')
    .upsert(
      { ...toVariableRow(original), sort_order: DEFAULT_VARIABLES.indexOf(original), updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    )
  if (error) return { ok: false, error: error.message }

  done()
  return { ok: true }
}

export async function deleteVariable(key: string): Promise<VariableResult> {
  if (BUILTIN_KEYS.includes(key)) return { ok: false, error: 'Built-in variables cannot be deleted.' }

  const supabase = await client()
  if (!supabase) return { ok: false, error: READ_ONLY }

  const used = await templatesUsing(key)
  if (used.length) return { ok: false, error: `{{${key}}} is used in ${used.join(', ')}. Take it out of those templates first.` }

  const { error } = await supabase.from('email_variables').delete().eq('key', key)
  if (error) return { ok: false, error: error.message }

  done()
  return { ok: true }
}
