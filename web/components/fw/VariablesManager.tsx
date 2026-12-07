'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CircleCheck, Plus, RotateCcw, Save, Search, Trash2, X } from 'lucide-react'
import type { EmailTemplate } from '@/lib/email/templates'
import {
  DEFAULT_VARIABLES,
  LEAD_FIELD_GROUPS,
  SAMPLE_LEAD,
  VARIABLE_KEY_PATTERN,
  resolveVariable,
  variableKeysIn,
  type EmailVariable,
  type LeadField,
  type VariableFormat,
  type VariableKind,
} from '@/lib/email/variables'
import { deleteVariable, resetVariable, saveVariable, type VariableResult } from '@/app/actions/variables'
import { FwButton, FwDialog, Spinner } from './primitives'

const BLANK: EmailVariable = {
  key: '',
  label: '',
  kind: 'field',
  fields: [],
  separator: ', ',
  text: '',
  format: 'typed',
  fallback: '',
  builtin: false,
}

const KINDS: { kind: VariableKind; label: string; short: string; color: string }[] = [
  { kind: 'field', label: 'Lead field', short: 'Field', color: 'var(--steel)' },
  { kind: 'combine', label: 'Combine fields', short: 'Combine', color: 'var(--status-possible)' },
  { kind: 'text', label: 'Fixed text', short: 'Fixed text', color: 'var(--status-pending)' },
]

const FORMATS: { format: VariableFormat; label: string }[] = [
  { format: 'typed', label: 'As typed' },
  { format: 'money', label: 'Money' },
  { format: 'title', label: 'Title case' },
]

const FIELD_LABELS = Object.fromEntries(
  LEAD_FIELD_GROUPS.flatMap((g) => g.fields.map((f) => [f.key, f.label])),
) as Record<LeadField, string>

const ROW_GRID = '200px 44px minmax(220px, 260px) 44px minmax(190px, 1fr)'

const token = (key: string) => `{{${key}}}`

function sourceText(v: EmailVariable) {
  if (v.kind === 'text') return v.text || 'no text yet'
  if (!v.fields.length) return 'pick a field'
  const fields = v.kind === 'field' ? v.fields.slice(0, 1) : v.fields
  const suffix = v.format === 'money' ? ' · money' : v.format === 'title' ? ' · title case' : ''
  return fields.join(' + ') + suffix
}

function Arrow({ on }: { on: boolean }) {
  const color = on ? 'var(--accent)' : 'var(--faint)'
  return (
    <svg aria-hidden="true" width="44" height="12" viewBox="0 0 44 12" style={{ display: 'block' }}>
      <path d="M 2 6 L 34 6" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M 33 1 L 42 6 L 33 11 Z" fill={color} />
    </svg>
  )
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: 36,
              border: 'none',
              borderLeft: i ? '1px solid var(--border-strong)' : 'none',
              background: on ? 'var(--steel)' : 'var(--surface-card)',
              color: on ? '#fff' : 'var(--ink-2)',
              fontFamily: 'var(--font-body)',
              fontSize: 12.5,
              fontWeight: on ? 600 : 500,
              cursor: 'pointer',
            }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function Field({ label, htmlFor, hint, hintTone, children }: { label: string; htmlFor?: string; hint?: string; hintTone?: 'error'; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="fw-label" style={{ display: 'block', marginBottom: 6 }}>
          {label}
        </label>
      ) : (
        <span className="fw-label" style={{ display: 'block', marginBottom: 6 }}>
          {label}
        </span>
      )}
      {children}
      {hint && (
        <p style={{ margin: '6px 0 0', fontSize: 11.5, lineHeight: 1.45, color: hintTone === 'error' ? 'var(--age-cold)' : 'var(--faint)' }}>
          {hint}
        </p>
      )}
    </div>
  )
}

