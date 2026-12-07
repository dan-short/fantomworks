import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createClient } from '@/lib/supabase/server'
import {
  BUILTIN_KEYS,
  DEFAULT_VARIABLES,
  isLeadField,
  type EmailVariable,
  type VariableFormat,
  type VariableKind,
} from './variables'

type Row = {
  key: string
  label: string
  kind: string
  fields: string[] | null
  separator: string
  fixed_text: string
  format: string
  fallback: string
  sort_order: number
}

const COLS = 'key, label, kind, fields, separator, fixed_text, format, fallback, sort_order'
const KINDS: VariableKind[] = ['field', 'combine', 'text']
const FORMATS: VariableFormat[] = ['typed', 'money', 'title']

function toVariable(row: Row): EmailVariable {
  return {
    key: row.key,
    label: row.label,
    kind: KINDS.includes(row.kind as VariableKind) ? (row.kind as VariableKind) : 'field',
    fields: (row.fields ?? []).filter(isLeadField),
    separator: row.separator,
    text: row.fixed_text,
    format: FORMATS.includes(row.format as VariableFormat) ? (row.format as VariableFormat) : 'typed',
    fallback: row.fallback,
    builtin: BUILTIN_KEYS.includes(row.key),
  }
}

export function toVariableRow(v: EmailVariable) {
  return {
    key: v.key,
    label: v.label,
    kind: v.kind,
    fields: v.fields,
    separator: v.separator,
    fixed_text: v.text,
    format: v.format,
    fallback: v.fallback,
    builtin: BUILTIN_KEYS.includes(v.key),
  }
}

export async function getVariables(client?: SupabaseClient): Promise<EmailVariable[]> {
  if (!isSupabaseConfigured) return DEFAULT_VARIABLES

  const supabase = client ?? (await createClient())
  const { data, error } = await supabase.from('email_variables').select(COLS).order('sort_order').order('key')

  if (error) {
    console.error('[variables] read failed, falling back to defaults', error.message)
    return DEFAULT_VARIABLES
  }

  if (!data || data.length === 0) {
    const { error: seedError } = await supabase
      .from('email_variables')
      .insert(DEFAULT_VARIABLES.map((v, i) => ({ ...toVariableRow(v), sort_order: i })))
    if (seedError) console.error('[variables] seed failed', seedError.message)
    return DEFAULT_VARIABLES
  }

  const stored = (data as Row[]).map(toVariable)
  const missing = DEFAULT_VARIABLES.filter((d) => !stored.some((v) => v.key === d.key))
  return [...stored, ...missing]
}
