'use client'

import { useMemo, useState } from 'react'
import {
  Check,
  FileDown,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { PriorityBadge, StatusPill } from '@/components/brief-badges'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { SendConfirmationDialog } from '@/components/workspace/report/send-confirmation-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { makeId } from '@/lib/brief/builder'
import {
  buildProjectBriefPlainText,
  type DocDeliverableStatus,
  type DocDependencyStatus,
  type DocTimelineStatus,
  type ProjectBriefDoc,
} from '@/lib/brief/document'
import {
  PRIORITY_LABELS,
  type BriefRecord,
  type Priority,
} from '@/lib/types'
import { cn } from '@/lib/utils'

type BriefEditorSectionProps = {
  brief: BriefRecord
  title: string
  doc: ProjectBriefDoc
  onTitleChange: (value: string) => void
  onChangeDoc: (next: ProjectBriefDoc) => void
  onReset: () => void
  onDownloadReportPdf: () => void
}

type EditSectionKey = 's01' | 's02' | 's03' | 's04' | 's05' | 's06'

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

function DocSectionHeader({
  id,
  num,
  title,
  subtitle,
  dotClass,
  editing,
  onToggleEdit,
  extraAction,
}: {
  id: string
  num: string
  title: string
  subtitle?: string
  dotClass: string
  editing: boolean
  onToggleEdit: () => void
  extraAction?: React.ReactNode
}) {
  return (
    <div id={id} className="scroll-mt-52">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-heading text-[11px] font-semibold text-slate-600 tabular-nums"
            >
              <span className={cn('size-1.5 rounded-full', dotClass)} aria-hidden="true" />
              {num}
            </span>
            <h3 className="font-heading text-lg font-bold tracking-tight text-slate-900">{title}</h3>
          </div>
          {subtitle && (
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{subtitle}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {extraAction}
          <Button
            type="button"
            variant={editing ? 'default' : 'outline'}
            onClick={onToggleEdit}
            className={cn(
              'h-8 rounded-lg px-3 text-xs font-semibold',
              editing
                ? 'bg-primary text-white hover:bg-[#0666CC]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {editing ? (
              <>
                <Check className="size-3.5" aria-hidden="true" />
                Done
              </>
            ) : (
              <>
                <Pencil className="size-3" aria-hidden="true" />
                Edit
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function BriefEditorSection({
  brief,
  title,
  doc,
  onTitleChange,
  onChangeDoc,
  onReset,
  onDownloadReportPdf,
}: BriefEditorSectionProps) {
  const [editing, setEditing] = useState<Partial<Record<EditSectionKey, boolean>>>({})
  const [resetOpen, setResetOpen] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)

  const toggleEdit = (key: EditSectionKey) => {
    setEditing((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const updateDoc = (updater: (current: ProjectBriefDoc) => ProjectBriefDoc) => {
    const next = updater(doc)
    onChangeDoc(next)
  }

  const plainText = useMemo(
    () => buildProjectBriefPlainText(brief, doc, title),
    [brief, doc, title],
  )

  return (
    <div className="space-y-7 md:space-y-8">
      {/* Compact Introduction Card (no section number badge, no orb, 3 actions) */}
      <section
        aria-label="Project brief introduction"
        className="rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 max-w-2xl">
            <input
              value={title}
              onChange={(event) => onTitleChange(event.target.value)}
              aria-label="Project brief title"
              maxLength={160}
              className="-mx-2 block w-[calc(100%+1rem)] rounded-lg border border-transparent bg-transparent px-2 py-0.5 font-heading text-xl font-bold tracking-tight text-slate-900 outline-none transition-colors hover:border-slate-200 focus:border-primary/50 focus:bg-white sm:text-2xl"
            />
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Editable project brief. Changes are saved automatically and reflected in your PDF export and email.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetOpen(true)}
              className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset to AI
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSendOpen(true)}
              className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Mail className="size-3.5" aria-hidden="true" />
              Send via Email
            </Button>
            <Button
              type="button"
              onClick={onDownloadReportPdf}
              className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0666CC]"
            >
              <FileDown className="size-3.5" aria-hidden="true" />
              Download PDF
            </Button>
          </div>
        </div>
      </section>

      {/* Main Professional Document Surface */}
      <article className="divide-y divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-white px-6 py-7 sm:px-8 sm:py-8 md:px-10 md:py-9">
        {/* ── SECTION 01: Original Client Request ── */}
        <section className="pb-8">
          <DocSectionHeader
            id="pb-01"
            num="01"
            title="Original Client Request"
            subtitle="Exact source wording preserved verbatim — AI cannot rewrite this record."
            dotClass="bg-[#0875E8]"
            editing={Boolean(editing.s01)}
            onToggleEdit={() => toggleEdit('s01')}
            extraAction={
              <CopyButton
                variant="outline"
                text={brief.originalRequest}
                label="Copy"
                copiedLabel="Original request copied"
              />
            }
          />

          <div className="mt-4 space-y-3">
            {editing.s01 ? (
              <div className="grid max-w-md gap-1.5">
                <label htmlFor="pb-client-name" className="text-xs font-semibold text-navy">
                  Client name / company (optional)
                </label>
                <Input
                  id="pb-client-name"
                  value={doc.clientName}
                  onChange={(event) => updateDoc((cur) => ({ ...cur, clientName: event.target.value }))}
                  placeholder="e.g., Maya Patel — Earth & Clay Studio"
                  className="h-9 rounded-lg border-input bg-white text-sm"
                />
              </div>
            ) : (
              doc.clientName.trim() && (
                <p className="text-xs font-medium text-muted-foreground">
                  Client / Company: <span className="font-semibold text-navy">{doc.clientName}</span>
                </p>
              )
            )}

            <div className="rounded-xl border border-slate-200/80 border-l-4 border-l-primary bg-slate-50/70 px-5 py-4">
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
                {brief.originalRequest}
              </p>
            </div>
          </div>
        </section>

        {/* ── SECTION 02: Project Overview ── */}
        <section className="py-8">
          <DocSectionHeader
            id="pb-02"
            num="02"
            title="Project Overview"
            subtitle="Concise summary of what is being built, why, and the intended outcome."
            dotClass="bg-[#4F46E5]"
            editing={Boolean(editing.s02)}
            onToggleEdit={() => toggleEdit('s02')}
          />

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(
              [
                { key: 'whatToBuild', label: 'What the client wants to build' },
                { key: 'primaryObjective', label: 'Primary project objective' },
                { key: 'intendedOutcome', label: 'Intended outcome' },
              ] as const
            ).map((field) => (
              <div key={field.key} className="rounded-xl bg-slate-50/75 p-4">
                <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  {field.label}
                </p>
                {editing.s02 ? (
                  <Textarea
                    rows={4}
                    value={doc.overview[field.key]}
                    onChange={(event) =>
                      updateDoc((cur) => ({
                        ...cur,
                        overview: { ...cur.overview, [field.key]: event.target.value },
                      }))
                    }
                    className="mt-2 rounded-lg border-slate-200 bg-white text-sm"
                  />
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {doc.overview[field.key] || 'To be confirmed with the client.'}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ── SECTION 03: Scope of Work ── */}
        <section className="py-8">
          <DocSectionHeader
            id="pb-03"
            num="03"
            title="Scope of Work"
            subtitle="Editable breakdown separating confirmed requirements, unclear items, and missing decisions."
            dotClass="bg-[#0D9488]"
            editing={Boolean(editing.s03)}
            onToggleEdit={() => toggleEdit('s03')}
          />

          <div className="mt-5 space-y-7">
            {/* A. Confirmed Requirements (NO priority labels!) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusPill tone="confirmed">A · Confirmed Requirements</StatusPill>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    {doc.scope.confirmed.length}
                  </span>
                </div>
                {editing.s03 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateDoc((cur) => ({
                        ...cur,
                        scope: {
                          ...cur.scope,
                          confirmed: [
                            ...cur.scope.confirmed,
                            {
                              id: makeId('cr'),
                              title: 'New confirmed requirement',
                              description: '',
                              quote: '',
                              verified: false,
                            },
                          ],
                        },
                      }))
                    }
                    className="h-7 rounded-lg px-2.5 text-xs"
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    Add row
                  </Button>
                )}
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-border bg-status-confirmed-bg/45 text-[11px] font-bold tracking-wider text-status-confirmed uppercase">
                    <tr>
                      <th className="w-[26%] px-3.5 py-2.5">Requirement</th>
                      <th className="w-[37%] px-3.5 py-2.5">Description</th>
                      <th className="w-[32%] px-3.5 py-2.5">Supporting Quote</th>
                      {editing.s03 && <th className="w-[5%] px-2 py-2.5" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/75 bg-white">
                    {doc.scope.confirmed.length === 0 ? (
                      <tr>
                        <td colSpan={editing.s03 ? 4 : 3} className="px-3.5 py-4 text-xs text-muted-foreground">
                          No confirmed requirements recorded yet.
                        </td>
                      </tr>
                    ) : (
                      doc.scope.confirmed.map((item) => (
                        <tr key={item.id} className="align-top">
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Input
                                value={item.title}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      confirmed: cur.scope.confirmed.map((r) =>
                                        r.id === item.id ? { ...r, title: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="h-8 text-xs font-semibold"
                              />
                            ) : (
                              <span className="font-semibold text-navy">{item.title}</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.description}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      confirmed: cur.scope.confirmed.map((r) =>
                                        r.id === item.id ? { ...r, description: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="text-xs"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-foreground/85">
                                {item.description || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.quote}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      confirmed: cur.scope.confirmed.map((r) =>
                                        r.id === item.id ? { ...r, quote: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                placeholder="Exact quote from client message"
                                className="text-xs italic"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-muted-foreground italic">
                                {item.quote ? `“${item.quote}”` : '—'}
                              </span>
                            )}
                          </td>
                          {editing.s03 && (
                            <td className="px-2 py-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete ${item.title}`}
                                onClick={() =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      confirmed: cur.scope.confirmed.filter((r) => r.id !== item.id),
                                    },
                                  }))
                                }
                                className="rounded p-1 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* B. Unclear Requirements */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusPill tone="unclear">B · Unclear Requirements</StatusPill>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    {doc.scope.unclear.length}
                  </span>
                </div>
                {editing.s03 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateDoc((cur) => ({
                        ...cur,
                        scope: {
                          ...cur.scope,
                          unclear: [
                            ...cur.scope.unclear,
                            {
                              id: makeId('ur'),
                              title: 'New unclear item',
                              whatNeedsClarification: '',
                              suggestedClarification: '',
                              priority: 'medium',
                            },
                          ],
                        },
                      }))
                    }
                    className="h-7 rounded-lg px-2.5 text-xs"
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    Add row
                  </Button>
                )}
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="border-b border-border bg-status-unclear-bg/55 text-[11px] font-bold tracking-wider text-status-unclear uppercase">
                    <tr>
                      <th className="w-[22%] px-3.5 py-2.5">Requirement</th>
                      <th className="w-[33%] px-3.5 py-2.5">What Needs Clarification</th>
                      <th className="w-[30%] px-3.5 py-2.5">Suggested Clarification</th>
                      <th className="w-[10%] px-3.5 py-2.5">Priority</th>
                      {editing.s03 && <th className="w-[5%] px-2 py-2.5" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/75 bg-white">
                    {doc.scope.unclear.length === 0 ? (
                      <tr>
                        <td colSpan={editing.s03 ? 5 : 4} className="px-3.5 py-4 text-xs text-muted-foreground">
                          No unclear requirements flagged.
                        </td>
                      </tr>
                    ) : (
                      doc.scope.unclear.map((item) => (
                        <tr key={item.id} className="align-top">
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Input
                                value={item.title}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      unclear: cur.scope.unclear.map((r) =>
                                        r.id === item.id ? { ...r, title: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="h-8 text-xs font-semibold"
                              />
                            ) : (
                              <span className="font-semibold text-navy">{item.title}</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.whatNeedsClarification}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      unclear: cur.scope.unclear.map((r) =>
                                        r.id === item.id
                                          ? { ...r, whatNeedsClarification: e.target.value }
                                          : r,
                                      ),
                                    },
                                  }))
                                }
                                className="text-xs"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-foreground/85">
                                {item.whatNeedsClarification || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.suggestedClarification}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      unclear: cur.scope.unclear.map((r) =>
                                        r.id === item.id
                                          ? { ...r, suggestedClarification: e.target.value }
                                          : r,
                                      ),
                                    },
                                  }))
                                }
                                className="text-xs"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-muted-foreground">
                                {item.suggestedClarification || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Select
                                value={item.priority}
                                onValueChange={(value) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      unclear: cur.scope.unclear.map((r) =>
                                        r.id === item.id ? { ...r, priority: value as Priority } : r,
                                      ),
                                    },
                                  }))
                                }
                              >
                                <SelectTrigger className="h-8 text-xs">
                                  <SelectValue>{(v) => PRIORITY_LABELS[v as Priority]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {PRIORITY_ORDER.map((p) => (
                                    <SelectItem key={p} value={p}>
                                      {PRIORITY_LABELS[p]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <PriorityBadge priority={item.priority} />
                            )}
                          </td>
                          {editing.s03 && (
                            <td className="px-2 py-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete ${item.title}`}
                                onClick={() =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      unclear: cur.scope.unclear.filter((r) => r.id !== item.id),
                                    },
                                  }))
                                }
                                className="rounded p-1 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* C. Missing Decisions */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusPill tone="missing">C · Missing Decisions</StatusPill>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    {doc.scope.missing.length}
                  </span>
                </div>
                {editing.s03 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateDoc((cur) => ({
                        ...cur,
                        scope: {
                          ...cur.scope,
                          missing: [
                            ...cur.scope.missing,
                            {
                              id: makeId('md'),
                              title: 'New missing decision',
                              description: '',
                              whyItMatters: '',
                              priority: 'medium',
                              suggestedQuestion: '',
                            },
                          ],
                        },
                      }))
                    }
                    className="h-7 rounded-lg px-2.5 text-xs"
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    Add row
                  </Button>
                )}
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="border-b border-border bg-status-missing-bg/55 text-[11px] font-bold tracking-wider text-status-missing uppercase">
                    <tr>
                      <th className="w-[22%] px-3.5 py-2.5">Missing Decision</th>
                      <th className="w-[33%] px-3.5 py-2.5">What Is Missing</th>
                      <th className="w-[30%] px-3.5 py-2.5">Why It Matters</th>
                      <th className="w-[10%] px-3.5 py-2.5">Priority</th>
                      {editing.s03 && <th className="w-[5%] px-2 py-2.5" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/75 bg-white">
                    {doc.scope.missing.length === 0 ? (
                      <tr>
                        <td colSpan={editing.s03 ? 5 : 4} className="px-3.5 py-4 text-xs text-muted-foreground">
                          No missing decisions recorded.
                        </td>
                      </tr>
                    ) : (
                      doc.scope.missing.map((item) => (
                        <tr key={item.id} className="align-top">
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Input
                                value={item.title}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      missing: cur.scope.missing.map((r) =>
                                        r.id === item.id ? { ...r, title: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="h-8 text-xs font-semibold"
                              />
                            ) : (
                              <span className="font-semibold text-navy">{item.title}</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.description}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      missing: cur.scope.missing.map((r) =>
                                        r.id === item.id ? { ...r, description: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="text-xs"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-foreground/85">
                                {item.description || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Textarea
                                rows={2}
                                value={item.whyItMatters}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      missing: cur.scope.missing.map((r) =>
                                        r.id === item.id ? { ...r, whyItMatters: e.target.value } : r,
                                      ),
                                    },
                                  }))
                                }
                                className="text-xs"
                              />
                            ) : (
                              <span className="text-xs leading-relaxed text-muted-foreground">
                                {item.whyItMatters || '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {editing.s03 ? (
                              <Select
                                value={item.priority}
                                onValueChange={(value) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      missing: cur.scope.missing.map((r) =>
                                        r.id === item.id ? { ...r, priority: value as Priority } : r,
                                      ),
                                    },
                                  }))
                                }
                              >
                                <SelectTrigger className="h-8 text-xs">
                                  <SelectValue>{(v) => PRIORITY_LABELS[v as Priority]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {PRIORITY_ORDER.map((p) => (
                                    <SelectItem key={p} value={p}>
                                      {PRIORITY_LABELS[p]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <PriorityBadge priority={item.priority} />
                            )}
                          </td>
                          {editing.s03 && (
                            <td className="px-2 py-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete ${item.title}`}
                                onClick={() =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    scope: {
                                      ...cur.scope,
                                      missing: cur.scope.missing.filter((r) => r.id !== item.id),
                                    },
                                  }))
                                }
                                className="rounded p-1 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 04: Project Timeline ── */}
        <section className="py-8">
          <DocSectionHeader
            id="pb-04"
            num="04"
            title="Project Timeline"
            subtitle="Confirmed client deadlines stay distinct from pending or proposed milestones."
            dotClass="bg-[#7C3AED]"
            editing={Boolean(editing.s04)}
            onToggleEdit={() => toggleEdit('s04')}
            extraAction={
              editing.s04 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateDoc((cur) => ({
                      ...cur,
                      timeline: {
                        ...cur.timeline,
                        milestones: [
                          ...cur.timeline.milestones,
                          {
                            id: makeId('ms'),
                            title: 'New milestone',
                            timing: 'To be confirmed',
                            status: 'proposed',
                            notes: '',
                          },
                        ],
                      },
                    }))
                  }
                  className="h-8 rounded-lg px-2.5 text-xs"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  Add milestone
                </Button>
              ) : undefined
            }
          />

          <div className="mt-5 space-y-5">
            <div className="rounded-xl bg-slate-50/75 px-4 py-3.5">
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Client-specified deadline
              </p>
              {editing.s04 ? (
                <Input
                  value={doc.timeline.clientDeadline}
                  onChange={(e) =>
                    updateDoc((cur) => ({
                      ...cur,
                      timeline: { ...cur.timeline, clientDeadline: e.target.value },
                    }))
                  }
                  className="mt-1.5 h-9 bg-white text-sm"
                />
              ) : (
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {doc.timeline.clientDeadline || 'To be confirmed with the client'}
                </p>
              )}
            </div>

            <div className="relative pl-6">
              <div aria-hidden="true" className="absolute top-3 bottom-3 left-[7px] w-[2px] bg-border" />
              <div className="space-y-4">
                {doc.timeline.milestones.map((m) => {
                  const dotColor =
                    m.status === 'confirmed'
                      ? 'bg-status-confirmed'
                      : m.status === 'pending'
                        ? 'bg-status-missing'
                        : 'bg-primary'
                  return (
                    <div key={m.id} className="relative rounded-xl border border-border bg-white p-3.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute top-5 -left-[22px] size-3 rounded-full ring-4 ring-white',
                          dotColor,
                        )}
                      />
                      {editing.s04 ? (
                        <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_auto_auto]">
                          <Input
                            value={m.title}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                timeline: {
                                  ...cur.timeline,
                                  milestones: cur.timeline.milestones.map((entry) =>
                                    entry.id === m.id ? { ...entry, title: e.target.value } : entry,
                                  ),
                                },
                              }))
                            }
                            placeholder="Milestone title"
                            className="h-8 text-xs font-semibold"
                          />
                          <Input
                            value={m.timing}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                timeline: {
                                  ...cur.timeline,
                                  milestones: cur.timeline.milestones.map((entry) =>
                                    entry.id === m.id ? { ...entry, timing: e.target.value } : entry,
                                  ),
                                },
                              }))
                            }
                            placeholder="Date or timing"
                            className="h-8 text-xs"
                          />
                          <Select
                            value={m.status}
                            onValueChange={(value) =>
                              updateDoc((cur) => ({
                                ...cur,
                                timeline: {
                                  ...cur.timeline,
                                  milestones: cur.timeline.milestones.map((entry) =>
                                    entry.id === m.id
                                      ? { ...entry, status: value as DocTimelineStatus }
                                      : entry,
                                  ),
                                },
                              }))
                            }
                          >
                            <SelectTrigger className="h-8 w-32 text-xs">
                              <SelectValue>
                                {(v) =>
                                  v === 'confirmed'
                                    ? 'Confirmed'
                                    : v === 'pending'
                                      ? 'Pending'
                                      : 'Proposed'
                                }
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="confirmed">Confirmed</SelectItem>
                              <SelectItem value="pending">Pending decision</SelectItem>
                              <SelectItem value="proposed">Proposed</SelectItem>
                            </SelectContent>
                          </Select>
                          <button
                            type="button"
                            aria-label={`Remove ${m.title}`}
                            onClick={() =>
                              updateDoc((cur) => ({
                                ...cur,
                                timeline: {
                                  ...cur.timeline,
                                  milestones: cur.timeline.milestones.filter((entry) => entry.id !== m.id),
                                },
                              }))
                            }
                            className="rounded p-1.5 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                          <Textarea
                            rows={2}
                            value={m.notes}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                timeline: {
                                  ...cur.timeline,
                                  milestones: cur.timeline.milestones.map((entry) =>
                                    entry.id === m.id ? { ...entry, notes: e.target.value } : entry,
                                  ),
                                },
                              }))
                            }
                            placeholder="Milestone notes"
                            className="text-xs sm:col-span-4"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-navy">{m.title}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {m.timing}
                              {m.notes ? ` · ${m.notes}` : ''}
                            </p>
                          </div>
                          <StatusPill
                            tone={
                              m.status === 'confirmed'
                                ? 'confirmed'
                                : m.status === 'pending'
                                  ? 'missing'
                                  : 'proposed'
                            }
                            className="text-[10px]"
                          >
                            {m.status === 'confirmed'
                              ? 'Confirmed'
                              : m.status === 'pending'
                                ? 'Pending decision'
                                : 'Proposed suggestion'}
                          </StatusPill>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 05: Deliverables & Expected Outcomes ── */}
        <section className="py-8">
          <DocSectionHeader
            id="pb-05"
            num="05"
            title="Deliverables & Expected Outcomes"
            subtitle="Confirmed deliverables stay separate from proposed items needing client approval."
            dotClass="bg-[#15803D]"
            editing={Boolean(editing.s05)}
            onToggleEdit={() => toggleEdit('s05')}
          />

          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            {(
              [
                {
                  key: 'confirmed',
                  label: 'A · Confirmed Deliverables',
                  tone: 'confirmed',
                  empty: 'No deliverables explicitly confirmed by the client yet.',
                  items: doc.deliverables.confirmed,
                  colLabel: 'Source',
                },
                {
                  key: 'proposed',
                  label: 'B · Proposed Deliverables (Needs Approval)',
                  tone: 'proposed',
                  empty: 'No proposed deliverables added.',
                  items: doc.deliverables.proposed,
                  colLabel: 'Reason',
                },
              ] as const
            ).map((bucket) => (
              <div key={bucket.key} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill tone={bucket.tone}>{bucket.label}</StatusPill>
                  {editing.s05 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateDoc((cur) => ({
                          ...cur,
                          deliverables: {
                            ...cur.deliverables,
                            [bucket.key]: [
                              ...cur.deliverables[bucket.key],
                              {
                                id: makeId('dl'),
                                title: 'New deliverable',
                                description: '',
                                sourceOrReason:
                                  bucket.key === 'proposed' ? 'Added by user — needs client approval' : '',
                                status: bucket.key === 'confirmed' ? 'confirmed' : 'proposed',
                              },
                            ],
                          },
                        }))
                      }
                      className="h-7 rounded-lg px-2 text-xs"
                    >
                      <Plus className="size-3" aria-hidden="true" />
                      Add
                    </Button>
                  )}
                </div>

                {bucket.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-surface/40 px-4 py-4 text-xs text-muted-foreground">
                    {bucket.empty}
                  </p>
                ) : (
                  <div className="divide-y divide-border/75 overflow-hidden rounded-xl border border-border bg-white">
                    {bucket.items.map((item) => (
                      <div key={item.id} className="p-3.5">
                        {editing.s05 ? (
                          <div className="space-y-2">
                            <div className="flex gap-2">
                              <Input
                                value={item.title}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    deliverables: {
                                      ...cur.deliverables,
                                      [bucket.key]: cur.deliverables[bucket.key].map((entry) =>
                                        entry.id === item.id ? { ...entry, title: e.target.value } : entry,
                                      ),
                                    },
                                  }))
                                }
                                className="h-8 flex-1 text-xs font-semibold"
                              />
                              <button
                                type="button"
                                aria-label={`Delete ${item.title}`}
                                onClick={() =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    deliverables: {
                                      ...cur.deliverables,
                                      [bucket.key]: cur.deliverables[bucket.key].filter(
                                        (entry) => entry.id !== item.id,
                                      ),
                                    },
                                  }))
                                }
                                className="rounded p-1.5 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>
                            <Textarea
                              rows={2}
                              value={item.description}
                              onChange={(e) =>
                                updateDoc((cur) => ({
                                  ...cur,
                                  deliverables: {
                                    ...cur.deliverables,
                                    [bucket.key]: cur.deliverables[bucket.key].map((entry) =>
                                      entry.id === item.id ? { ...entry, description: e.target.value } : entry,
                                    ),
                                  },
                                }))
                              }
                              placeholder="Description"
                              className="text-xs"
                            />
                            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                              <Input
                                value={item.sourceOrReason}
                                onChange={(e) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    deliverables: {
                                      ...cur.deliverables,
                                      [bucket.key]: cur.deliverables[bucket.key].map((entry) =>
                                        entry.id === item.id
                                          ? { ...entry, sourceOrReason: e.target.value }
                                          : entry,
                                      ),
                                    },
                                  }))
                                }
                                placeholder={bucket.colLabel}
                                className="h-8 text-xs"
                              />
                              <Select
                                value={item.status}
                                onValueChange={(value) =>
                                  updateDoc((cur) => ({
                                    ...cur,
                                    deliverables: {
                                      ...cur.deliverables,
                                      [bucket.key]: cur.deliverables[bucket.key].map((entry) =>
                                        entry.id === item.id
                                          ? { ...entry, status: value as DocDeliverableStatus }
                                          : entry,
                                      ),
                                    },
                                  }))
                                }
                              >
                                <SelectTrigger className="h-8 w-28 text-xs">
                                  <SelectValue>
                                    {(v) =>
                                      v === 'confirmed'
                                        ? 'Confirmed'
                                        : v === 'pending'
                                          ? 'Pending'
                                          : 'Proposed'
                                    }
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="confirmed">Confirmed</SelectItem>
                                  <SelectItem value="proposed">Proposed</SelectItem>
                                  <SelectItem value="pending">Pending</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-bold text-navy">{item.title}</p>
                              <StatusPill
                                tone={
                                  item.status === 'confirmed'
                                    ? 'confirmed'
                                    : item.status === 'pending'
                                      ? 'unclear'
                                      : 'proposed'
                                }
                                className="text-[10px]"
                              >
                                {item.status === 'confirmed'
                                  ? 'Confirmed'
                                  : item.status === 'pending'
                                    ? 'Pending'
                                    : 'Proposed'}
                              </StatusPill>
                            </div>
                            {item.description && (
                              <p className="mt-1 text-xs leading-relaxed text-foreground/85">
                                {item.description}
                              </p>
                            )}
                            {item.sourceOrReason && (
                              <p className="mt-1.5 text-[11px] text-muted-foreground">
                                {item.sourceOrReason}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ── SECTION 06: Dependencies & Required Resources ── */}
        <section className="pt-8">
          <DocSectionHeader
            id="pb-06"
            num="06"
            title="Dependencies & Required Resources"
            subtitle="Assets, content, credentials, or access needed before development can proceed."
            dotClass="bg-[#475569]"
            editing={Boolean(editing.s06)}
            onToggleEdit={() => toggleEdit('s06')}
            extraAction={
              editing.s06 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateDoc((cur) => ({
                      ...cur,
                      dependencies: [
                        ...cur.dependencies,
                        {
                          id: makeId('dep'),
                          name: 'New resource',
                          description: '',
                          responsibleParty: 'To be confirmed',
                          status: 'tbc',
                        },
                      ],
                    }))
                  }
                  className="h-8 rounded-lg px-2.5 text-xs"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  Add resource
                </Button>
              ) : undefined
            }
          />

          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-border bg-surface text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                <tr>
                  <th className="w-[24%] px-3.5 py-2.5">Resource</th>
                  <th className="w-[38%] px-3.5 py-2.5">Description</th>
                  <th className="w-[18%] px-3.5 py-2.5">Responsible</th>
                  <th className="w-[15%] px-3.5 py-2.5">Status</th>
                  {editing.s06 && <th className="w-[5%] px-2 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/75 bg-white">
                {doc.dependencies.length === 0 ? (
                  <tr>
                    <td colSpan={editing.s06 ? 5 : 4} className="px-3.5 py-5 text-xs text-muted-foreground">
                      No dependencies listed yet. Click Edit to add logos, copy, hosting, domain, or API access items.
                    </td>
                  </tr>
                ) : (
                  doc.dependencies.map((dep) => (
                    <tr key={dep.id} className="align-top">
                      <td className="px-3.5 py-3">
                        {editing.s06 ? (
                          <Input
                            value={dep.name}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                dependencies: cur.dependencies.map((entry) =>
                                  entry.id === dep.id ? { ...entry, name: e.target.value } : entry,
                                ),
                              }))
                            }
                            className="h-8 text-xs font-semibold"
                          />
                        ) : (
                          <span className="font-semibold text-navy">{dep.name}</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {editing.s06 ? (
                          <Textarea
                            rows={2}
                            value={dep.description}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                dependencies: cur.dependencies.map((entry) =>
                                  entry.id === dep.id ? { ...entry, description: e.target.value } : entry,
                                ),
                              }))
                            }
                            className="text-xs"
                          />
                        ) : (
                          <span className="text-xs leading-relaxed text-foreground/85">
                            {dep.description || '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {editing.s06 ? (
                          <Input
                            value={dep.responsibleParty}
                            onChange={(e) =>
                              updateDoc((cur) => ({
                                ...cur,
                                dependencies: cur.dependencies.map((entry) =>
                                  entry.id === dep.id
                                    ? { ...entry, responsibleParty: e.target.value }
                                    : entry,
                                ),
                              }))
                            }
                            className="h-8 text-xs"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {dep.responsibleParty || 'To be confirmed'}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {editing.s06 ? (
                          <Select
                            value={dep.status}
                            onValueChange={(value) =>
                              updateDoc((cur) => ({
                                ...cur,
                                dependencies: cur.dependencies.map((entry) =>
                                  entry.id === dep.id
                                    ? { ...entry, status: value as DocDependencyStatus }
                                    : entry,
                                ),
                              }))
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {(v) =>
                                  v === 'available'
                                    ? 'Available'
                                    : v === 'pending'
                                      ? 'Pending'
                                      : 'To be confirmed'
                                }
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="available">Available</SelectItem>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="tbc">To be confirmed</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <StatusPill
                            tone={
                              dep.status === 'available'
                                ? 'confirmed'
                                : dep.status === 'pending'
                                  ? 'unclear'
                                  : 'proposed'
                            }
                            className="text-[10px]"
                          >
                            {dep.status === 'available'
                              ? 'Available'
                              : dep.status === 'pending'
                                ? 'Pending'
                                : 'To be confirmed'}
                          </StatusPill>
                        )}
                      </td>
                      {editing.s06 && (
                        <td className="px-2 py-3 text-right">
                          <button
                            type="button"
                            aria-label={`Remove ${dep.name}`}
                            onClick={() =>
                              updateDoc((cur) => ({
                                ...cur,
                                dependencies: cur.dependencies.filter((entry) => entry.id !== dep.id),
                              }))
                            }
                            className="rounded p-1 text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </article>

      <SendConfirmationDialog
        open={sendOpen}
        onOpenChange={setSendOpen}
        doc={doc}
        title={title}
        briefText={plainText}
        onDownloadPdf={onDownloadReportPdf}
      />

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset project brief to AI version?"
        description="All manual edits across the 6 brief sections will be replaced with the original analysis output. The original client request remains unchanged."
        confirmLabel="Reset brief"
        destructive
        onConfirm={() => {
          onReset()
          toast.success('Project brief reset to AI version')
        }}
      />
    </div>
  )
}