export function VariablesManager({
  variables,
  templates,
  devMode,
}: {
  variables: EmailVariable[]
  templates: EmailTemplate[]
  devMode: boolean
}) {
  const router = useRouter()
  const [list, setList] = React.useState(variables)
  const [prev, setPrev] = React.useState(variables)
  if (variables !== prev) {
    setPrev(variables)
    setList(variables)
  }

  const [selected, setSelected] = React.useState(variables[0]?.key ?? '')
  const [creating, setCreating] = React.useState(false)
  const [draft, setDraft] = React.useState<EmailVariable>(variables[0] ?? BLANK)
  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [fieldQuery, setFieldQuery] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState(false)

  const usage = React.useMemo(() => {
    const map = new Map<string, string[]>()
    for (const t of templates) {
      const keys = new Set([t.subject, t.header, t.body, t.footer].flatMap(variableKeysIn))
      for (const k of keys) map.set(k, [...(map.get(k) ?? []), t.label])
    }
    return map
  }, [templates])

  const original = creating ? null : list.find((v) => v.key === selected) ?? null
  const dirty = creating || (original ? JSON.stringify(original) !== JSON.stringify(draft) : false)
  const usedIn = creating ? [] : usage.get(selected) ?? []
  const keyLocked = draft.builtin || (!creating && usedIn.length > 0)
  const taken = list.some((v) => v.key === draft.key && (creating || v.key !== selected))
  const keyValid = VARIABLE_KEY_PATTERN.test(draft.key)
  const needsSource = draft.kind === 'text' ? !draft.text.trim() : draft.fields.length === 0
  const canSave = dirty && keyValid && !taken && !needsSource && !busy

  let keyHint = `You type ${token(draft.key)} in a template.`
  let keyError = false
  if (draft.builtin) keyHint = 'Built-in names are fixed. The app and the shipped templates use them.'
  else if (!creating && usedIn.length) keyHint = 'The name is locked while templates use it.'
  else if (!draft.key) keyHint = 'Lower case letters, numbers and _ only.'
  else if (!keyValid) {
    keyHint = 'Use lower case letters, numbers and _, starting with a letter.'
    keyError = true
  } else if (taken) {
    keyHint = `${token(draft.key)} already exists.`
    keyError = true
  }

  const q = search.trim().toLowerCase()
  const rows = [...list, ...(creating ? [{ ...draft, key: draft.key || 'new_variable' }] : [])]
    .map((v, i) => {
      const isDraft = creating && i === list.length
      const on = isDraft || (!creating && v.key === selected)
      return { v: on && !isDraft ? draft : v, key: isDraft ? draft.key || 'new_variable' : v.key, on, isDraft }
    })
    .filter((r) => !q || r.key.includes(q) || r.v.label.toLowerCase().includes(q))

  function select(v: EmailVariable) {
    setSelected(v.key)
    setDraft(v)
    setCreating(false)
    setPickerOpen(false)
    setFieldQuery('')
    setError(null)
    setNotice(null)
  }

  function startNew() {
    setSelected('')
    setDraft(BLANK)
    setCreating(true)
    setPickerOpen(true)
    setFieldQuery('')
    setError(null)
    setNotice(null)
  }

  function patch(p: Partial<EmailVariable>) {
    setDraft((d) => ({ ...d, ...p }))
    setNotice(null)
  }

  function setKind(kind: VariableKind) {
    patch({ kind, fields: kind === 'field' ? draft.fields.slice(0, 1) : draft.fields })
    setPickerOpen(kind !== 'text' && draft.fields.length === 0)
  }

  function pickField(f: LeadField) {
    if (draft.kind === 'field') {
      patch({ fields: [f] })
      setPickerOpen(false)
      setFieldQuery('')
      return
    }
    patch({ fields: draft.fields.includes(f) ? draft.fields.filter((x) => x !== f) : [...draft.fields, f] })
  }

  async function run(fn: () => Promise<VariableResult>, after: () => void, message: string) {
    setBusy(true)
    setError(null)
    const res = await fn()
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    after()
    setNotice(message)
    router.refresh()
  }

  function save() {
    const next = { ...draft, builtin: original?.builtin ?? false }
    const originalKey = creating ? null : selected
    run(
      () => saveVariable(next, originalKey),
      () => {
        setList((l) => (creating ? [...l, next] : l.map((v) => (v.key === originalKey ? next : v))))
        setSelected(next.key)
        setDraft(next)
        setCreating(false)
        setPickerOpen(false)
      },
      creating ? `${token(next.key)} added.` : 'Saved.',
    )
  }

  function remove() {
    const key = selected
    setConfirmDelete(false)
    run(
      () => deleteVariable(key),
      () => {
        const rest = list.filter((v) => v.key !== key)
        setList(rest)
        if (rest[0]) {
          setSelected(rest[0].key)
          setDraft(rest[0])
        }
      },
      `${token(key)} deleted.`,
    )
  }

  const fq = fieldQuery.trim().toLowerCase()
  const groups = LEAD_FIELD_GROUPS.map((g) => ({
    name: g.name,
    fields: g.fields.filter((f) => !fq || f.key.includes(fq) || f.label.toLowerCase().includes(fq)),
  })).filter((g) => g.fields.length > 0)

  const builtinCount = list.filter((v) => v.builtin).length
  const previewFull = resolveVariable(draft, SAMPLE_LEAD)
  const previewEmpty = resolveVariable(draft, {})

  return (
    <main style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 20, padding: 20, maxWidth: 1480, width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
      <section
        style={{
          flex: '999 1 640px',
          minWidth: 0,
          background: 'var(--surface-card)',
          border: '1px solid var(--border-hairline)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
          padding: 18,
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: '0 0 4px', fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600, letterSpacing: '.03em', textTransform: 'uppercase', color: 'var(--ink)' }}>
              Variables
            </h1>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)' }}>
              {list.length} variables: {builtinCount} built-in, {list.length - builtinCount} custom. Each line shows where a
              variable gets its value. Click a variable to edit it.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--faint)' }} />
              <input
                className="fw-field"
                aria-label="Find a variable"
                placeholder="Find a variable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 200, padding: '8px 10px 8px 30px', fontSize: 13 }}
              />
            </div>
            <FwButton variant="primary" icon={<Plus size={14} />} onClick={startNew}>
              New variable
            </FwButton>
          </div>
        </div>

        <div style={{ overflowX: 'auto', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-md)', background: 'var(--surface-raised)', padding: '14px 16px' }}>
          <div style={{ minWidth: 760, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: ROW_GRID,
                fontFamily: 'var(--font-display)',
                fontSize: 11.5,
                fontWeight: 500,
                letterSpacing: '.12em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
              }}
            >
              <span>Variable</span>
              <span />
              <span>Comes from</span>
              <span />
              <span>Sample lead: Jane Doe</span>
            </div>
            {rows.map(({ v, key, on, isDraft }) => {
              const kind = KINDS.find((k) => k.kind === v.kind) ?? KINDS[0]
              const sample = resolveVariable(v, SAMPLE_LEAD)
              return (
                <button
                  key={isDraft ? '__draft' : key}
                  type="button"
                  onClick={() => !isDraft && select(list.find((x) => x.key === key) ?? v)}
                  aria-label={`Edit ${key}, ${v.label}`}
                  aria-pressed={on}
                  style={{ display: 'grid', gridTemplateColumns: ROW_GRID, alignItems: 'center', padding: 0, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
                >
                  <span
                    style={{
                      minHeight: 44,
                      boxSizing: 'border-box',
                      padding: '0 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      border: on ? '2px solid var(--accent)' : v.builtin ? '1px solid var(--border-strong)' : '1px dashed var(--faint)',
                      background: on ? 'var(--accent-tint)' : 'var(--surface-card)',
                      borderRadius: 'var(--radius-md)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 13,
                      color: 'var(--ink)',
                      overflow: 'hidden',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{token(key)}</span>
                    {!v.builtin && (
                      <span style={{ fontFamily: 'var(--font-body)', fontSize: 9.5, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--muted)' }}>
                        custom
                      </span>
                    )}
                  </span>
                  <Arrow on={on} />
                  <span
                    style={{
                      minHeight: 44,
                      boxSizing: 'border-box',
                      padding: '0 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 12.5,
                      color: 'var(--ink)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }}
                  >
                    <b style={{ color: kind.color, fontWeight: 600 }}>{kind.short}</b>
                    <span style={{ color: 'var(--faint)' }}>·</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>{sourceText(v)}</span>
                  </span>
                  <Arrow on={on} />
                  <span
                    style={{
                      minHeight: 44,
                      boxSizing: 'border-box',
                      padding: '5px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 12.5,
                      lineHeight: '16px',
                      color: 'var(--ink)',
                      minWidth: 0,
                    }}
                  >
                    <b style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{sample || <em style={{ color: 'var(--faint)', fontWeight: 400 }}>nothing</em>}</b>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {v.kind === 'text' ? 'same for every lead' : `if empty: ${v.fallback || 'nothing'}`}
                    </span>
                  </span>
                </button>
              )
            })}
            {rows.length === 0 && <p style={{ margin: '6px 0', fontSize: 13, color: 'var(--muted)' }}>No variable matches that search.</p>}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 12, fontSize: 11.5, color: 'var(--muted)' }}>
          {KINDS.map((k) => (
            <span key={k.kind}>
              <b style={{ color: k.color }}>{k.short}</b>:{' '}
              {k.kind === 'field' ? 'one lead field' : k.kind === 'combine' ? 'several lead fields joined' : 'the same for every lead'}
            </span>
          ))}
          <span>Dashed border: custom variable</span>
        </div>
      </section>

      <aside
        style={{
          flex: '1 1 340px',
          maxWidth: 440,
          minWidth: 0,
          background: 'var(--surface-card)',
          border: '1px solid var(--border-hairline)',
          borderTop: '3px solid var(--accent)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
          padding: 18,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--ink)' }}>
            {creating ? 'New variable' : 'Edit variable'}
          </h2>
          <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', color: dirty ? 'var(--status-pending)' : 'var(--muted)' }}>
            {creating ? 'Not saved yet' : dirty ? 'Unsaved changes' : draft.builtin ? 'Built-in' : 'Custom'}
          </span>
        </div>

        {error && (
          <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 9, padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid color-mix(in oklch, var(--age-cold) 35%, transparent)', background: 'color-mix(in oklch, var(--age-cold) 8%, var(--surface-card))', color: 'var(--age-cold)', fontSize: 12.5, lineHeight: 1.5 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <Field label="Name" htmlFor="var-key" hint={keyHint} hintTone={keyError ? 'error' : undefined}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--muted)' }}>
            {'{{'}
            <input
              id="var-key"
              className="fw-field"
              value={draft.key}
              disabled={keyLocked}
              placeholder="city_state"
              onChange={(e) => patch({ key: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
              style={{ fontFamily: 'var(--font-mono)', flex: 1, opacity: keyLocked ? 0.7 : 1 }}
            />
            {'}}'}
          </div>
        </Field>

        <Field label="Label" htmlFor="var-label">
          <input id="var-label" className="fw-field" value={draft.label} placeholder="City and state" onChange={(e) => patch({ label: e.target.value })} />
        </Field>

        <Field label="Comes from">
          <Segmented label="Comes from" options={KINDS.map((k) => ({ value: k.kind, label: k.label }))} value={draft.kind} onChange={setKind} />
        </Field>

        {draft.kind !== 'text' && (
          <Field label={draft.kind === 'combine' ? 'Lead fields, in order' : 'Lead field'}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              {(draft.kind === 'field' ? draft.fields.slice(0, 1) : draft.fields).map((f) => (
                <span
                  key={f}
                  title={FIELD_LABELS[f]}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 6px 0 10px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-full)', background: 'var(--surface-card)', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink)' }}
                >
                  {f}
                  <button
                    type="button"
                    aria-label={`Remove ${f}`}
                    onClick={() => patch({ fields: draft.fields.filter((x) => x !== f) })}
                    style={{ display: 'grid', placeItems: 'center', width: 20, height: 20, border: 'none', borderRadius: '50%', background: 'var(--bg-sunk)', color: 'var(--muted)', padding: 0, cursor: 'pointer' }}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              <button
                type="button"
                aria-expanded={pickerOpen}
                onClick={() => {
                  setPickerOpen((o) => !o)
                  setFieldQuery('')
                }}
                style={{ height: 30, padding: '0 12px', border: '1px dashed var(--faint)', borderRadius: 'var(--radius-full)', background: 'var(--surface-card)', color: 'var(--ink-2)', fontSize: 12.5, cursor: 'pointer' }}
              >
                {pickerOpen ? 'Close list' : draft.kind === 'combine' ? '+ Add field' : draft.fields.length ? 'Change field' : '+ Pick a field'}
              </button>
            </div>
            {pickerOpen && (
              <div style={{ marginTop: 10, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', overflow: 'hidden', background: 'var(--surface-card)' }}>
                <div style={{ padding: 8, borderBottom: '1px solid var(--border-hairline)' }}>
                  <input
                    className="fw-field"
                    aria-label="Find a lead field"
                    placeholder="Find a field"
                    value={fieldQuery}
                    onChange={(e) => setFieldQuery(e.target.value)}
                    style={{ padding: '7px 10px', fontSize: 13 }}
                    autoFocus
                  />
                </div>
                <div style={{ maxHeight: 260, overflowY: 'auto', paddingBottom: 6 }}>
                  {groups.map((g) => (
                    <div key={g.name}>
                      <div className="fw-label" style={{ padding: '10px 12px 4px' }}>
                        {g.name}
                      </div>
                      {g.fields.map((f) => {
                        const on = draft.fields.includes(f.key)
                        const sample = SAMPLE_LEAD[f.key]
                        return (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => pickField(f.key)}
                            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', minHeight: 34, padding: '0 12px', border: 'none', background: on ? 'var(--accent-tint)' : 'transparent', textAlign: 'left', cursor: 'pointer' }}
                          >
                            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <span style={{ fontSize: 13, color: 'var(--ink)' }}>{f.label}</span>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--faint)' }}>{f.key}</span>
                            </span>
                            <span style={{ fontSize: 11.5, color: on ? 'var(--accent)' : 'var(--muted)', fontWeight: on ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 140 }}>
                              {on ? 'added' : sample === undefined || sample === null ? 'often empty' : String(sample)}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ))}
                  {groups.length === 0 && <p style={{ margin: 0, padding: '10px 12px', fontSize: 12.5, color: 'var(--muted)' }}>No field matches.</p>}
                </div>
              </div>
            )}
          </Field>
        )}

        {draft.kind === 'combine' && (
          <Field label="Join with" htmlFor="var-sep" hint="Text put between the fields, such as a space or a comma.">
            <input id="var-sep" className="fw-field" value={draft.separator} onChange={(e) => patch({ separator: e.target.value })} />
          </Field>
        )}

        {draft.kind === 'text' && (
          <Field label="Text" htmlFor="var-text" hint="Every email gets this same text.">
            <input id="var-text" className="fw-field" value={draft.text} placeholder="Mon to Fri, 8 to 5" onChange={(e) => patch({ text: e.target.value })} />
          </Field>
        )}

        {draft.kind !== 'text' && (
          <>
            <Field label="Format">
              <Segmented label="Format" options={FORMATS.map((f) => ({ value: f.format, label: f.label }))} value={draft.format} onChange={(format) => patch({ format })} />
            </Field>
            <Field label="If empty, use" htmlFor="var-fallback" hint="Used when the lead has no value in these fields.">
              <input id="var-fallback" className="fw-field" value={draft.fallback} placeholder="Leave blank for nothing" onChange={(e) => patch({ fallback: e.target.value })} />
            </Field>
          </>
        )}

        <div style={{ background: 'var(--bg-app)', borderRadius: 'var(--radius-md)', padding: '10px 12px', fontSize: 12.5, lineHeight: 1.6, color: 'var(--ink-2)' }}>
          <div className="fw-label" style={{ marginBottom: 2 }}>
            Preview
          </div>
          Jane Doe lead: <b>{previewFull || <em style={{ fontWeight: 400, color: 'var(--faint)' }}>nothing</em>}</b>
          <br />
          {draft.kind === 'text' ? 'Any other lead:' : 'Lead with these fields empty:'}{' '}
          <b>{previewEmpty || <em style={{ fontWeight: 400, color: 'var(--faint)' }}>nothing</em>}</b>
        </div>

        <Field label={creating ? 'Not used in any template yet' : usedIn.length ? `Used in ${usedIn.length} template${usedIn.length === 1 ? '' : 's'}` : 'Not used in any template'}>
          {usedIn.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {usedIn.map((t) => (
                <span key={t} style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 9px', borderRadius: 'var(--radius-full)', background: 'var(--bg-sunk)', fontSize: 11.5, color: 'var(--ink-2)' }}>
                  {t}
                </span>
              ))}
            </div>
          )}
        </Field>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderTop: '1px solid var(--border-hairline)', paddingTop: 14 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {!creating && !draft.builtin && (
              <FwButton
                variant="ghost"
                icon={<Trash2 size={13} />}
                disabled={busy || usedIn.length > 0}
                title={usedIn.length ? 'Take it out of its templates first' : 'Delete this variable'}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </FwButton>
            )}
            {!creating && draft.builtin && (
              <FwButton
                variant="ghost"
                icon={<RotateCcw size={13} />}
                disabled={busy}
                onClick={() =>
                  run(
                    () => resetVariable(selected),
                    () => {
                      const shipped = DEFAULT_VARIABLES.find((v) => v.key === selected)
                      if (!shipped) return
                      setList((l) => l.map((v) => (v.key === shipped.key ? shipped : v)))
                      setDraft(shipped)
                    },
                    'Default restored.',
                  )
                }
              >
                Restore default
              </FwButton>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <FwButton
              variant="ghost"
              disabled={!dirty || busy}
              onClick={() => (creating ? list[0] && select(list[0]) : original && select(original))}
            >
              Cancel
            </FwButton>
            <FwButton variant="primary" icon={busy ? <Spinner size={13} color="#fff" /> : <Save size={14} />} disabled={!canSave} onClick={save}>
              {creating ? 'Add variable' : 'Save variable'}
            </FwButton>
          </div>
        </div>
        {notice && !dirty && (
          <p role="status" style={{ margin: '-4px 0 0', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--age-fresh)' }}>
            <CircleCheck size={13} /> {notice}
          </p>
        )}
        {devMode && (
          <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.45, color: 'var(--faint)' }}>
            Dev mode: saving needs Supabase configured and migration 0017 applied.
          </p>
        )}
      </aside>

      <FwDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this variable?"
        width={420}
        footer={
          <>
            <FwButton variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </FwButton>
            <FwButton variant="destructive" onClick={remove}>
              Delete
            </FwButton>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: 'var(--ink-2)' }}>
          <strong>{token(selected)}</strong> is removed for good. No template uses it now.
        </p>
      </FwDialog>
    </main>
  )
}
