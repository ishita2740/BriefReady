'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  Check,
  CircleAlert,
  Cpu,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AiOrb } from '@/components/workspace/report/ai-orb'
import { analyzeRequest, createBriefRecord, errorMessage } from '@/lib/client/brief-client'
import { REQUEST_EXAMPLES } from '@/lib/content/examples'
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from '@/lib/constants'
import type { AnalysisResult } from '@/lib/types'
import { cn } from '@/lib/utils'

type FormValues = { requestText: string }

const PLACEHOLDER = `Paste your client's email, chat message, or call notes here…`

const MIN_TEXTAREA_HEIGHT = 180
const MAX_TEXTAREA_HEIGHT = 420

const EXAMPLE_META: Record<string, { label: string; icon: LucideIcon }> = {
  ecommerce: { label: 'E-commerce', icon: ShoppingBag },
  'mobile-app': { label: 'Mobile App', icon: Smartphone },
  portfolio: { label: 'Portfolio', icon: Briefcase },
  'ai-platform': { label: 'AI Platform', icon: Cpu },
}

const PROGRESS_STAGES = [
  'Reading the client message',
  'Capturing stated requirements and decisions',
  'Verifying every quote against the original text',
  'Organising the brief, checklist and questions',
]

function AnalysisProgress({ stageIndex }: { stageIndex: number }) {
  return (
    <div
      className="flex min-h-[360px] flex-col justify-center px-6 py-10 sm:px-10"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center gap-3">
          <AiOrb state="analysing" size="sm" />
          <div className="inline-flex items-center gap-2 rounded-full border border-sky/35 bg-pale px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">
            <Sparkles className="size-3.5 motion-safe:animate-pulse" aria-hidden="true" />
            Analysing request
          </div>
        </div>
        <p className="mt-4 font-heading text-xl font-semibold tracking-tight text-navy sm:text-2xl">
          {PROGRESS_STAGES[stageIndex]}…
        </p>
        <ol className="mt-6 space-y-3">
          {PROGRESS_STAGES.map((stage, index) => {
            const state = index < stageIndex ? 'done' : index === stageIndex ? 'active' : 'upcoming'
            return (
              <li
                key={stage}
                className={cn(
                  'flex items-center gap-3 text-sm transition-colors duration-200',
                  state === 'active' && 'font-medium text-navy',
                  state === 'done' && 'text-muted-foreground',
                  state === 'upcoming' && 'text-muted-foreground/55',
                )}
              >
                {state === 'done' ? (
                  <motion.span
                    initial={{ scale: 0.75, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-pale text-primary ring-1 ring-sky/30"
                  >
                    <Check className="size-3 stroke-[2.5]" aria-hidden="true" />
                  </motion.span>
                ) : state === 'active' ? (
                  <Loader2 className="size-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-5 shrink-0 rounded-full border border-border bg-white" aria-hidden="true" />
                )}
                <span>{stage}</span>
                <span className="sr-only">
                  {state === 'done' ? ' (done)' : state === 'active' ? ' (in progress)' : ' (upcoming)'}
                </span>
              </li>
            )
          })}
        </ol>
        <div className="mt-8 h-1.5 w-full overflow-hidden rounded-full bg-pale">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: '8%' }}
            animate={{ width: '92%' }}
            transition={{ duration: 24, ease: 'easeOut' }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Usually takes a few seconds. Please keep this tab open while we verify every quote against the message.
        </p>
      </div>
    </div>
  )
}

export function AnalyzeForm() {
  const router = useRouter()
  const [stageIndex, setStageIndex] = useState(0)
  const [serverError, setServerError] = useState<string | null>(null)
  const pendingAnalysisRef = useRef<{ requestText: string; analysis: AnalysisResult } | null>(null)
  const inFlightRef = useRef(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ defaultValues: { requestText: '' }, mode: 'onSubmit' })

  const text = watch('requestText') ?? ''
  const nearLimit = text.length > MAX_REQUEST_LENGTH - 400
  const errorMessageText = errors.requestText?.message ?? serverError
  const activeExampleId = REQUEST_EXAMPLES.find((example) => example.request === text)?.id ?? null

  useEffect(() => {
    if (!isSubmitting) {
      setStageIndex(0)
      return
    }
    const timer = window.setInterval(() => {
      setStageIndex((current) => Math.min(current + 1, PROGRESS_STAGES.length - 1))
    }, 2400)
    return () => window.clearInterval(timer)
  }, [isSubmitting])

  useEffect(() => {
    setServerError(null)
  }, [text])

  useEffect(() => {
    const field = textareaRef.current
    if (!field) return
    field.style.height = 'auto'
    const nextHeight = Math.max(MIN_TEXTAREA_HEIGHT, field.scrollHeight)
    field.style.height = `${Math.min(nextHeight, MAX_TEXTAREA_HEIGHT)}px`
    field.style.overflowY = nextHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden'
  }, [text, isSubmitting])

  const requestField = register('requestText', {
    validate: {
      notBlank: (value) => value.trim().length > 0 || "Paste your client's request first.",
      minLength: (value) =>
        value.trim().length >= MIN_REQUEST_LENGTH ||
        "That's a little short — paste at least a full sentence from your client.",
      maxLength: (value) =>
        value.length <= MAX_REQUEST_LENGTH ||
        `Please keep the request under ${MAX_REQUEST_LENGTH.toLocaleString('en-US')} characters.`,
    },
  })

  const onSubmit = handleSubmit(async ({ requestText }) => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setServerError(null)
    try {
      // If a previous attempt analysed successfully but failed to save, retry only the save
      // instead of spending another AI request and rate limit.
      const cached = pendingAnalysisRef.current
      if (cached && cached.requestText === requestText) {
        const { brief } = await createBriefRecord({ originalRequest: requestText, analysis: cached.analysis })
        pendingAnalysisRef.current = null
        router.push(`/brief/${brief.id}`)
        return
      }
      const analysis = await analyzeRequest(requestText)
      const normalized = { ...analysis, originalRequest: requestText } satisfies AnalysisResult
      pendingAnalysisRef.current = { requestText, analysis: normalized }
      const { brief } = await createBriefRecord({ originalRequest: requestText, analysis: normalized })
      pendingAnalysisRef.current = null
      router.push(`/brief/${brief.id}`)
    } catch (error) {
      setStageIndex(0)
      setServerError(errorMessage(error))
    } finally {
      inFlightRef.current = false
    }
  })

  const applyExample = (request: string) => {
    pendingAnalysisRef.current = null
    setServerError(null)
    clearErrors()
    setValue('requestText', request, { shouldValidate: true, shouldDirty: true })
    const field = document.getElementById('request-text')
    if (field instanceof HTMLTextAreaElement) {
      field.focus()
      field.setSelectionRange(request.length, request.length)
    }
  }

  const clearText = () => {
    pendingAnalysisRef.current = null
    setServerError(null)
    clearErrors()
    setValue('requestText', '', { shouldValidate: false })
    document.getElementById('request-text')?.focus()
  }

  return (
    <div
      id="new-brief"
      className="relative scroll-mt-24 overflow-hidden rounded-2xl border border-sky/35 bg-white text-left shadow-[0_20px_50px_-24px_rgba(9,47,104,0.16),0_4px_16px_-6px_rgba(8,117,232,0.08)] transition-all duration-200 hover:border-sky/55 hover:shadow-[0_24px_56px_-24px_rgba(9,47,104,0.2),0_6px_20px_-6px_rgba(8,117,232,0.12)] focus-within:border-primary/45 focus-within:shadow-[0_24px_56px_-24px_rgba(9,47,104,0.22),0_0_0_4px_rgba(234,243,255,0.9)]"
    >
      <MotionConfig reducedMotion="user">
        <form onSubmit={onSubmit} noValidate>
        <AnimatePresence mode="wait" initial={false}>
          {isSubmitting ? (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <AnalysisProgress stageIndex={stageIndex} />
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-sky/25 bg-pale text-primary"
                    aria-hidden="true"
                  >
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <label
                      htmlFor="request-text"
                      className="block cursor-pointer font-heading text-[15px] leading-snug font-semibold tracking-tight text-navy sm:text-base"
                    >
                      Paste your client&apos;s request
                    </label>
                    <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                      Let&apos;s turn it into a clear project brief.
                    </p>
                  </div>
                </div>

                <span
                  aria-live="polite"
                  className={cn(
                    'shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap tabular-nums transition-colors duration-200',
                    nearLimit
                      ? 'border-status-missing-border bg-status-missing-bg text-status-missing'
                      : 'border-border/80 bg-surface text-muted-foreground',
                  )}
                >
                  {text.length.toLocaleString('en-US')} / {MAX_REQUEST_LENGTH.toLocaleString('en-US')}
                </span>
              </div>

              {/* Input Area */}
              <div className="px-5 sm:px-6">
                <div
                  className={cn(
                    'rounded-xl border bg-[#FAFCFF] transition-all duration-200',
                    errorMessageText
                      ? 'border-status-missing-border bg-white focus-within:border-status-missing/60 focus-within:ring-4 focus-within:ring-status-missing/10'
                      : 'border-border hover:border-sky/65 focus-within:border-primary/70 focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10',
                  )}
                >
                  <textarea
                    id="request-text"
                    rows={7}
                    placeholder={PLACEHOLDER}
                    aria-invalid={errorMessageText ? true : undefined}
                    aria-describedby={errorMessageText ? 'request-error' : 'request-hint'}
                    className="block max-h-[420px] min-h-[180px] w-full resize-none bg-transparent px-4 py-3.5 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/70"
                    {...requestField}
                    ref={(element) => {
                      requestField.ref(element)
                      textareaRef.current = element
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
                      if (event.nativeEvent.isComposing || event.keyCode === 229) return
                      event.preventDefault()
                      void onSubmit()
                    }}
                  />
                </div>

                {/* Trust Indicator */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p id="request-hint" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    Original wording stays intact.
                  </p>
                  <span className="hidden items-center gap-1 text-[11px] text-muted-foreground/85 sm:inline-flex">
                    <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-navy/75">
                      Ctrl/⌘
                    </kbd>
                    <span>+</span>
                    <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-navy/75">
                      Enter
                    </kbd>
                    <span className="ml-0.5">to analyse</span>
                  </span>
                </div>

                {/* Validation / Server Error */}
                <AnimatePresence initial={false}>
                  {errorMessageText && (
                    <motion.div
                      key="error"
                      id="request-error"
                      role="alert"
                      initial={{ opacity: 0, y: -4, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -4, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-status-missing-border bg-status-missing-bg px-3.5 py-3 text-sm text-status-missing">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <div className="flex-1">
                          <p className="font-medium text-balance">{errorMessageText}</p>
                          {serverError && (
                            <button
                              type="button"
                              onClick={() => {
                                setServerError(null)
                                void onSubmit()
                              }}
                              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:no-underline"
                            >
                              <RotateCcw className="size-3.5" aria-hidden="true" />
                              Try again
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Example Chips */}
                <div className="mt-4 pb-5">
                  <p className="text-xs font-medium text-muted-foreground">Or start with an example</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {REQUEST_EXAMPLES.map((example) => {
                      const meta = EXAMPLE_META[example.id]
                      const Icon = meta?.icon ?? FileText
                      const label = meta?.label ?? example.label
                      const isActive = activeExampleId === example.id
                      return (
                        <button
                          key={example.id}
                          type="button"
                          onClick={() => applyExample(example.request)}
                          aria-pressed={isActive}
                          className={cn(
                            'group/chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/40 active:scale-[0.98]',
                            isActive
                              ? 'border-primary/45 bg-pale text-primary shadow-[0_0_0_2px_rgba(8,117,232,0.08)]'
                              : 'border-border bg-white text-navy shadow-[0_1px_2px_rgba(9,47,104,0.04)] hover:-translate-y-px hover:border-sky/70 hover:bg-pale hover:text-navy',
                          )}
                        >
                          <Icon
                            className={cn(
                              'size-3.5 shrink-0 transition-colors duration-150',
                              isActive ? 'text-primary' : 'text-primary/80 group-hover/chip:text-primary',
                            )}
                            aria-hidden="true"
                          />
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Bottom Action Bar */}
              <div className="flex flex-col gap-3 border-t border-border bg-[#F8FBFF]/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-xs text-muted-foreground">
                  No account needed <span aria-hidden="true" className="mx-1 text-sky">·</span> Saved in your browser
                </p>
                <div className="flex items-center gap-2">
                  <AnimatePresence initial={false}>
                    {text.length > 0 && (
                      <motion.div
                        key="clear"
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={clearText}
                          className="h-11 rounded-xl px-3 text-sm text-muted-foreground hover:bg-pale/70 hover:text-navy"
                        >
                          <X className="size-4" aria-hidden="true" />
                          Clear
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <Button
                    type="submit"
                    className="group/analyze h-11 flex-1 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(8,117,232,0.8)] transition-all duration-200 hover:-translate-y-px hover:bg-[#0666CC] hover:shadow-[0_14px_28px_-12px_rgba(8,117,232,0.95)] active:translate-y-0 active:scale-[0.99] sm:flex-none"
                  >
                    <Sparkles
                      className="size-4 transition-transform duration-200 group-hover/analyze:scale-110"
                      aria-hidden="true"
                    />
                    Analyse Request
                    <ArrowRight
                      className="size-4 transition-transform duration-200 group-hover/analyze:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </form>
      </MotionConfig>
    </div>
  )
}
