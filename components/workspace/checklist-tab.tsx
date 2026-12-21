'use client'

import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { makeId } from '@/lib/brief/builder'
import { buildChecklistText } from '@/lib/export/report'
import { DELIVERABLE_STATUSES, type AnalysisResult, type ChecklistItem, type DeliverableStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

type ChecklistTabProps = {
  items: ChecklistItem[]
  analysis: AnalysisResult
  onChange: (items: ChecklistItem[]) => void
}

type Draft = {
  title: string
  description: string
  notes: string
  status: DeliverableStatus
}

const GROUPS: Array<{ status: DeliverableStatus; title: string; hint: string }> = [
  {
    status: 'confirmed',
    title: 'Confirmed deliverables',
    hint: 'Explicitly required by the client message.',
  },
  {
    status: 'proposed',
    title: 'Proposed — needs client approval',
    hint: 'Suggested by BriefReady or added by you. Not agreed scope until the client says yes.',
  },
]

function toDraft(item: ChecklistItem): Draft {
  return { title: item.title, description: item.description, notes: item.notes, status: item.status }
}

export function ChecklistTab({ items, analysis, onChange }: ChecklistTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ChecklistItem | null>(null)

  const requirementTitles = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of analysis.confirmedRequirements) map.set(item.id, item.title)
    for (const item of analysis.unclearRequirements) map.set(item.id, item.title)
    return map
  }, [analysis.confirmedRequirements, analysis.unclearRequirements])

  const total = items.length
  const done = items.filter((item) => item.isCompleted).length
  const percent = total > 0 ? Math.round((done / total) * 100) : 0

  const commit = (next: ChecklistItem[]) => {
    onChange(next.map((item, index) => ({ ...item, sortOrder: index })))
  }

  const startEdit = (item: ChecklistItem) => {
    setEditingId(item.id)
    setDraft(toDraft(item))
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
  }

  const saveEdit = (id: string) => {
    if (!draft) return
    const title = draft.title.trim()
    if (!title) {
      toast.error('Give the deliverable a title before saving.')
      return
    }
    if (!DELIVERABLE_STATUSES.includes(draft.status)) return
    commit(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              title,
              description: draft.description.trim(),
              notes: draft.notes.trim(),
              status: draft.status,
            }
          : item,
      ),
    )
    cancelEdit()
  }

  const addItem = () => {
    const id = makeId('chk')
    const nextItem: ChecklistItem = {
      id,
      title: 'New deliverable',
      description: '',
      status: 'proposed',
      isCompleted: false,
      notes: '',
      sourceRequirementIds: [],
      sortOrder: items.length,
    }
    onChange([...items, nextItem])
    setEditingId(id)
    setDraft(toDraft(nextItem))
    window.setTimeout(() => {
      document.getElementById(`checklist-item-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      document.getElementById(`checklist-title-${id}`)?.focus()
    }, 80)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    commit(items.filter((item) => item.id !== deleteTarget.id))
    if (editingId === deleteTarget.id) cancelEdit()
    toast.success('Deliverable removed')
    setDeleteTarget(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-xl font-bold tracking-tight text-navy md:text-2xl">
            Deliverables checklist
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground md:text-[15px]">
            Track what the project must deliver. Tick items off as you go, add your own, and keep notes against each
            one.
          </p>
        </div>
        <CopyButton
          variant="outline"
          text={buildChecklistText(items)}
          label="Copy checklist"
          copiedLabel="Deliverables checklist copied"
        />
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-card p-4 md:p-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-navy">
            {done} of {total} complete
          </span>
          <span className="text-muted-foreground tabular-nums">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-label="Deliverables completed"
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.status === group.status)
        return (
          <section key={group.status} aria-label={group.title} className="mt-8">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <h3 className="font-heading text-base font-bold text-navy">{group.title}</h3>
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">{groupItems.length}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{group.hint}</p>

            {groupItems.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
                Nothing here yet.
              </p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {groupItems.map((item) => {
                  const isEditing = editingId === item.id && draft !== null
                  const linked = item.sourceRequirementIds
                    .map((id) => requirementTitles.get(id))
                    .filter(Boolean) as string[]
                  return (
                    <li
                      key={item.id}
                      id={`checklist-item-${item.id}`}
                      className={cn(
                        'rounded-2xl border bg-card p-4 transition-colors md:p-5',
                        isEditing ? 'border-primary/40' : 'border-border',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        {!isEditing && (
                          <Checkbox
                            checked={item.isCompleted}
                            onCheckedChange={(checked) =>
                              commit(
                                items.map((entry) =>
                                  entry.id === item.id ? { ...entry, isCompleted: checked === true } : entry,
                                ),
                              )
                            }
                            aria-label={
                              item.isCompleted
                                ? `Mark "${item.title}" as not complete`
                                : `Mark "${item.title}" as complete`
                            }
                            className="mt-0.5 size-5 rounded-md"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          {isEditing && draft ? (
                            <div className="grid gap-3">
                              <div className="grid gap-1.5">
                                <label htmlFor={`checklist-title-${item.id}`} className="text-xs font-semibold text-navy">
                                  Title
                                </label>
                                <Input
                                  id={`checklist-title-${item.id}`}
                                  value={draft.title}
                                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                                  className="h-10 rounded-xl border-input bg-background"
                                />
                              </div>
                              <div className="grid gap-1.5">
                                <label
                                  htmlFor={`checklist-description-${item.id}`}
                                  className="text-xs font-semibold text-navy"
                                >
                                  Description
                                </label>
                                <Textarea
                                  id={`checklist-description-${item.id}`}
                                  rows={2}
                                  value={draft.description}
                                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                                  placeholder="What does “done” look like for this deliverable?"
                                  className="rounded-xl border-input bg-background text-sm"
                                />
                              </div>
                              <div className="grid gap-1.5">
                                <label htmlFor={`checklist-notes-${item.id}`} className="text-xs font-semibold text-navy">
                                  Notes
                                </label>
                                <Textarea
                                  id={`checklist-notes-${item.id}`}
                                  rows={2}
                                  value={draft.notes}
                                  onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                                  placeholder="Anything to remember while delivering this…"
                                  className="rounded-xl border-input bg-background text-sm"
                                />
                              </div>
                              <div className="grid gap-1.5 sm:max-w-xs">
                                <label htmlFor={`checklist-status-${item.id}`} className="text-xs font-semibold text-navy">
                                  Status
                                </label>
                                <Select
                                  value={draft.status}
                                  onValueChange={(value) => setDraft({ ...draft, status: value as DeliverableStatus })}
                                >
                                  <SelectTrigger
                                    id={`checklist-status-${item.id}`}
                                    className="h-10 w-full rounded-xl border-input bg-background"
                                  >
                                    <SelectValue>
                                      {(value) =>
                                        value === 'confirmed'
                                          ? 'Confirmed in client request'
                                          : 'Proposed — needs approval'
                                      }
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="confirmed">Confirmed in client request</SelectItem>
                                    <SelectItem value="proposed">Proposed — needs approval</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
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
                              <div className="flex items-start justify-between gap-2">
                                <h4
                                  className={cn(
                                    'font-heading text-[15px] leading-snug font-bold text-navy',
                                    item.isCompleted && 'text-muted-foreground line-through decoration-muted-foreground/60',
                                  )}
                                >
                                  {item.title}
                                </h4>
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => startEdit(item)}
                                    aria-label={`Edit "${item.title}"`}
                                    className="text-muted-foreground hover:text-navy"
                                  >
                                    <Pencil className="size-3.5" aria-hidden="true" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => setDeleteTarget(item)}
                                    aria-label={`Delete "${item.title}"`}
                                    className="text-muted-foreground hover:text-destructive"
                                  >
                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                  </Button>
                                </div>
                              </div>
                              {item.description && (
                                <p className="mt-1 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                              )}
                              {linked.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  {linked.map((label) => (
                                    <span
                                      key={label}
                                      className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] text-muted-foreground"
                                    >
                                      From: {label}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {item.notes.trim() && (
                                <p className="mt-3 rounded-xl border border-border/80 bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                                  <span className="font-semibold text-navy">Note: </span>
                                  {item.notes}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}

      <div className="mt-8">
        <Button variant="outline" onClick={addItem} className="h-10 rounded-xl px-4 text-sm">
          <Plus className="size-4" aria-hidden="true" />
          Add deliverable
        </Button>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this deliverable?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from the checklist. You can add it again later, but its notes and progress will be lost.`
            : ''
        }
        confirmLabel="Delete deliverable"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  )
}
