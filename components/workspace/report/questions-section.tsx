'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Mail, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { ClarificationEmailDialog } from '@/components/workspace/report/clarification-email-dialog'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { makeId } from '@/lib/brief/builder'
import { GAP_KIND_LABELS, collectGaps } from '@/lib/brief/gaps'
import type { ProjectBriefDoc } from '@/lib/brief/document'
import { buildQuestionsText } from '@/lib/export/report'
import {
  PRIORITY_LABELS,
  type BriefGap,
  type BriefRecord,
  type Priority,
  type QuestionItem,
} from '@/lib/types'
import { cn } from '@/lib/utils'

type QuestionsSectionProps = {
  brief: BriefRecord
  briefDoc?: ProjectBriefDoc | null
  items: QuestionItem[]
  onChange: (items: QuestionItem[]) => void
}

type Draft = { question: string; reason: string; priority: Priority }

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']
const EASE = [0.22, 1, 0.36, 1] as const

const GROUP_HINTS: Record<Priority, string> = {
  high: 'Ask these first — they block scope, pricing, or delivery.',
  medium: 'Important clarifications, not immediately blocking.',
  low: 'Minor details worth confirming when convenient.',
}

const PRIORITY_INDICATOR: Record<Priority, { dot: string; count: string }> = {
  high: { dot: 'bg-red-500', count: 'border-red-200/80 bg-red-50 text-red-700' },
  medium: { dot: 'bg-amber-500', count: 'border-amber-200/80 bg-amber-50 text-amber-800' },
  low: { dot: 'bg-emerald-600', count: 'border-slate-200/90 bg-slate-50 text-slate-600' },
}

const GAP_TONES: Record<BriefGap['kind'], string> = {
  unclear: 'border-amber-200/80 bg-amber-50/70 text-amber-800',
  missing: 'border-red-200/75 bg-red-50/70 text-red-700',
  conflict: 'border-red-200 bg-red-50 text-red-800',
}

