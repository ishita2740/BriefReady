'use client'

import { useState } from 'react'
import { FileDown, Mail } from 'lucide-react'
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
import { buildConfirmationEmail, buildGmailComposeUrl, type ProjectBriefDoc } from '@/lib/brief/document'

type SendConfirmationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  doc: ProjectBriefDoc
  title: string
  briefText: string
  onDownloadPdf: () => void
}

export function SendConfirmationDialog({
  open,
  onOpenChange,
  doc,
  title,
  briefText,
  onDownloadPdf,
}: SendConfirmationDialogProps) {
  const [recipient, setRecipient] = useState('')

  const openGmail = (url: string, successMessage: string) => {
    try {
      const win = window.open(url, '_blank', 'noopener,noreferrer')
      if (win) {
        toast.success(successMessage)
        onOpenChange(false)
      } else {
        toast.error('Pop-up blocked. Please allow pop-ups in your browser to open Gmail Compose.')
      }
    } catch {
      toast.error('Could not open Gmail Compose. Please check your browser pop-up settings.')
    }
  }

  const handleSendViaText = () => {
    const greeting = doc.clientName.trim() ? `Hi ${doc.clientName.trim()},` : 'Hi,'
    const body = [
      greeting,
      '',
      'Please review the project brief below and confirm whether the requirements, scope of work, deliverables and timeline accurately reflect our discussion.',
      '',
      briefText,
      '',
      'Best regards,',
    ].join('\n')

    const url = buildGmailComposeUrl({
      to: recipient,
      subject: `Project Brief for Confirmation — ${title}`,
      body,
    })

    openGmail(url, 'Opened Gmail Compose — review and click Send in Gmail.')
  }

  const handleDownloadPdfAndSendEmail = () => {
    onDownloadPdf()
    const { subject, body } = buildConfirmationEmail(doc, title, 'pdf')
    const url = buildGmailComposeUrl({
      to: recipient,
      subject,
      body,
    })

    openGmail(url, 'PDF downloaded & Gmail Compose opened — please attach the downloaded PDF before sending.')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-navy">
            Send Project Brief
          </DialogTitle>
          <DialogDescription>
            Choose how to share the latest Project Brief (v{doc.docVersion}.0) with your client.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="grid gap-1.5">
            <label htmlFor="confirm-recipient" className="text-xs font-semibold text-navy">
              Client email <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="confirm-recipient"
              type="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="client@company.com"
              className="h-10 rounded-xl border-input bg-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-border bg-surface/50 p-4">
              <div>
                <h3 className="font-heading text-sm font-bold text-navy">Send via Text</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Opens Gmail Compose with the latest Project Brief in the email body.
                </p>
              </div>
              <Button
                type="button"
                onClick={handleSendViaText}
                className="mt-4 h-9 w-full rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-[#0666CC]"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                Send via Text
              </Button>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-border bg-surface/50 p-4">
              <div>
                <h3 className="font-heading text-sm font-bold text-navy">Download PDF &amp; Send via Email</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Downloads the PDF and opens Gmail Compose so you can attach and send it.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadPdfAndSendEmail}
                className="mt-4 h-9 w-full rounded-lg bg-white px-3 text-xs font-semibold text-navy hover:bg-pale/50"
              >
                <FileDown className="size-3.5 text-primary" aria-hidden="true" />
                Download PDF &amp; Send via Email
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
