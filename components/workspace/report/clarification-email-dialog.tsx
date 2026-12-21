'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Info,
  Mail,
  Paperclip,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { buildGmailComposeUrl } from '@/lib/brief/document'
import { copyToClipboard } from '@/lib/client/clipboard'
import {
  buildClarificationEmailText,
  buildClarificationPdfEmail,
} from '@/lib/export/clarification-email'
import {
  buildClarificationQuestionsPdf,
  clarificationPdfFileName,
} from '@/lib/export/clarification-pdf'
import type { QuestionItem } from '@/lib/types'
import { cn } from '@/lib/utils'

type ClarificationEmailDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectTitle: string
  clientName?: string
  recipientEmail?: string
  questions: QuestionItem[]
}

export function ClarificationEmailDialog({
  open,
  onOpenChange,
  projectTitle,
  clientName,
  recipientEmail = '',
  questions,
}: ClarificationEmailDialogProps) {
  const [recipient, setRecipient] = useState(recipientEmail)
  const [selectedOption, setSelectedOption] = useState<'text' | 'pdf'>('text')
  const [pdfDownloaded, setPdfDownloaded] = useState(false)
  const [openFailed, setOpenFailed] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setRecipient(recipientEmail)
    setSelectedOption('text')
    setPdfDownloaded(false)
    setOpenFailed(false)
    setCopied(false)
  }, [open, recipientEmail])

  const textEmail = useMemo(
    () => buildClarificationEmailText({ projectTitle, clientName, questions }),
    [projectTitle, clientName, questions],
  )
  const pdfEmail = useMemo(
    () => buildClarificationPdfEmail({ projectTitle, clientName }),
    [projectTitle, clientName],
  )

  const activeDraft = selectedOption === 'pdf' ? pdfEmail : textEmail

  const activeGmailUrl = useMemo(
    () =>
      buildGmailComposeUrl({
        to: recipient,
        subject: activeDraft.subject,
        body: activeDraft.body,
      }),
    [recipient, activeDraft],
  )

  const openGmailWindow = (url: string): boolean => {
    try {
      const win = window.open(url, '_blank', 'noopener,noreferrer')
      if (!win) {
        setOpenFailed(true)
        return false
      }
      setOpenFailed(false)
      return true
    } catch {
      setOpenFailed(true)
      return false
    }
  }

  const handleSendText = () => {
    setSelectedOption('text')
    const url = buildGmailComposeUrl({
      to: recipient,
      subject: textEmail.subject,
      body: textEmail.body,
    })
    const opened = openGmailWindow(url)
    if (opened) {
      toast.success('Opened Gmail Compose — review and click Send in Gmail.')
    } else {
      toast.error('Could not open Gmail automatically. Use the fallback link or copy the email content.')
    }
  }

  const handleSendPdf = () => {
    setSelectedOption('pdf')
    try {
      const pdf = buildClarificationQuestionsPdf({ projectTitle, clientName, questions })
      pdf.save(clarificationPdfFileName(projectTitle))
      setPdfDownloaded(true)
      toast.success('Clarification questions PDF downloaded. Attach it in Gmail before sending.')
    } catch {
      toast.error('Could not generate the clarification PDF. Please try again.')
      return
    }

    const url = buildGmailComposeUrl({
      to: recipient,
      subject: pdfEmail.subject,
      body: pdfEmail.body,
    })
    const opened = openGmailWindow(url)
    if (!opened) {
      toast.error('PDF downloaded, but Gmail could not open automatically. Use the link below.')
    }
  }

  const handleCopy = async () => {
    const ok = await copyToClipboard(`Subject: ${activeDraft.subject}\n\n${activeDraft.body}`)
    if (ok) {
      setCopied(true)
      toast.success('Email content copied to clipboard')
      window.setTimeout(() => setCopied(false), 1800)
    } else {
      toast.error('Could not copy to clipboard.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900">
            <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
              <Mail className="size-4" aria-hidden="true" />
            </span>
            Send Clarification Questions
          </DialogTitle>
          <DialogDescription>
            Choose how you would like to share the pending questions with your client.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Optional recipient */}
          <div className="grid gap-1.5">
            <label htmlFor="clarification-to" className="text-xs font-semibold text-slate-800">
              Client email address{' '}
              <span className="font-normal text-slate-500">(optional — leave blank if unknown)</span>
            </label>
            <Input
              id="clarification-to"
              type="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="client@company.com"
              className="h-10 rounded-xl border-slate-200 bg-white"
            />
          </div>

          {/* Two selectable options */}
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Option A: Email Text */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSelectedOption('text')}
              className={cn(
                'flex cursor-pointer flex-col rounded-xl border p-4 transition-colors',
                selectedOption === 'text'
                  ? 'border-indigo-400 bg-indigo-50/35 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-slate-50/55 hover:border-indigo-200',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white text-indigo-600 ring-1 ring-indigo-200/80">
                  <FileText className="size-4" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tracking-wider text-indigo-700 uppercase ring-1 ring-indigo-200/70">
                  Option A
                </span>
              </div>
              <h3 className="mt-3 font-heading text-sm font-bold text-slate-900">Email Text</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">
                Opens Gmail Compose with only the priority-grouped clarification questions inside the email body.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSendText()
                  }}
                  className="h-9 w-full rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  Open Gmail with Questions
                </Button>
              </div>
            </motion.div>

            {/* Option B: PDF Attachment */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSelectedOption('pdf')}
              className={cn(
                'flex cursor-pointer flex-col rounded-xl border p-4 transition-colors',
                selectedOption === 'pdf'
                  ? 'border-indigo-400 bg-indigo-50/35 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-slate-50/55 hover:border-indigo-200',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white text-indigo-600 ring-1 ring-indigo-200/80">
                  <Paperclip className="size-4" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tracking-wider text-indigo-700 uppercase ring-1 ring-indigo-200/70">
                  Option B
                </span>
              </div>
              <h3 className="mt-3 font-heading text-sm font-bold text-slate-900">PDF Attachment</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">
                Downloads a clean questions-only A4 PDF with response space, then opens Gmail with a short review
                message.
              </p>
              <div className="mt-4">
                <Button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSendPdf()
                  }}
                  className="h-9 w-full rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <FileDown className="size-3.5" aria-hidden="true" />
                  Download PDF &amp; Open Gmail
                </Button>
              </div>
            </motion.div>
          </div>

          {/* PDF Manual Attachment Reminder */}
          {pdfDownloaded && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
            >
              <Paperclip className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p>
                <strong>PDF downloaded:</strong>{' '}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">
                  {clarificationPdfFileName(projectTitle)}
                </code>
                . Gmail Compose URLs cannot attach local files automatically — please attach the downloaded PDF
                manually before clicking Send in Gmail.
              </p>
            </div>
          )}

          {/* Popup-blocked fallback */}
          {openFailed && (
            <div
              role="alert"
              className="space-y-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800"
            >
              <p className="flex items-start gap-2 font-medium">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  Your browser blocked opening Gmail in a new tab. Open it directly below or copy the email content.
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <a
                  href={activeGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <ExternalLink className="size-3.5 text-indigo-600" aria-hidden="true" />
                  Open Gmail Compose
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopy}
                  className="h-8 rounded-lg bg-white px-3 text-xs font-medium text-slate-900"
                >
                  <Copy className="size-3.5" aria-hidden="true" />
                  Copy email content
                </Button>
              </div>
            </div>
          )}

          {/* Live Email Preview */}
          <div className="rounded-xl border border-slate-200/85 bg-slate-50/75 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Email preview ({selectedOption === 'pdf' ? 'PDF Attachment message' : 'Email Text'})
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                >
                  {copied ? (
                    <Check className="size-3 text-teal-600" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3" aria-hidden="true" />
                  )}
                  {copied ? 'Copied' : 'Copy email'}
                </button>
                <a
                  href={activeGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Gmail link
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              </div>
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-900">Subject: {activeDraft.subject}</p>
            <pre className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200/80 bg-white p-3 font-sans text-xs leading-relaxed text-slate-700">
              {activeDraft.body}
            </pre>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Info className="size-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
            Contains only clarification questions. Nothing is sent automatically — review and click Send in Gmail.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
