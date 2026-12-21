'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  AlertTriangle,
  Check,
  CircleAlert,
  FileDown,
  Loader2,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyButton } from '@/components/copy-button'
import type { HighlightRange } from '@/components/workspace/original-request'
import { BriefEditorSection } from '@/components/workspace/report/brief-editor-section'
import { OverviewSection } from '@/components/workspace/report/overview-section'
import { QuestionsSection } from '@/components/workspace/report/questions-section'
import { RequirementsSection } from '@/components/workspace/report/requirements-section'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  buildProjectBriefDoc,
  buildProjectBriefPlainText,
  parseProjectBriefDoc,
  serializeProjectBriefDoc,
  type ProjectBriefDoc,
} from '@/lib/brief/document'
import {
  ApiCallError,
  deleteBriefRecord,
  errorMessage,
  loadBriefRecord,
  saveQuestionItems,
  updateBriefRecord,
} from '@/lib/client/brief-client'
import { pdfFileName } from '@/lib/export/pdf'
import { buildProjectBriefPdf } from '@/lib/export/project-brief-pdf'
import { buildCompleteReport, formatDate } from '@/lib/export/report'
import type {
  BriefRecord,
  BriefSection,
  EvidenceQuote,
  QuestionItem,
  StorageMode,
} from '@/lib/types'
import { cn } from '@/lib/utils'

type SaveKind = 'title' | 'brief' | 'questions'
type SectionKey = 'overview' | 'requirements' | 'questions' | 'brief'
type RequirementsFocus = 'confirmed' | 'unclear' | 'missing' | null

const SECTIONS: Array<{ key: SectionKey; num: string; label: string }> = [
  { key: 'overview', num: '01', label: 'Overview' },
  { key: 'requirements', num: '02', label: 'Requirements' },
  { key: 'questions', num: '03', label: 'Client Questions' },
  { key: 'brief', num: '04', label: 'Project Brief' },
]

const SECTION_KEYS = new Set<SectionKey>(SECTIONS.map((s) => s.key))
const EASE = [0.22, 1, 0.36, 1] as const

function SaveIndicator({
  pending,
  dirty,
  saveError,
  onRetry,
}: {
  pending: number
  dirty: boolean
  saveError: string | null
  onRetry: () => void
}) {
  if (saveError) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-status-conflict" title={saveError}>
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        Couldn&apos;t save.
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md font-semibold underline underline-offset-2 hover:no-underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Retry
        </button>
      </span>
    )
  }
  if (pending > 0 || dirty) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        Saving…
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600" aria-live="polite">
      <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
      Saved to browser
    </span>
  )
}

function ReportSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading report">
      <div className="border-b border-border bg-white">
        <div className="mx-auto max-w-5xl px-5 py-4 md:px-8">
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="mt-2.5 h-8 w-72 max-w-full rounded-lg" />
          <Skeleton className="mt-2 h-4 w-48 rounded-md" />
        </div>
      </div>
      <div className="mx-auto max-w-5xl space-y-6 px-5 py-8 md:px-8">
        <div className="rounded-2xl border border-border bg-white p-7">
          <Skeleton className="h-6 w-56 rounded-md" />
          <Skeleton className="mt-4 h-28 rounded-xl" />
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function BriefWorkspace({ briefId }: { briefId: string }) {
  const router = useRouter()
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [mode, setMode] = useState<StorageMode>('database')
  const [record, setRecord] = useState<BriefRecord | null>(null)
  const [title, setTitle] = useState('')
  const [sections, setSections] = useState<BriefSection[]>([])
  const [briefDoc, setBriefDoc] = useState<ProjectBriefDoc | null>(null)
  const [questions, setQuestions] = useState<QuestionItem[]>([])
  const [activeSection, setActiveSection] = useState<SectionKey>('overview')
  const [reqFocus, setReqFocus] = useState<RequirementsFocus>(null)
  const [highlight, setHighlight] = useState<HighlightRange | null>(null)
  const [pending, setPending] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const markRef = useRef<HTMLElement | null>(null)
  const targetRef = useRef<{ id: string; mode: StorageMode } | null>(null)
  const latestRef = useRef({
    title: '',
    sections: [] as BriefSection[],
    questions: [] as QuestionItem[],
  })
  latestRef.current = { title, sections, questions }
  const dirtyKindsRef = useRef<Set<SaveKind>>(new Set())
  const revisionsRef = useRef<Record<SaveKind, number>>({ title: 0, brief: 0, questions: 0 })
  const timersRef = useRef<Partial<Record<SaveKind, number>>>({})
  const chainsRef = useRef<Partial<Record<SaveKind, Promise<void>>>>({})

  // Sync active section with URL hash so browser Back / Forward works seamlessly.
  useEffect(() => {
    const readHash = () => {
      const raw = window.location.hash.replace(/^#/, '') as SectionKey
      if (SECTION_KEYS.has(raw)) setActiveSection(raw)
    }
    readHash()
    window.addEventListener('hashchange', readHash)
    return () => window.removeEventListener('hashchange', readHash)
  }, [])

  const selectSection = useCallback((key: SectionKey, nextReqFocus: RequirementsFocus = null) => {
    setActiveSection(key)
    setReqFocus(nextReqFocus)
    if (typeof window !== 'undefined') {
      if (window.location.hash !== `#${key}`) {
        window.history.pushState(null, '', `#${key}`)
      }
      if (!nextReqFocus) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    flushRef.current()
    for (const timer of Object.values(timersRef.current)) {
      if (timer) window.clearTimeout(timer)
    }
    timersRef.current = {}
    dirtyKindsRef.current.clear()
    setDirty(false)
    setPending(0)
    setSaveError(null)
    setDeleteOpen(false)
    setHighlight(null)
    setLoadError('')
    setLoadState('loading')

    loadBriefRecord(briefId)
      .then(({ brief, mode: loadedMode }) => {
        if (cancelled) return
        targetRef.current = { id: brief.id, mode: loadedMode }
        setRecord(brief)
        setMode(loadedMode)
        setTitle(brief.title)
        const loadedQuestions = [...brief.questions].sort((a, b) => a.sortOrder - b.sortOrder)
        const parsedDoc = parseProjectBriefDoc(brief.editedBrief?.sections, brief.analysis, loadedQuestions)
        setBriefDoc(parsedDoc)
        setSections(serializeProjectBriefDoc(parsedDoc))
        setQuestions(loadedQuestions)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiCallError && error.code === 'NOT_FOUND') {
          setLoadState('missing')
        } else {
          setLoadError(errorMessage(error))
          setLoadState('error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [briefId])

  useEffect(() => {
    if (!highlight || activeSection !== 'overview') return
    const timer = window.setTimeout(() => {
      markRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [highlight, activeSection])

  const performSave = useCallback(async (kind: SaveKind, target: { id: string; mode: StorageMode }) => {
    const snapshot = latestRef.current
    const revision = revisionsRef.current[kind]
    setPending((count) => count + 1)
    try {
      if (kind === 'title') {
        const nextTitle = snapshot.title.trim() || 'Untitled client request'
        await updateBriefRecord(target.id, target.mode, { title: nextTitle })
      } else if (kind === 'brief') {
        await updateBriefRecord(target.id, target.mode, { editedBrief: { sections: snapshot.sections } })
      } else {
        await saveQuestionItems(target.id, target.mode, snapshot.questions)
      }
      setSaveError(null)
      if (revisionsRef.current[kind] === revision) {
        dirtyKindsRef.current.delete(kind)
        if (dirtyKindsRef.current.size === 0) setDirty(false)
      }
    } catch (error) {
      setSaveError(errorMessage(error))
    } finally {
      setPending((count) => Math.max(0, count - 1))
    }
  }, [])

  const enqueueSave = useCallback(
    (kind: SaveKind) => {
      const target = targetRef.current
      if (!target) return
      const chain = chainsRef.current[kind] ?? Promise.resolve()
      const next = chain.then(() => performSave(kind, target))
      chainsRef.current[kind] = next.catch(() => undefined)
    },
    [performSave],
  )

  const scheduleSave = useCallback(
    (kind: SaveKind, delay = 700) => {
      revisionsRef.current[kind] += 1
      dirtyKindsRef.current.add(kind)
      setDirty(true)
      setSaveError(null)
      const existing = timersRef.current[kind]
      if (existing) window.clearTimeout(existing)
      timersRef.current[kind] = window.setTimeout(() => {
        timersRef.current[kind] = undefined
        enqueueSave(kind)
      }, delay)
    },
    [enqueueSave],
  )

  const flushDirty = useCallback(() => {
    for (const kind of Array.from(dirtyKindsRef.current)) {
      const timer = timersRef.current[kind]
      if (timer) {
        window.clearTimeout(timer)
        timersRef.current[kind] = undefined
      }
      enqueueSave(kind)
    }
  }, [enqueueSave])

  const flushRef = useRef(flushDirty)
  flushRef.current = flushDirty

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyKindsRef.current.size > 0) {
        flushRef.current()
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      flushRef.current()
    }
  }, [])

  const updateTitle = (value: string) => {
    setTitle(value)
    scheduleSave('title', 800)
  }

  const commitTitle = () => {
    const trimmed = title.trim()
    if (!trimmed) {
      setTitle('Untitled client request')
      scheduleSave('title', 0)
      return
    }
    if (trimmed !== title) {
      setTitle(trimmed)
      scheduleSave('title', 0)
    }
  }

  const updateBriefDoc = (next: ProjectBriefDoc) => {
    const versioned: ProjectBriefDoc =
      next.docVersion === 1 ? { ...next, docVersion: 2 } : next
    setBriefDoc(versioned)
    setSections(serializeProjectBriefDoc(versioned))
    scheduleSave('brief')
  }

  const updateQuestions = (next: QuestionItem[]) => {
    setQuestions(next)
    scheduleSave('questions', 250)
  }

  const resetBrief = () => {
    if (!record) return
    const fresh = buildProjectBriefDoc(record.analysis, questions)
    setBriefDoc(fresh)
    setSections(serializeProjectBriefDoc(fresh))
    scheduleSave('brief', 0)
  }

  const handleViewSource = (quote: EvidenceQuote | undefined, id: string) => {
    if (!quote || quote.start === null || quote.end === null) return
    setHighlight({ start: quote.start, end: quote.end, id })
    selectSection('overview')
  }

  const handleNavigateKpi = (target: 'confirmed' | 'unclear' | 'missing' | 'questions') => {
    if (target === 'questions') {
      selectSection('questions')
      return
    }
    selectSection('requirements', target)
  }

  const handleNavKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % SECTIONS.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + SECTIONS.length) % SECTIONS.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = SECTIONS.length - 1
    else return
    event.preventDefault()
    const nextKey = SECTIONS[nextIndex].key
    selectSection(nextKey)
    document.getElementById(`report-nav-${nextKey}`)?.focus()
  }

  const handleDownloadReportPdf = () => {
    if (!record || !briefDoc) return
    try {
      const doc = buildProjectBriefPdf({ ...record, title }, briefDoc, title)
      doc.save(pdfFileName(title))
      toast.success('Project brief PDF downloaded')
    } catch {
      toast.error('The PDF could not be generated. Please try again.')
    }
  }

  const handleDelete = async () => {
    try {
      dirtyKindsRef.current.clear()
      setDirty(false)
      await deleteBriefRecord(briefId, mode)
      toast.success('Brief deleted')
      router.push('/briefs')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const verifiedConfirmedCount = useMemo(
    () => (record ? record.analysis.confirmedRequirements.filter((item) => item.evidence?.verified).length : 0),
    [record],
  )

  if (loadState === 'loading') return <ReportSkeleton />

  if (loadState === 'missing') {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center md:py-28">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-pale" aria-hidden="true">
          <SearchX className="size-5 text-primary" />
        </div>
        <h1 className="mt-5 font-heading text-2xl font-bold tracking-tight text-navy">
          We couldn&apos;t find that brief
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          It may have been deleted, or it was created in a different browser session.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/briefs" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 rounded-xl px-4 text-sm')}>
            Back to My Briefs
          </Link>
          <Link
            href="/#new-brief"
            className={cn(buttonVariants({ variant: 'default' }), 'h-10 rounded-xl px-4 text-sm font-semibold')}
          >
            Start a new brief
          </Link>
        </div>
      </div>
    )
  }

  if (loadState === 'error' || !record) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center md:py-28">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-status-missing-bg" aria-hidden="true">
          <CircleAlert className="size-5 text-status-missing" />
        </div>
        <h1 className="mt-5 font-heading text-2xl font-bold tracking-tight text-navy">
          This report couldn&apos;t be loaded
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {loadError || 'Something went wrong while loading your report. Please try again.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()} className="h-10 rounded-xl px-4 text-sm font-semibold">
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
          <Link href="/briefs" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 rounded-xl px-4 text-sm')}>
            Back to My Briefs
          </Link>
        </div>
      </div>
    )
  }

  const reportText = briefDoc
    ? buildProjectBriefPlainText({ ...record, title }, briefDoc, title)
    : buildCompleteReport({ ...record, title }, sections, [], questions)

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F7F8FC]">
        {/* Refined Report Header */}
        <header className="sticky top-16 z-30 border-b border-slate-200/85 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-5xl px-5 py-4.5 md:px-8 md:py-5">
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="min-w-0 flex-1">
                <input
                  value={title}
                  onChange={(event) => updateTitle(event.target.value)}
                  onBlur={commitTitle}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    if (event.nativeEvent.isComposing || event.keyCode === 229) return
                    event.preventDefault()
                    event.currentTarget.blur()
                  }}
                  aria-label="Project title"
                  maxLength={160}
                  className="-mx-2 block w-[calc(100%+1rem)] max-w-2xl rounded-lg border border-transparent bg-transparent px-2 py-1 font-heading text-xl font-extrabold tracking-tight text-navy outline-none transition-colors hover:border-border focus:border-ring focus:bg-surface sm:text-2xl"
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                  <span>Analysed {formatDate(record.analysis.analyzedAt)}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <SaveIndicator pending={pending} dirty={dirty} saveError={saveError} onRetry={flushDirty} />
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <CopyButton
                  variant="outline"
                  text={reportText}
                  label="Copy report"
                  copiedLabel="Complete report copied"
                  className="h-9 rounded-xl px-3.5 text-xs sm:text-sm"
                />
                <Button
                  onClick={handleDownloadReportPdf}
                  className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-[0_8px_18px_-10px_rgba(8,117,232,0.8)] hover:bg-[#0666CC] sm:text-sm"
                >
                  <FileDown className="size-4" aria-hidden="true" />
                  Download PDF
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteOpen(true)}
                  aria-label="Delete brief"
                  title="Delete brief"
                  className="size-9 rounded-xl text-slate-400 hover:bg-status-missing-bg hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {/* Full-Width Evenly Distributed 4-Section Navigation */}
          <div className="border-t border-slate-200/75 bg-slate-50/85">
            <div
              role="tablist"
              aria-label="Report sections"
              className="mx-auto grid max-w-5xl grid-cols-2 gap-1.5 px-5 py-2.5 sm:grid-cols-4 md:px-8"
            >
              {SECTIONS.map((section, index) => {
                const isActive = activeSection === section.key
                const count = section.key === 'questions' ? questions.length : undefined
                return (
                  <button
                    key={section.key}
                    id={`report-nav-${section.key}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="report-section-panel"
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => selectSection(section.key)}
                    onKeyDown={(event) => handleNavKeyDown(event, index)}
                    className={cn(
                      'inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50 sm:text-[13px]',
                      isActive
                        ? 'bg-white text-slate-900 shadow-[0_2px_10px_-3px_rgba(79,70,229,0.22)] ring-1 ring-indigo-200/90'
                        : 'text-slate-500 hover:bg-white/75 hover:text-slate-900',
                    )}
                  >
                    <span
                      className={cn(
                        'font-heading text-[10px] font-bold tabular-nums',
                        isActive ? 'text-indigo-600' : 'text-slate-400',
                      )}
                    >
                      {section.num}
                    </span>
                    <span className="truncate">{section.label}</span>
                    {count !== undefined && (
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.25 text-[10px] font-bold tabular-nums',
                          isActive ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200/75 text-slate-600',
                        )}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </header>

        {/* Active Section Panel */}
        <div
          id="report-section-panel"
          role="tabpanel"
          aria-labelledby={`report-nav-${activeSection}`}
          className="mx-auto w-full max-w-5xl px-5 pt-8 pb-12 md:px-8 md:pt-10 md:pb-16"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
            >
              {activeSection === 'overview' && (
                <OverviewSection
                  brief={{ ...record, title }}
                  verifiedConfirmedCount={verifiedConfirmedCount}
                  questionCount={questions.length}
                  highlight={highlight}
                  markRef={markRef}
                  onNavigateKpi={handleNavigateKpi}
                />
              )}

              {activeSection === 'requirements' && (
                <RequirementsSection
                  analysis={record.analysis}
                  title={title}
                  questions={questions}
                  focusTarget={reqFocus}
                  onViewSource={handleViewSource}
                />
              )}

              {activeSection === 'questions' && (
                <QuestionsSection
                  brief={{ ...record, title }}
                  briefDoc={briefDoc}
                  items={questions}
                  onChange={updateQuestions}
                />
              )}

              {activeSection === 'brief' && briefDoc && (
                <BriefEditorSection
                  brief={{ ...record, title }}
                  title={title}
                  doc={briefDoc}
                  onTitleChange={updateTitle}
                  onChangeDoc={updateBriefDoc}
                  onReset={resetBrief}
                  onDownloadReportPdf={handleDownloadReportPdf}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Delete this brief?"
          description={`"${title || record.title}" and everything in it — analysis, project document and questions — will be permanently deleted.`}
          confirmLabel="Delete brief"
          destructive
          onConfirm={handleDelete}
        />
      </div>
    </MotionConfig>
  )
}
