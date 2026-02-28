import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { ArrowLeft, GraduationCap, Globe, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import DocumentProgress from '@/components/documents/DocumentProgress'
import ProcessingStatusBadge from '@/components/documents/ProcessingStatus'
import DocumentContentViewer from '@/components/documents/DocumentContentViewer'
import GenerateMoreButton from '@/components/documents/GenerateMoreButton'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: document } = await supabase
    .from('documents')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!document) notFound()

  // Get post count and sample posts
  const { count: postCount } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', id)

  const { data: samplePosts } = await supabase
    .from('posts')
    .select('id, content, style_tags')
    .eq('document_id', id)
    .limit(3)

  // Check if more posts can be generated for this document
  const MAX_POSTS_PER_CHUNK = 6
  let hasMoreChunks = false
  if (document.processing_status === 'done') {
    const [{ data: docPosts }, { data: docChunks }] = await Promise.all([
      supabase.from('posts').select('chunk_id').eq('document_id', id),
      supabase.from('document_chunks').select('id').eq('document_id', id),
    ])
    const chunkCount = new Map<string, number>()
    docPosts?.forEach((p) => {
      chunkCount.set(p.chunk_id, (chunkCount.get(p.chunk_id) ?? 0) + 1)
    })
    hasMoreChunks = docChunks?.some((c) => (chunkCount.get(c.id) ?? 0) < MAX_POSTS_PER_CHUNK) ?? false
  }

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/documents" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold text-white truncate">{document.title}</h1>
      </div>

      <div className="p-5 space-y-6">
        {/* Metadata */}
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="border-zinc-700 text-zinc-400 uppercase text-xs">
            {document.format}
          </Badge>
          <ProcessingStatusBadge
            documentId={document.id}
            initialStatus={document.processing_status}
            initialError={document.processing_error}
          />
          <span className="text-zinc-600 text-sm">
            {formatDistanceToNow(new Date(document.created_at), { addSuffix: true, locale: es })}
          </span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
            <p className="text-2xl font-bold text-white">{document.chunk_count}</p>
            <p className="text-sm text-zinc-500 mt-0.5">Secciones</p>
          </div>
          <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
            <p className="text-2xl font-bold text-white">{postCount ?? 0}</p>
            <p className="text-sm text-zinc-500 mt-0.5">Posts generados</p>
          </div>
        </div>

        {/* Progress */}
        {document.processing_status === 'done' && (
          <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
            <DocumentProgress document={document} userId={user.id} />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Link href={`/exams/${document.id}`} className="flex-1">
            <Button
              variant="outline"
              className="w-full border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
              disabled={document.processing_status !== 'done'}
            >
              <GraduationCap className="mr-2 h-4 w-4" />
              Hacer examen
            </Button>
          </Link>
        </div>

        {/* Original content */}
        {document.raw_text && (
          <DocumentContentViewer rawText={document.raw_text} />
        )}

        {/* Sample posts preview */}
        {samplePosts && samplePosts.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-white font-semibold">Posts generados</h2>
            {samplePosts.map((post) => (
              <div key={post.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                <p className="text-zinc-300 text-sm leading-relaxed">{post.content}</p>
              </div>
            ))}
            <Link href="/feed">
              <Button className="w-full bg-sky-500 hover:bg-sky-400 text-white rounded-full mt-2">
                Ver en el feed
              </Button>
            </Link>
          </div>
        )}

        {/* Generate more posts */}
        {document.processing_status === 'done' && (
          <GenerateMoreButton documentId={document.id} initialHasMore={hasMoreChunks} />
        )}
      </div>
    </div>
  )
}
