'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { copyToClipboard } from '@/lib/client/clipboard'
import { cn } from '@/lib/utils'

type CopyButtonProps = {
  text: string
  label?: string
  copiedLabel?: string
  variant?: 'inline' | 'outline'
  className?: string
  toastOnCopy?: boolean
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied to clipboard',
  variant = 'inline',
  className,
  toastOnCopy = true,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    const ok = await copyToClipboard(text)
    if (!ok) {
      toast.error("Couldn't copy automatically. Select the text and copy it manually instead.")
      return
    }
    setCopied(true)
    if (toastOnCopy) toast.success(copiedLabel)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopied(false), 1800)
  }

  if (variant === 'outline') {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={handleCopy}
        className={cn('h-10 rounded-xl px-3.5 text-sm', className)}
      >
        {copied ? <Check className="size-4 text-status-confirmed" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        <span aria-live="polite">{copied ? 'Copied' : label}</span>
      </Button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-primary transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
    >
      {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  )
}
