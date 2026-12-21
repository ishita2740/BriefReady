'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleAlert,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { deleteBriefRecord, errorMessage, listBriefRecords, updateBriefRecord } from '@/lib/client/brief-client'
import { formatDate } from '@/lib/export/report'
import type { BriefSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

const STAT_TONES: Record<string, string> = {
  confirmed: 'border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed',
  unclear: 'border-status-unclear-border bg-status-unclear-bg text-status-unclear',
  missing: 'border-status-missing-border bg-status-missing-bg text-status-missing',
  conflict: 'border-status-conflict-border bg-status-conflict-bg text-status-conflict',
  neutral: 'border-border bg-surface text-navy',
  primary: 'border-primary/25 bg-pale text-navy',
}

function MiniStat({ label, value, tone }: { label: string; value: string | number; tone: keyof typeof STAT_TONES }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
        STAT_TONES[tone],
      )}
    >
      <span className="font-heading text-xs leading-none font-bold tabular-nums">{value}</span>
      {label}
    </span>
  )
}

function EmptyBriefsIllustration() {
  return (
    <div className="relative mx-auto flex h-32 w-40 items-center justify-center" aria-hidden="true">
      {/* Subtle decorative blue dots and ring */}
      <span className="absolute top-3 left-4 size-2 rounded-full bg-sky/50 transition-transform duration-300 group-hover/empty:-translate-y-1" />
      <span className="absolute right-3 bottom-5 size-2.5 rounded-full bg-primary/25 transition-transform duration-300 group-hover/empty:translate-y-1" />
      <span className="absolute top-6 right-5 size-1.5 rounded-full bg-sky/70 transition-transform duration-300 group-hover/empty:translate-x-1" />
      <div className="absolute inset-x-4 bottom-2 h-6 rounded-full bg-pale/90 blur-md" />

      {/* Back tilted sheet */}
      <div className="absolute h-24 w-20 -rotate-10 rounded-xl border border-sky/35 bg-pale shadow-sm transition-transform duration-300 group-hover/empty:-translate-x-2 group-hover/empty:-rotate-12" />

      {/* Front checklist document card */}
      <div className="relative z-10 flex h-24 w-22 flex-col justify-between rounded-xl border border-sky/40 bg-white p-3 shadow-[0_14px_28px_-14px_rgba(9,47,104,0.28)] transition-transform duration-300 group-hover/empty:-translate-y-1.5 group-hover/empty:rotate-2">
        <div className="flex items-center justify-between">
          <span className="h-1.5 w-8 rounded-full bg-navy/80" />
          <span className="size-2 rounded-full bg-primary" />
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <span className="flex size-3.5 shrink-0 items-center justify-center rounded-[4px] bg-pale text-primary">
              <Check className="size-2.5 stroke-[3]" />
            </span>
            <span className="h-1.5 flex-1 rounded-full bg-border" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex size-3.5 shrink-0 items-center justify-center rounded-[4px] bg-pale text-primary">
              <Check className="size-2.5 stroke-[3]" />
            </span>
            <span className="h-1.5 w-9 rounded-full bg-border" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-3.5 shrink-0 rounded-[4px] border border-sky/50 bg-surface" />
            <span className="h-1.5 w-7 rounded-full bg-border/70" />
          </div>
        </div>
      </div>

      {/* Small floating accent badge */}
      <div className="absolute right-6 bottom-5 z-20 flex size-7 items-center justify-center rounded-lg border border-white bg-primary text-white shadow-[0_8px_18px_-8px_rgba(8,117,232,0.85)] transition-transform duration-300 group-hover/empty:translate-x-1 group-hover/empty:-translate-y-1">
        <Plus className="size-3.5 stroke-[2.5]" />
      </div>
    </div>
  )
}

