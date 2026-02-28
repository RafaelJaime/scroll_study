'use client'

import { useEffect, useState } from 'react'
import { Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { ProcessingStatus } from '@/lib/supabase/types'

interface ProcessingStatusProps {
  documentId: string
  initialStatus: ProcessingStatus
  initialError?: string | null
}

export default function ProcessingStatusBadge({
  documentId,
  initialStatus,
  initialError,
}: ProcessingStatusProps) {
  const [status, setStatus] = useState<ProcessingStatus>(initialStatus)
  const [processingError, setProcessingError] = useState<string | null>(initialError ?? null)
  const supabase = createClient()

  useEffect(() => {
    if (status === 'done' || status === 'error') return

    // Poll every 3 seconds until done
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from('documents')
        .select('processing_status, processing_error')
        .eq('id', documentId)
        .single()

      if (data?.processing_status) {
        setStatus(data.processing_status as ProcessingStatus)
        setProcessingError(data.processing_error ?? null)
        if (data.processing_status === 'done' || data.processing_status === 'error') {
          clearInterval(interval)
        }
      }
    }, 3000)

    return () => clearInterval(interval)
  }, [documentId, status, supabase])

  if (status === 'done') {
    return (
      <span className="flex items-center gap-1.5 text-green-400 text-sm font-medium">
        <CheckCircle2 className="h-4 w-4" />
        Listo
      </span>
    )
  }

  if (status === 'error') {
    return (
      <span className="flex items-center gap-1.5 text-red-400 text-sm font-medium" title={processingError ?? undefined}>
        <XCircle className="h-4 w-4" />
        Error al procesar{processingError ? `: ${processingError}` : ''}
      </span>
    )
  }

  if (status === 'pending') {
    return (
      <span className="flex items-center gap-1.5 text-yellow-400 text-sm font-medium">
        <Clock className="h-4 w-4" />
        En cola
      </span>
    )
  }

  return (
    <span className="flex items-center gap-1.5 text-sky-400 text-sm font-medium">
      <Loader2 className="h-4 w-4 animate-spin" />
      Procesando documento...
    </span>
  )
}
