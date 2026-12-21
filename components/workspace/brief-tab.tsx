'use client'

import { useMemo, useState } from 'react'
import { FileDown, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { buildInitialSections, makeId } from '@/lib/brief/builder'
import { buildBriefText } from '@/lib/export/report'
import type { BriefRecord, BriefSection } from '@/lib/types'

type BriefTabProps = {
  brief: BriefRecord
  title: string
  sections: BriefSection[]
  onTitleChange: (value: string) => void
  onChange: (sections: BriefSection[]) => void
  onReset: () => void
  onDownloadPdf: () => void
}

function estimateRows(content: string) {
  const lineCount = content.split('\n').length
  const wrapped = Math.ceil(content.length / 95)
  return Math.min(24, Math.max(2, lineCount + wrapped))
}

export function BriefTab({ brief, title, sections, onTitleChange, onChange, onReset, onDownloadPdf }: BriefTabProps) {
  const [resetOpen, setResetOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<BriefSection | null>(null)

  const aiSections = useMemo(() => buildInitialSections(brief.analysis), [brief.analysis])
  const pristine = useMemo(() => JSON.stringify(aiSections) === JSON.stringify(sections), [aiSections, sections])

  const updateSection = (id: string, patch: Partial<Pick<BriefSection, 'title' | 'content'>>) => {
    onChange(sections.map((section) => (section.id === id ? { ...section, ...patch } : section)))
  }

  const addSection = () => {
    const section: BriefSection = { id: makeId('sec'), title: 'New section', content: '' }
    onChange([...sections, section])
    window.setTimeout(() => {
      document.getElementById(`brief-section-${section.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      document.getElementById(`brief-section-title-${section.id}`)?.focus()
    }, 80)
  }

  const confirmRemove = () => {
    if (!removeTarget) return
    onChange(sections.filter((section) => section.id !== removeTarget.id))
    toast.success('Section removed')
    setRemoveTarget(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-xl font-bold tracking-tight text-navy md:text-2xl">
            Editable project brief
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground md:text-[15px]">
            Written only from what your client said. Edit any section — your changes save automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setResetOpen(true)}
            disabled={pristine}
            className="h-10 rounded-xl px-3.5 text-sm"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset to AI version
          </Button>
          <CopyButton
            variant="outline"
            text={buildBriefText(title, sections)}
            label="Copy brief"
            copiedLabel="Project brief copied"
          />
          <Button onClick={onDownloadPdf} className="h-10 rounded-xl px-4 text-sm font-semibold">
            <FileDown className="size-4" aria-hidden="true" />
            Download PDF
          </Button>
        </div>
      </div>

      <article className="mt-5 rounded-[1.75rem] border border-border bg-card p-6 shadow-[0_26px_70px_-48px_rgba(9,47,104,0.55)] md:p-10">
        <header className="border-b border-border pb-6">
          <p className="eyebrow text-primary">Project brief</p>
          <input
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            aria-label="Project brief title"
            maxLength={160}
            className="-mx-2 mt-2 w-[calc(100%+1rem)] rounded-lg border border-transparent bg-transparent px-2 py-1 font-heading text-2xl leading-tight font-extrabold tracking-tight text-navy outline-none transition-colors hover:border-border/70 focus:border-ring focus:bg-background md:text-3xl"
          />
          <p className="mt-2 text-sm text-muted-foreground">
            Prepared from the original client message. Sections marked &ldquo;To be confirmed with the
            client&rdquo; still need answers.
          </p>
        </header>

        <div className="divide-y divide-border/80">
          {sections.map((section) => (
            <section key={section.id} id={`brief-section-${section.id}`} className="py-5">
              <div className="flex items-center justify-between gap-2">
                <input
                  id={`brief-section-title-${section.id}`}
                  value={section.title}
                  onChange={(event) => updateSection(section.id, { title: event.target.value })}
                  aria-label="Section title"
                  className="-mx-2.5 w-full rounded-lg border border-transparent px-2.5 py-1 text-[13px] font-bold tracking-[0.08em] text-primary uppercase outline-none transition-colors hover:border-border/70 focus:border-ring focus:bg-background"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setRemoveTarget(section)}
                  aria-label={`Remove section "${section.title}"`}
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
              <textarea
                value={section.content}
                onChange={(event) => updateSection(section.id, { content: event.target.value })}
                rows={estimateRows(section.content)}
                aria-label={`${section.title} content`}
                placeholder="Leave empty if this still needs to be confirmed with the client."
                className="field-sizing-content -mx-2.5 mt-1.5 block w-[calc(100%+1.25rem)] resize-y rounded-xl border border-transparent bg-transparent px-2.5 py-2 text-[15px] leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-border/70 focus:border-ring focus:bg-background"
              />
            </section>
          ))}
        </div>

        <div className="border-t border-border pt-6">
          <Button variant="outline" onClick={addSection} className="h-10 rounded-xl px-4 text-sm">
            <Plus className="size-4" aria-hidden="true" />
            Add section
          </Button>
        </div>
      </article>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset the brief to the AI version?"
        description="Every section is replaced with the original analysis output. Any edits you made to the brief will be lost."
        confirmLabel="Reset brief"
        destructive
        onConfirm={onReset}
      />

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null)
        }}
        title="Remove this section?"
        description={
          removeTarget
            ? `"${removeTarget.title}" and everything written in it will be removed from the brief.`
            : ''
        }
        confirmLabel="Remove section"
        destructive
        onConfirm={confirmRemove}
      />
    </div>
  )
}
