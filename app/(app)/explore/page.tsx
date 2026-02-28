import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import FeedPost from '@/components/feed/FeedPost'
import FollowButton from '@/components/profile/FollowButton'
import SearchBar from '@/components/explore/SearchBar'
import FeaturedProfiles from '@/components/explore/FeaturedProfiles'
import { Sparkles } from 'lucide-react'
import type { Post, Profile } from '@/lib/supabase/types'

export default async function ExplorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  // Suggested users and trending posts in parallel
  const { data: follows } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', user?.id ?? '')

  const followingIds = follows?.map((f) => f.following_id) ?? []

  const [trendingResult, suggestedResult] = await Promise.all([
    supabase
      .from('posts')
      .select(`
        *,
        profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
        documents!posts_document_id_fkey(id, title)
      `)
      .eq('is_public', true)
      .neq('user_id', user?.id ?? '')
      .gte('created_at', sevenDaysAgo)
      .order('like_count', { ascending: false })
      .limit(20),

    supabase
      .from('profiles')
      .select('*')
      .neq('id', user?.id ?? '')
      .not(
        'id',
        'in',
        `(${followingIds.length > 0 ? followingIds.join(',') : '00000000-0000-0000-0000-000000000000'})`
      )
      .limit(5),
  ])

  const trendingPosts: Post[] = trendingResult.data ?? []
  const suggestedUsers: Profile[] = suggestedResult.data ?? []

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3">
        <h1 className="text-xl font-bold text-white mb-3">Explorar</h1>
        <SearchBar />
      </div>

      {/* Suggested users */}
      {suggestedUsers.length > 0 && (
        <div className="border-b border-zinc-800 p-4">
          <div className="mb-3">
            <h2 className="text-white font-semibold">Usuarios</h2>
            <p className="text-zinc-500 text-xs mt-0.5">Personas reales que estudian y comparten contenido</p>
          </div>
          <div className="space-y-3">
            {suggestedUsers.map((u: Profile) => (
              <div key={u.id} className="flex items-center justify-between">
                <Link href={`/profile/${u.username}`} className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={u.avatar_url ?? undefined} />
                    <AvatarFallback className="bg-sky-500 text-white text-sm">
                      {(u.display_name ?? u.username).slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-white text-sm font-semibold truncate">{u.display_name ?? u.username}</p>
                      {u.prompt && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30 shrink-0">
                          <Sparkles className="h-2.5 w-2.5" />
                          Creador
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-500 text-xs">@{u.username}</p>
                  </div>
                </Link>
                <FollowButton username={u.username} initialFollowing={false} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Featured profiles */}
      <FeaturedProfiles />

      {/* Trending posts */}
      <div>
        <div className="px-4 py-3 border-b border-zinc-800">
          <h2 className="text-white font-semibold">Trending esta semana</h2>
        </div>
        {trendingPosts.length === 0 ? (
          <div className="py-16 px-8 text-center text-zinc-600">
            <p>No hay contenido público disponible aún</p>
            <p className="text-sm mt-2">Sube un documento y hazlo público para que aparezca aquí</p>
          </div>
        ) : (
          trendingPosts.map((post: Post) => (
            <FeedPost key={post.id} post={post} />
          ))
        )}
      </div>
    </div>
  )
}
