import { shopPhone } from './config'

export type VariableKind = 'field' | 'combine' | 'text'
export type VariableFormat = 'typed' | 'money' | 'title'

export const LEAD_FIELD_GROUPS = [
  {
    name: 'Contact',
    fields: [
      { key: 'first_name', label: 'First name' },
      { key: 'last_name', label: 'Last name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'alt_phone', label: 'Other phone' },
      { key: 'call_schedule', label: 'Best time to call' },
    ],
  },
  {
    name: 'Location',
    fields: [
      { key: 'street', label: 'Street' },
      { key: 'city', label: 'City' },
      { key: 'zipcode', label: 'Zip code' },
      { key: 'state_country', label: 'State or country' },
      { key: 'time_zone', label: 'Time zone' },
      { key: 'distance_miles', label: 'Distance in miles' },
    ],
  },
  {
    name: 'Vehicle',
    fields: [
      { key: 'year', label: 'Year' },
      { key: 'make', label: 'Make' },
      { key: 'model', label: 'Model' },
    ],
  },
  {
    name: 'Project',
    fields: [
      { key: 'budget', label: 'Budget' },
      { key: 'project_start', label: 'Project start' },
      { key: 'project_description', label: 'Project description' },
      { key: 'received_date', label: 'Date received' },
    ],
  },
] as const

export type LeadField = (typeof LEAD_FIELD_GROUPS)[number]['fields'][number]['key']

export const LEAD_FIELDS: LeadField[] = LEAD_FIELD_GROUPS.flatMap((g) => g.fields.map((f) => f.key))

export type LeadValues = Partial<Record<LeadField, string | number | null>>

export type EmailVariable = {
  key: string
  label: string
  kind: VariableKind
  fields: LeadField[]
  separator: string
  text: string
  format: VariableFormat
  fallback: string
  builtin: boolean
}

const base = { separator: ' ', text: '', format: 'typed' as VariableFormat, fallback: '', builtin: true }

export const DEFAULT_VARIABLES: EmailVariable[] = [
  { ...base, key: 'first', label: 'First name', kind: 'field', fields: ['first_name'], fallback: 'there' },
  { ...base, key: 'last', label: 'Last name', kind: 'field', fields: ['last_name'] },
  { ...base, key: 'name', label: 'Full name', kind: 'combine', fields: ['first_name', 'last_name'], fallback: 'there' },
  { ...base, key: 'vehicle', label: 'Year make model', kind: 'combine', fields: ['year', 'make', 'model'], fallback: 'project' },
  { ...base, key: 'budget', label: 'Budget', kind: 'field', fields: ['budget'], format: 'money', fallback: 'the budget you gave us' },
  { ...base, key: 'phone', label: 'Their phone', kind: 'field', fields: ['phone'], fallback: 'the number we have on file' },
  { ...base, key: 'shop_phone', label: 'Shop phone', kind: 'text', fields: [], text: shopPhone },
]

export const BUILTIN_KEYS = DEFAULT_VARIABLES.map((v) => v.key)

export const SAMPLE_LEAD: LeadValues = {
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane.doe@example.com',
  phone: '(555) 010-0199',
  call_schedule: 'Evenings',
  street: '100 Main St',
  city: 'Norfolk',
  zipcode: '23517',
  state_country: 'VA',
  time_zone: 'Eastern',
  distance_miles: 12,
  year: '1967',
  make: 'Ford',
  model: 'Mustang',
  budget: 45000,
  project_start: 'Spring',
  project_description: 'Full restoration',
  received_date: '2026-11-30',
}

export const VARIABLE_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/

export function isLeadField(f: string): f is LeadField {
  return (LEAD_FIELDS as string[]).includes(f)
}

function formatValue(raw: string | number | null | undefined, format: VariableFormat) {
  if (raw === null || raw === undefined) return ''
  const value = String(raw).trim()
  if (!value) return ''
  if (format === 'money') {
    const n = Number(value)
    return Number.isFinite(n) ? `$${n.toLocaleString('en-US')}` : value
  }
  if (format === 'title') return value.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
  return value
}

export function resolveVariable(v: EmailVariable, lead: LeadValues): string {
  if (v.kind === 'text') return v.text
  const fields = v.kind === 'field' ? v.fields.slice(0, 1) : v.fields
  const value = fields
    .map((f) => formatValue(lead[f], v.format))
    .filter(Boolean)
    .join(v.kind === 'combine' ? v.separator : '')
  return value || v.fallback
}

export function tokensFor(variables: EmailVariable[], lead: LeadValues): Record<string, string> {
  return Object.fromEntries(variables.map((v) => [v.key, resolveVariable(v, lead)]))
}

export function variableKeysIn(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])
}
