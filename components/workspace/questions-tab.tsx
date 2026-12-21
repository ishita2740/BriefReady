'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, MessageCircleQuestion, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { makeId } from '@/lib/brief/builder'
import { GAP_KIND_LABELS, collectGaps } from '@/lib/brief/gaps'
import { buildClientQuestionnaireText, buildQuestionsText } from '@/lib/export/report'
import {
  PRIORITIES,
  PRIORITY_LABELS,
  type BriefGap,
  type BriefRecord,
  type Priority,
  type QuestionItem,
} from '@/lib/types'
import { cn } from '@/lib/utils'

type QuestionsTabProps = {
  brief: BriefRecord
  items: QuestionItem[]
  onChange: (items: QuestionItem[]) => void
}

type Draft = { question: string; reason: string; priority: Priority }

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

const GROUP_HINTS: Record<Priority, string> = {
  high: 'Blocking questions — ask these before you scope or quote the work.',
  medium: 'Important, but the project can start without them.',
  low: 'Worth clarifying when there is time.',
}

const GAP_TONES: Record<BriefGap['kind'], string> = {
  unclear: 'border-status-unclear-border bg-status-unclear-bg text-status-unclear',
  missing: 'border-status-missing-border bg-status-missing-bg text-status-missing',
  conflict: 'border-status-conflict-border bg-status-conflict-bg text-status-conflict',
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
        <label htmlFor={`${idPrefix}-question`} className="text-xs font-semibold text-navy">
          Question
        </label>
        <Textarea
          id={`${idPrefix}-question`}
          rows={2}
          value={draft.question}
          onChange={(event) => onChange({ ...draft, question: event.target.value })}
          placeholder="What exactly do you need to ask your client?"
          className="rounded-xl border-input bg-background text-sm"
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-reason`} className="text-xs font-semibold text-navy">
          Why it matters
        </label>
        <Textarea
          id={`${idPrefix}-reason`}
          rows={2}
          value={draft.reason}
          onChange={(event) => onChange({ ...draft, reason: event.target.value })}
          placeholder="Why does the answer change the work?"
          className="rounded-xl border-input bg-background text-sm"
        />
      </div>
      <div className="grid gap-1.5 sm:max-w-xs">
        <label htmlFor={`${idPrefix}-priority`} className="text-xs font-semibold text-navy">
          Priority
        </label>
        <Select value={draft.priority} onValueChange={(value) => onChange({ ...draft, priority: value as Priority })}>
          <SelectTrigger id={`${idPrefix}-priority`} className="h-10 w-full rounded-xl border-input bg-background">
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

export function QuestionsTab({ brief, items, onChange }: QuestionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [adding, setAdding] = useState(false)
  const [newDraft, setNewDraft] = useState<Draft>({ question: '', reason: '', priority: 'high' })
  const [deleteTarget, setDeleteTarget] = useState<QuestionItem | null>(null)

  const gapById = useMemo(() => new Map(collectGaps(brief.analysis).map((gap) => [gap.id, gap])), [brief.analysis])

  const commit = (next: QuestionItem[]) => {
    onChange(next.map((item, index) => ({ ...item, sortOrder: index })))
  }

  const startEdit = (item: QuestionItem) => {
    setEditingId(item.id)
    setDraft({ question: item.question, reason: item.reason, priority: item.priority })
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

  const closeNew = () => {
    setAdding(false)
    setNewDraft({ question: '', reason: '', priority: 'high' })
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
    closeNew()
    toast.success('Question added')
  }

  const moveWithinPriority = (item: QuestionItem, direction: -1 | 1) => {
    const samePriority = items.filter((entry) => entry.priority === item.priority)
    const position = samePriority.findIndex((entry) => entry.id === item.id)
    const swapWith = samePriority[position + direction]
    if (!swapWith) return
    const from = items.findIndex((entry) => entry.id === item.id)
    const to = items.findIndex((entry) => entry.id === swapWith.id)
    const next = [...items]
    next[from] = items[to]
    next[to] = items[from]
    commit(next)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    commit(items.filter((item) => item.id !== deleteTarget.id))
    if (editingId === deleteTarget.id) cancelEdit()
    toast.success('Question removed')
    setDeleteTarget(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-xl font-bold tracking-tight text-navy md:text-2xl">
            Client clarification questions
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground md:text-[15px]">
            The questions worth asking before you commit to scope. Send them one at a time or as a ready-made email.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            variant="outline"
            text={buildQuestionsText(items, brief.analysis)}
            label="Copy all questions"
            copiedLabel="Client questions copied"
          />
          <CopyButton
            variant="outline"
            text={buildClientQuestionnaireText(brief, items)}
            label="Copy client email"
            copiedLabel="Client questionnaire copied"
          />
          <Button
            onClick={() => {
              setAdding(true)
              setEditingId(null)
              setDraft(null)
            }}
            className="h-10 rounded-xl px-4 text-sm font-semibold"
          >
            <Plus className="size-4" aria-hidden="true" />
            New question
          </Button>
        </div>
      </div>

      {adding && (
        <div className="mt-6 rounded-2xl border border-primary/40 bg-card p-4 md:p-5">
          <h3 className="font-heading text-base font-bold text-navy">New question</h3>
          <div className="mt-3">
            <QuestionFields idPrefix="new-question" draft={newDraft} onChange={setNewDraft} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button onClick={saveNew} className="h-9 rounded-lg px-4 text-sm font-semibold">
              Add question
            </Button>
            <Button variant="ghost" onClick={closeNew} className="h-9 rounded-lg px-3 text-sm">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {items.length === 0 && !adding && (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          No client questions yet. Add one, or reset the analysis to see what BriefReady suggested.
        </p>
      )}

      {PRIORITY_ORDER.map((priority) => {
        const group = items.filter((item) => item.priority === priority)
        if (group.length === 0) return null
        return (
          <section key={priority} aria-label={`${PRIORITY_LABELS[priority]} priority questions`} className="mt-8">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <h3 className="font-heading text-base font-bold text-navy">{PRIORITY_LABELS[priority]} priority</h3>
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">{group.length}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{GROUP_HINTS[priority]}</p>

            <ul className="mt-3 grid gap-3">
              {group.map((item, index) => {
                const isEditing = editingId === item.id && draft !== null
                const related = item.relatedGapIds
                  .map((gapId) => gapById.get(gapId))
                  .filter((gap): gap is BriefGap => Boolean(gap))
                return (
                  <li
                    key={item.id}
                    className={cn(
                      'rounded-2xl border bg-card p-4 transition-colors md:p-5',
                      isEditing ? 'border-primary/40' : 'border-border',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-navy tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        {isEditing && draft ? (
                          <div className="grid gap-3">
                            <QuestionFields idPrefix={`edit-question-${item.id}`} draft={draft} onChange={setDraft} />
                            <div className="flex flex-wrap items-center gap-2">
                              <Button onClick={() => saveEdit(item.id)} className="h-9 rounded-lg px-4 text-sm font-semibold">
                                Save changes
                              </Button>
                              <Button variant="ghost" onClick={cancelEdit} className="h-9 rounded-lg px-3 text-sm">
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-[15px] leading-relaxed font-medium text-navy">{item.question}</p>
                            {item.reason && (
                              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                <span className="font-medium text-navy">Why it matters: </span>
                                {item.reason}
                              </p>
                            )}
                            {related.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {related.map((gap) => (
                                  <span
                                    key={gap.id}
                                    className={cn(
                                      'rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
                                      GAP_TONES[gap.kind],
                                    )}
                                  >
                                    {GAP_KIND_LABELS[gap.kind]} · {gap.title}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                              <CopyButton text={item.question} label="Copy question" copiedLabel="Question copied" />
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-muted-foreground transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => moveWithinPriority(item, -1)}
                                disabled={index === 0}
                                className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-muted-foreground transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
                                aria-label={`Move question up: ${item.question}`}
                              >
                                <ArrowUp className="size-3.5" aria-hidden="true" />
                                Move up
                              </button>
                              <button
                                type="button"
                                onClick={() => moveWithinPriority(item, 1)}
                                disabled={index === group.length - 1}
                                className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-muted-foreground transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
                                aria-label={`Move question down: ${item.question}`}
                              >
                                <ArrowDown className="size-3.5" aria-hidden="true" />
                                Move down
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-muted-foreground transition-colors hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {items.length > 0 && (
        <p className="mt-8 flex items-start gap-2 rounded-2xl border border-border bg-surface px-4 py-3.5 text-xs leading-relaxed text-muted-foreground">
          <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Questions are ordered by priority. &ldquo;Copy client email&rdquo; wraps them into a short message you can
          paste into an email or chat.
        </p>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this question?"
        description={deleteTarget ? `"${deleteTarget.question}" will be removed from the question list.` : ''}
        confirmLabel="Delete question"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  )
}
