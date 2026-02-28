import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ExamSession from '@/components/exams/ExamSession'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default async function ExamPage({
  params,
}: {
  params: Promise<{ documentId: string }>
}) {
  const { documentId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: document } = await supabase
    .from('documents')
    .select('id, title, processing_status')
    .eq('id', documentId)
    .eq('user_id', user.id)
    .single()

  if (!document) notFound()

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/exams" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">Examen</h1>
          <p className="text-xs text-zinc-500 truncate">{document.title}</p>
        </div>
      </div>

      <div className="p-4">
        <ExamSession
          documentId={documentId}
          documentTitle={document.title}
          processingStatus={document.processing_status}
        />
      </div>
    </div>
  )
}
