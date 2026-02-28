import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { Plus, FileText, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Document } from '@/lib/supabase/types'

const STATUS_ICONS = {
  pending: <Loader2 className="h-4 w-4 text-yellow-400" />,
  processing: <Loader2 className="h-4 w-4 text-sky-400 animate-spin" />,
  done: <CheckCircle2 className="h-4 w-4 text-green-400" />,
  error: <XCircle className="h-4 w-4 text-red-400" />,
}

export default async function DocumentsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: documents } = await supabase
    .from('documents')
    .select('*')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Mis documentos</h1>
        <Link href="/documents/new">
          <Button size="sm" className="bg-sky-500 hover:bg-sky-400 text-white rounded-full">
            <Plus className="h-4 w-4 mr-1" /> Subir
          </Button>
        </Link>
      </div>

      {/* Document list */}
      <div className="divide-y divide-zinc-800">
        {!documents || documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
            <FileText className="h-12 w-12 text-zinc-700 mb-4" />
            <p className="text-lg font-medium text-zinc-400">Sin documentos aún</p>
            <p className="text-sm text-zinc-600 mt-1">
              Sube tu primer documento para empezar a generar contenido de estudio
            </p>
            <Link href="/documents/new">
              <Button className="mt-6 bg-sky-500 hover:bg-sky-400 text-white rounded-full">
                Subir documento
              </Button>
            </Link>
          </div>
        ) : (
          documents.map((doc: Document) => (
            <Link
              key={doc.id}
              href={`/documents/${doc.id}`}
              className="flex items-start gap-4 px-4 py-4 hover:bg-zinc-900/50 transition-colors"
            >
              <div className="mt-0.5 p-2 bg-zinc-800 rounded-lg shrink-0">
                <FileText className="h-5 w-5 text-sky-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-white truncate">{doc.title}</p>
                  {STATUS_ICONS[doc.processing_status]}
                </div>
                <div className="flex items-center gap-3 mt-1 text-sm text-zinc-500">
                  <span className="uppercase text-xs">{doc.format}</span>
                  {doc.chunk_count > 0 && (
                    <span>{doc.chunk_count} secciones</span>
                  )}
                  <span>
                    {formatDistanceToNow(new Date(doc.created_at), {
                      addSuffix: true,
                      locale: es,
                    })}
                  </span>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
