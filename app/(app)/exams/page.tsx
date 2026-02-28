import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { GraduationCap, FileText, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Document, ExamSession } from '@/lib/supabase/types'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

export default async function ExamsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Get user's documents that are done processing
  const { data: documents } = await supabase
    .from('documents')
    .select('*')
    .eq('user_id', user!.id)
    .eq('processing_status', 'done')
    .order('created_at', { ascending: false })

  // Get recent exam sessions
  const { data: recentSessions } = await supabase
    .from('exam_sessions')
    .select('*, documents!exam_sessions_document_id_fkey(id, title)')
    .eq('user_id', user!.id)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false })
    .limit(5)

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3">
        <h1 className="text-xl font-bold text-white">Exámenes</h1>
      </div>

      {/* Recent results */}
      {recentSessions && recentSessions.length > 0 && (
        <div className="border-b border-zinc-800 p-4 space-y-3">
          <h2 className="text-white font-semibold">Resultados recientes</h2>
          {recentSessions.map((session: ExamSession) => {
            const pct = session.total > 0 ? Math.round((session.score / session.total) * 100) : 0
            const doc = session.documents as { id: string; title: string } | null
            return (
              <div key={session.id} className="flex items-center justify-between bg-zinc-900 rounded-xl p-3 border border-zinc-800">
                <div>
                  <p className="text-white text-sm font-medium truncate">{doc?.title ?? 'Documento eliminado'}</p>
                  <p className="text-zinc-500 text-xs mt-0.5">
                    {session.score}/{session.total} correctas ·{' '}
                    {session.completed_at && formatDistanceToNow(new Date(session.completed_at), { addSuffix: true, locale: es })}
                  </p>
                </div>
                <Badge
                  className={
                    pct >= 80
                      ? 'bg-green-900/50 text-green-400 border-green-800'
                      : pct >= 60
                      ? 'bg-yellow-900/50 text-yellow-400 border-yellow-800'
                      : 'bg-red-900/50 text-red-400 border-red-800'
                  }
                >
                  {pct}%
                </Badge>
              </div>
            )
          })}
        </div>
      )}

      {/* Available documents */}
      <div className="p-4">
        <h2 className="text-white font-semibold mb-3">Documentos disponibles</h2>
        {!documents || documents.length === 0 ? (
          <div className="py-12 text-center text-zinc-600">
            <GraduationCap className="h-10 w-10 mx-auto mb-3 text-zinc-700" />
            <p>Sube y procesa documentos para poder hacer exámenes</p>
            <Link href="/documents/new" className="mt-4 inline-block text-sky-400 hover:underline text-sm">
              Subir documento →
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {documents.map((doc: Document) => (
              <Link
                key={doc.id}
                href={`/exams/${doc.id}`}
                className="flex items-center gap-3 p-3 rounded-xl border border-zinc-800 hover:bg-zinc-900 transition-colors"
              >
                <div className="p-2 bg-zinc-800 rounded-lg shrink-0">
                  <FileText className="h-5 w-5 text-sky-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium text-sm truncate">{doc.title}</p>
                  <p className="text-zinc-500 text-xs">{doc.chunk_count} secciones</p>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-600" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
