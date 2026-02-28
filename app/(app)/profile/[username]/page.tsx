import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowLeft, Sparkles } from 'lucide-react'
import FeedPost from '@/components/feed/FeedPost'
import FollowButton from '@/components/profile/FollowButton'
import type { Post } from '@/lib/supabase/types'

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .single()

  if (!profile) notFound()

  const isOwnProfile = user?.id === profile.id

  // Get follower/following counts
  const [{ count: followerCount }, { count: followingCount }] = await Promise.all([
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profile.id),
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profile.id),
  ])

  // Check if current user follows this profile
  let isFollowing = false
  if (user && !isOwnProfile) {
    const { data: follow } = await supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('following_id', profile.id)
      .single()
    isFollowing = !!follow
  }

  // Get public posts
  const { data: posts } = await supabase
    .from('posts')
    .select(`
      *,
      profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
      documents!posts_document_id_fkey(id, title)
    `)
    .eq('user_id', profile.id)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(20)

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/feed" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">{profile.display_name ?? profile.username}</h1>
          <p className="text-xs text-zinc-500">{posts?.length ?? 0} posts públicos</p>
        </div>
      </div>

      {/* Profile banner + avatar */}
      <div className="relative">
        <div className="h-32 bg-gradient-to-br from-sky-900 to-zinc-900" />
        <div className="px-4 pb-4">
          <div className="flex items-end justify-between -mt-10 mb-3">
            <Avatar className="h-20 w-20 border-4 border-black">
              <AvatarImage src={profile.avatar_url ?? undefined} />
              <AvatarFallback className="bg-sky-500 text-white text-2xl">
                {(profile.display_name ?? profile.username).slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            {isOwnProfile ? (
              <Link href="/profile/edit">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-zinc-600 text-white hover:bg-zinc-800 rounded-full"
                >
                  Editar perfil
                </Button>
              </Link>
            ) : user && (
              <FollowButton
                username={profile.username}
                initialFollowing={isFollowing}
              />
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-white">{profile.display_name ?? profile.username}</h2>
            {profile.prompt && (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
                <Sparkles className="h-3 w-3" />
                Creador
              </span>
            )}
          </div>
          <p className="text-zinc-500 text-sm">@{profile.username}</p>

          {profile.bio && (
            <p className="text-white text-sm mt-2 leading-relaxed">{profile.bio}</p>
          )}

          <div className="flex gap-4 mt-3 text-sm">
            <span>
              <span className="text-white font-semibold">{followingCount ?? 0}</span>
              <span className="text-zinc-500 ml-1">Siguiendo</span>
            </span>
            <span>
              <span className="text-white font-semibold">{followerCount ?? 0}</span>
              <span className="text-zinc-500 ml-1">Seguidores</span>
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-800">
        {!posts || posts.length === 0 ? (
          <div className="py-16 px-8 text-center text-zinc-600">
            <p className="text-base">No hay posts públicos todavía</p>
          </div>
        ) : (
          posts.map((post: Post) => (
            <FeedPost key={post.id} post={post} />
          ))
        )}
      </div>
    </div>
  )
}
