import { createClient } from '@/lib/supabase/server'
import FeedPost from '@/components/feed/FeedPost'
import type { Post } from '@/lib/supabase/types'
import { Bookmark } from 'lucide-react'
import Link from 'next/link'

export default async function SavedPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: savedInteractions } = await supabase
    .from('post_interactions')
    .select(`
      post_id,
      posts!inner(
        *,
        profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
        documents!posts_document_id_fkey(id, title)
      )
    `)
    .eq('user_id', user!.id)
    .eq('type', 'save')
    .order('created_at', { ascending: false })

  const postIds = (savedInteractions ?? []).map((item) => item.post_id)

  const { data: likedInteractions } = postIds.length > 0
    ? await supabase
        .from('post_interactions')
        .select('post_id')
        .eq('user_id', user!.id)
        .eq('type', 'like')
        .in('post_id', postIds)
    : { data: [] }

  const likedPostIds = new Set((likedInteractions ?? []).map((i) => i.post_id))

  const posts: Post[] = (savedInteractions ?? []).map((item) => ({
    ...(item.posts as unknown as Post),
    user_interaction: 'save' as const,
    is_liked: likedPostIds.has(item.post_id),
    is_saved: true,
    is_owner: (item.posts as unknown as Post).user_id === user!.id,
  }))

  return (
    <div>
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3">
        <h1 className="text-xl font-bold text-white">Guardados</h1>
      </div>

      {posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
          <Bookmark className="h-12 w-12 text-zinc-700 mb-4" />
          <p className="text-lg font-medium text-zinc-400">Nada guardado aún</p>
          <p className="text-sm text-zinc-600 mt-1">
            Pulsa el icono de marcador en cualquier post para guardarlo aquí
          </p>
          <Link href="/feed" className="mt-6 text-sky-400 hover:underline text-sm font-medium">
            Ir al feed →
          </Link>
        </div>
      ) : (
        posts.map((post) => (
          <FeedPost key={post.id} post={post} />
        ))
      )}
    </div>
  )
}
