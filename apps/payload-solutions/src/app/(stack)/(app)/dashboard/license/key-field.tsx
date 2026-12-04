'use client'

import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

/** A value to copy: a command, or the licence key (hidden until asked for). */
export function CopyField({ value, secret = false, label }: { value: string; secret?: boolean; label: string }) {
  const [shown, setShown] = useState(!secret)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 truncate font-mono text-sm" aria-label={label}>
        {shown ? value : `${value.slice(0, 8)}${'•'.repeat(24)}`}
      </code>
      {secret && (
        <Button type="button" variant="ghost" size="icon" onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide key' : 'Show key'}>
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      )}
      <Button type="button" variant="ghost" size="icon" onClick={copy} aria-label={`Copy ${label}`}>
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  )
}