function QuestionFields({
  idPrefix,
  draft,
  onChange,
}: {
  idPrefix: string
  draft: Draft
  onChange: (draft: Draft) => void
}) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-question`} className="text-xs font-semibold text-slate-800">
          Question
        </label>
        <Textarea
          id={`${idPrefix}-question`}
          rows={2}
          value={draft.question}
          onChange={(event) => onChange({ ...draft, question: event.target.value })}
          placeholder="What do you need to ask your client?"
          className="rounded-lg border-slate-200 bg-white text-sm"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-reason`} className="text-xs font-semibold text-slate-800">
          Short explanation
        </label>
        <Textarea
          id={`${idPrefix}-reason`}
          rows={2}
          value={draft.reason}
          onChange={(event) => onChange({ ...draft, reason: event.target.value })}
          placeholder="Why does the answer matter?"
          className="rounded-lg border-slate-200 bg-white text-sm"
        />
      </div>
      <div className="grid gap-1.5 sm:max-w-xs">
        <label htmlFor={`${idPrefix}-priority`} className="text-xs font-semibold text-slate-800">
          Priority
        </label>
        <Select
          value={draft.priority}
          onValueChange={(value) => onChange({ ...draft, priority: value as Priority })}
        >
          <SelectTrigger id={`${idPrefix}-priority`} className="h-9 w-full rounded-lg border-slate-200 bg-white">
            <SelectValue>{(value) => PRIORITY_LABELS[value as Priority] ?? 'Medium'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PRIORITY_ORDER.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

export function QuestionsSection({ brief, briefDoc, items, onChange }: QuestionsSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [adding, setAdding] = useState(false)
  const [newDraft, setNewDraft] = useState<Draft>({ question: '', reason: '', priority: 'high' })
  const [deleteTarget, setDeleteTarget] = useState<QuestionItem | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Set<Priority>>(
    () => new Set<Priority>(['high', 'medium', 'low']),
  )

  const gapById = useMemo(
    () => new Map(collectGaps(brief.analysis).map((gap) => [gap.id, gap])),
    [brief.analysis],
  )

  const commit = (next: QuestionItem[]) => {
    onChange(next.map((item, index) => ({ ...item, sortOrder: index })))
  }

  const toggleGroup = (priority: Priority) => {
    setOpenGroups((prev) => {
      const next = new Set(prev)
      if (next.has(priority)) next.delete(priority)
      else next.add(priority)
      return next
    })
  }

  const startEdit = (item: QuestionItem) => {
    setEditingId(item.id)
    setDraft({ question: item.question, reason: item.reason, priority: item.priority })
    setOpenGroups((prev) => new Set(prev).add(item.priority))
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
  }

  const saveEdit = (id: string) => {
    if (!draft) return
    const question = draft.question.trim()
    if (!question) {
      toast.error('Write the question before saving.')
      return
    }
    commit(
      items.map((item) =>
        item.id === id
          ? { ...item, question, reason: draft.reason.trim(), priority: draft.priority }
          : item,
      ),
    )
    cancelEdit()
  }

  const saveNew = () => {
    const question = newDraft.question.trim()
    if (!question) {
      toast.error('Write the question before adding it.')
      return
    }
    const nextItem: QuestionItem = {
      id: makeId('qs'),
      question,
      reason: newDraft.reason.trim(),
      priority: newDraft.priority,
      relatedGapIds: [],
      sortOrder: items.length,
    }
    commit([...items, nextItem])
    setOpenGroups((prev) => new Set(prev).add(nextItem.priority))
    setAdding(false)
    setNewDraft({ question: '', reason: '', priority: 'high' })
    toast.success('Question added')
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    commit(items.filter((item) => item.id !== deleteTarget.id))
    if (editingId === deleteTarget.id) cancelEdit()
    toast.success('Question removed')
    setDeleteTarget(null)
  }

  return (
    <div id="section-03" className="scroll-mt-52 space-y-7 md:space-y-8">
      {/* Compact Introduction Card (no section number badge, no orb, 3 actions) */}
      <section
        aria-labelledby="section-03-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h2
              id="section-03-heading"
              className="font-heading text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
            >
              Client clarification questions
            </h2>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <CopyButton
              variant="outline"
              text={buildQuestionsText(items, brief.analysis)}
              label="Copy All"
              copiedLabel="All questions copied"
              className="h-9 rounded-xl border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            />
            <Button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="h-9 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <Mail className="size-3.5" aria-hidden="true" />
              Compose Email
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAdding(true)
                setEditingId(null)
                setDraft(null)
              }}
              className="h-9 rounded-xl border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add Question
            </Button>
          </div>
        </div>
      </section>

      {/* Add Question Form */}
      {adding && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-7 md:p-8">
          <h3 className="font-heading text-base font-bold text-slate-900">New question</h3>
          <div className="mt-4">
            <QuestionFields idPrefix="new-question" draft={newDraft} onChange={setNewDraft} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={saveNew} className="h-9 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700">
              Add Question
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setAdding(false)
                setNewDraft({ question: '', reason: '', priority: 'high' })
              }}
              className="h-9 rounded-xl px-3 text-xs text-slate-600"
            >
              Cancel
            </Button>
          </div>
        </section>
      )}

      {/* Empty State */}
      {items.length === 0 && !adding && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8">
          <p className="rounded-xl bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            No client questions yet. Add one above or review requirements to identify gaps.
          </p>
        </div>
      )}

      {/* Priority Groups (High, Medium, Low — all open by default) */}
      {items.length > 0 && (
        <div className="space-y-7">
          {PRIORITY_ORDER.map((priority) => {
            const group = items.filter((item) => item.priority === priority)
            if (group.length === 0) return null
            const isGroupOpen = openGroups.has(priority)
            const indicator = PRIORITY_INDICATOR[priority]

            return (
              <section
                key={priority}
                aria-label={`${PRIORITY_LABELS[priority]} priority questions`}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
              >
                <button
                  type="button"
                  aria-expanded={isGroupOpen}
                  onClick={() => toggleGroup(priority)}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 px-6 py-4.5 text-left transition-colors outline-none hover:bg-slate-50/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400/50 md:px-8',
                    isGroupOpen && 'border-b border-slate-200/75',
                  )}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span className={cn('size-2 shrink-0 rounded-full', indicator.dot)} aria-hidden="true" />
                    <h3 className="font-heading text-base font-bold text-slate-900">
                      {PRIORITY_LABELS[priority]} Priority
                    </h3>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-bold tabular-nums',
                        indicator.count,
                      )}
                    >
                      {group.length}
                    </span>
                    <span className="hidden text-xs text-slate-500 sm:inline">
                      — {GROUP_HINTS[priority]}
                    </span>
                  </div>
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 text-slate-400 transition-transform duration-150',
                      isGroupOpen && 'rotate-180 text-slate-700',
                    )}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isGroupOpen && (
                    <motion.ul
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: EASE }}
                      className="divide-y divide-slate-200/75 overflow-hidden"
                    >
                      {group.map((item, index) => {
                        const isEditing = editingId === item.id && draft !== null
                        const related = item.relatedGapIds
                          .map((gapId) => gapById.get(gapId))
                          .filter((gap): gap is BriefGap => Boolean(gap))
                        return (
                          <li
                            key={item.id}
                            className={cn(
                              'px-6 py-5 transition-colors md:px-8',
                              isEditing ? 'bg-slate-50/70' : 'hover:bg-slate-50/35',
                            )}
                          >
                            {isEditing && draft ? (
                              <div className="space-y-3">
                                <QuestionFields
                                  idPrefix={`edit-question-${item.id}`}
                                  draft={draft}
                                  onChange={setDraft}
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    onClick={() => saveEdit(item.id)}
                                    className="h-8 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700"
                                  >
                                    Save changes
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    onClick={cancelEdit}
                                    className="h-8 rounded-lg px-3 text-xs text-slate-600"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start gap-3.5">
                                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 tabular-nums">
                                  {index + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm leading-relaxed font-semibold text-slate-900 sm:text-[15px]">
                                    {item.question}
                                  </p>
                                  {item.reason && (
                                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-[13px]">
                                      {item.reason}
                                    </p>
                                  )}
                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {related.map((gap) => (
                                        <span
                                          key={gap.id}
                                          className={cn(
                                            'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                                            GAP_TONES[gap.kind],
                                          )}
                                        >
                                          {GAP_KIND_LABELS[gap.kind]} · {gap.title}
                                        </span>
                                      ))}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                      <CopyButton
                                        text={item.question}
                                        label="Copy question"
                                        copiedLabel="Copied"
                                        toastOnCopy={false}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => startEdit(item)}
                                        className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
                                      >
                                        <Pencil className="size-3.5" aria-hidden="true" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(item)}
                                        className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-slate-500 transition-colors hover:text-red-600"
                                      >
                                        <Trash2 className="size-3.5" aria-hidden="true" />
                                        Delete
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </section>
            )
          })}
        </div>
      )}

      <ClarificationEmailDialog
        open={composerOpen}
        onOpenChange={setComposerOpen}
        projectTitle={brief.title}
        clientName={briefDoc?.clientName}
        questions={items}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this question?"
        description={
          deleteTarget ? `"${deleteTarget.question}" will be removed from the question list.` : ''
        }
        confirmLabel="Delete question"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  )
}
