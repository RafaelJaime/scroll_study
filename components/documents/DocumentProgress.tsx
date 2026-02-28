import { Progress } from '@/components/ui/progress'
import { createClient } from '@/lib/supabase/server'
import type { Document } from '@/lib/supabase/types'

interface DocumentProgressProps {
  document: Document
  userId: string
}

export default async function DocumentProgress({ document, userId }: DocumentProgressProps) {
  const supabase = await createClient()

  if (document.chunk_count === 0) {
    return null
  }

  // Count chunks with at least 1 viewed post
  const { data: chunks } = await supabase
    .from('document_chunks')
    .select('id')
    .eq('document_id', document.id)

  const chunkIds = chunks?.map((c) => c.id) ?? []

  let viewedChunks = 0
  if (chunkIds.length > 0) {
    const { data: viewedPosts } = await supabase
      .from('post_views')
      .select('posts!inner(chunk_id)')
      .eq('user_id', userId)
      .in('posts.document_id', [document.id])

    const viewedChunkIds = new Set(
      viewedPosts?.map((v) => (v.posts as unknown as { chunk_id: string }).chunk_id) ?? []
    )
    viewedChunks = viewedChunkIds.size
  }

  const percentage = document.chunk_count > 0
    ? Math.round((viewedChunks / document.chunk_count) * 100)
    : 0

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-zinc-400">Progreso de estudio</span>
        <span className="text-white font-semibold">{percentage}%</span>
      </div>
      <Progress value={percentage} className="h-2 bg-zinc-800 [&>div]:bg-sky-500" />
      <p className="text-xs text-zinc-600">
        {viewedChunks} de {document.chunk_count} secciones vistas
      </p>
    </div>
  )
}
