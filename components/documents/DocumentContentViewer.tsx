'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface DocumentContentViewerProps {
  rawText: string
}

export default function DocumentContentViewer({ rawText }: DocumentContentViewerProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="bg-zinc-900 rounded-xl border border-zinc-800">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
          <FileText className="h-4 w-4 text-zinc-500" />
          Contenido original
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-500" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4">
          <div className="h-px bg-zinc-800 mb-3" />
          <pre className="text-zinc-400 text-xs leading-relaxed whitespace-pre-wrap font-mono max-h-96 overflow-y-auto">
            {rawText}
          </pre>
        </div>
      )}
    </div>
  )
}