export function BriefsView() {
  const { data, error, isLoading, isValidating, mutate } = useSWR('briefs', listBriefRecords, {
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
  const [renameTarget, setRenameTarget] = useState<BriefSummary | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<BriefSummary | null>(null)

  const mode = data?.mode ?? 'database'

  const openRename = (brief: BriefSummary) => {
    setRenameTarget(brief)
    setRenameValue(brief.title)
  }

  const submitRename = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!renameTarget) return
    const title = renameValue.trim()
    if (!title) {
      toast.error('Give the brief a title first.')
      return
    }
    setRenaming(true)
    try {
      await updateBriefRecord(renameTarget.id, mode, { title })
      await mutate()
      toast.success('Brief renamed')
      setRenameTarget(null)
    } catch (renameError) {
      toast.error(errorMessage(renameError))
    } finally {
      setRenaming(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteBriefRecord(deleteTarget.id, mode)
      toast.success('Brief deleted')
      await mutate()
    } catch (deleteError) {
      toast.error(errorMessage(deleteError))
    } finally {
      setDeleteTarget(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1150px] px-5 py-10 md:px-8 md:py-14">
      {/* Page Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow text-primary">Your workspace</p>
          <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-navy md:text-4xl">
            My Briefs
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            All your analysed client requests and editable project briefs, in one place.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => mutate()}
            disabled={isValidating}
            aria-label="Refresh briefs"
            className="h-10 rounded-xl border-border bg-white px-3.5 text-sm font-medium text-navy shadow-[0_2px_8px_-4px_rgba(9,47,104,0.1)] transition-colors hover:border-sky/60 hover:bg-pale/60 hover:text-navy"
          >
            <RefreshCw className={cn('size-4', isValidating && 'animate-spin')} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Link
            href="/#new-brief"
            className={cn(
              buttonVariants({ variant: 'default' }),
              'h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(8,117,232,0.85)] transition-all duration-200 hover:-translate-y-px hover:bg-[#0666CC] hover:shadow-[0_16px_28px_-12px_rgba(8,117,232,0.95)] active:translate-y-0',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            New Brief
          </Link>
        </div>
      </div>

      {/* Browser-only storage notice */}
      {mode === 'browser' && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-status-unclear-border bg-status-unclear-bg px-4 py-3 text-sm text-status-unclear">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Saved in this browser only. </span>
            The database is not connected right now, so briefs are stored in this browser. Clearing site data will
            remove them.
          </p>
        </div>
      )}

      {/* Error State */}
      {error && !data && (
        <div className="mx-auto mt-10 flex max-w-xl flex-col items-center rounded-2xl border border-status-missing-border bg-status-missing-bg px-6 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-white shadow-sm" aria-hidden="true">
            <CircleAlert className="size-5 text-status-missing" />
          </div>
          <h2 className="mt-4 font-heading text-xl font-bold text-navy">Your briefs couldn&apos;t be loaded</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{errorMessage(error)}</p>
          <Button onClick={() => mutate()} className="mt-5 h-10 rounded-xl px-4 text-sm font-semibold">
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {isLoading && !data && !error && (
        <div
          className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading briefs"
        >
          {[0, 1, 2].map((index) => (
            <div key={index} className="rounded-2xl border border-border bg-white p-5">
              <Skeleton className="h-5 w-4/5 rounded-md" />
              <Skeleton className="mt-2.5 h-3.5 w-3/5 rounded-md" />
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Skeleton className="h-5 w-20 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-24 rounded-md" />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3.5">
                <Skeleton className="h-9 w-24 rounded-lg" />
                <div className="flex gap-1.5">
                  <Skeleton className="size-9 rounded-lg" />
                  <Skeleton className="size-9 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {data && data.briefs.length === 0 && (
        <div className="group/empty mx-auto mt-10 max-w-lg rounded-2xl border border-sky/35 bg-white px-6 py-9 text-center shadow-[0_20px_50px_-28px_rgba(9,47,104,0.16)] transition-all duration-300 hover:border-sky/55 hover:shadow-[0_24px_54px_-28px_rgba(8,117,232,0.2)] sm:px-10 sm:py-11">
          <EmptyBriefsIllustration />
          <h2 className="mt-4 font-heading text-xl font-bold tracking-tight text-navy sm:text-2xl">
            No briefs yet.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Your next clear project starts with a client message.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/#new-brief"
              className={cn(
                buttonVariants({ variant: 'default' }),
                'group/cta h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-[0_12px_26px_-12px_rgba(8,117,232,0.85)] transition-all duration-200 hover:-translate-y-px hover:bg-[#0666CC] hover:shadow-[0_16px_30px_-12px_rgba(8,117,232,0.95)] active:translate-y-0',
              )}
            >
              Create your first brief
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      )}

      {/* Saved Briefs Card Grid */}
      {data && data.briefs.length > 0 && (
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.briefs.map((brief) => (
            <li
              key={brief.id}
              className="group flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-[0_12px_32px_-24px_rgba(9,47,104,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-sky/60 hover:shadow-[0_22px_44px_-24px_rgba(8,117,232,0.22)]"
            >
              <div className="flex-1">
                <h2 className="font-heading text-[17px] leading-snug font-bold text-navy">
                  <Link
                    href={`/brief/${brief.id}`}
                    className="rounded-md transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {brief.title}
                  </Link>
                </h2>

                <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                  <p>Updated {formatDate(brief.updatedAt)}</p>
                  <p>Created {formatDate(brief.createdAt)}</p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <MiniStat label="confirmed" value={brief.counts.confirmed} tone="confirmed" />
                  <MiniStat label="unclear" value={brief.counts.unclear} tone="unclear" />
                  <MiniStat label="missing" value={brief.counts.missing} tone="missing" />
                  {brief.counts.conflicts > 0 && (
                    <MiniStat label="conflicts" value={brief.counts.conflicts} tone="conflict" />
                  )}
                  <MiniStat
                    label="done"
                    value={`${brief.counts.checklistDone}/${brief.counts.checklistTotal}`}
                    tone="neutral"
                  />
                  <MiniStat label="questions" value={brief.counts.questions} tone="primary" />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-border/75 pt-3.5">
                <Link
                  href={`/brief/${brief.id}`}
                  className={cn(
                    buttonVariants({ variant: 'default' }),
                    'h-9 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0666CC]',
                  )}
                >
                  Open Brief
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openRename(brief)}
                    aria-label={`Rename "${brief.title}"`}
                    title="Rename"
                    className="size-9 rounded-xl text-muted-foreground hover:bg-pale/70 hover:text-navy"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(brief)}
                    aria-label={`Delete "${brief.title}"`}
                    title="Delete"
                    className="size-9 rounded-xl text-muted-foreground hover:bg-status-missing-bg hover:text-destructive"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Rename Dialog */}
      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
      >
        <DialogContent className="bg-background sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-navy">Rename brief</DialogTitle>
            <DialogDescription>
              Give this brief a name you will recognise. The client request and analysis stay the same.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitRename} className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="rename-brief" className="text-xs font-semibold text-navy">
                Brief title
              </label>
              <Input
                id="rename-brief"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={160}
                autoFocus
                className="h-10 rounded-xl border-input bg-background"
              />
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className="h-10 rounded-xl px-4" />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={renaming} className="h-10 rounded-xl px-4 font-semibold">
                {renaming ? 'Saving…' : 'Save name'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this brief?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" and everything in it — analysis, brief, checklist and questions — will be permanently deleted.`
            : ''
        }
        confirmLabel="Delete brief"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  )
}
