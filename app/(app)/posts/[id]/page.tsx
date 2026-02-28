import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import CommentSection from '@/components/feed/CommentSection'
import { CHARACTERS } from '@/lib/data/characters'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { CharacterComment, UserComment } from '@/lib/supabase/types'

// ─── helpers ────────────────────────────────────────────────────────────────

const DIM_COLORS: Record<string, string> = {
  estilo:      'bg-purple-900/50 text-purple-300',
  tono:        'bg-amber-900/50 text-amber-300',
  complejidad: 'bg-sky-900/50 text-sky-300',
  formato:     'bg-emerald-900/50 text-emerald-300',
}
const LEGACY_COLORS: Record<string, string> = {
  formal: 'bg-zinc-700 text-zinc-300',
  analogia: 'bg-purple-900/50 text-purple-300',
  esquema: 'bg-blue-900/50 text-blue-300',
  'pregunta-retorica': 'bg-yellow-900/50 text-yellow-300',
  narrativo: 'bg-green-900/50 text-green-300',
  'dato-clave': 'bg-red-900/50 text-red-300',
  simplificado: 'bg-orange-900/50 text-orange-300',
  tecnico: 'bg-indigo-900/50 text-indigo-300',
}
function tagColor(tag: string) {
  const dim = tag.split(':')[0]
  return DIM_COLORS[dim] ?? LEGACY_COLORS[tag] ?? 'bg-zinc-800 text-zinc-400'
}
function tagLabel(tag: string) {
  return tag.includes(':') ? tag.split(':')[1] : tag
}
function shouldShowTag(tag: string) {
  const dim = tag.split(':')[0]
  return dim === 'estilo' || dim === 'complejidad' || !tag.includes(':')
}

function RichContent({ content }: { content: string }) {
  const parts = content.split(/(@\w+)/g)
  return (
    <p className="text-white text-[16px] leading-relaxed whitespace-pre-wrap">
      {parts.map((part, i) => {
        if (part.startsWith('@')) {
          const username = part.slice(1)
          const char = CHARACTERS.find((c) => c.username === username)
          if (char) {
            return (
              <Link key={i} href={`/characters/${char.slug}`} className="text-sky-400 hover:underline">
                {part}
              </Link>
            )
          }
          return <span key={i} className="text-sky-400">{part}</span>
        }
        return part
      })}
    </p>
  )
}

// ─── page ───────────────────────────────────────────────────────────────────

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  // Fetch post
  const { data: post } = await supabase
    .from('posts')
    .select(`
      *,
      profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
      documents!posts_document_id_fkey(id, title)
    `)
    .eq('id', id)
    .single()

  if (!post) notFound()

  // Access check: must be owner or public
  if (!post.is_public && post.user_id !== user.id) notFound()

  // Fetch current user profile for comment input avatar
  const { data: currentProfile } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', user.id)
    .single()

  // Fetch character comments for the post (post-level)
  const { data: charCommentRows } = await supabase
    .from('character_comments')
    .select('character_slug, text')
    .eq('post_id', id)
    .is('comment_id', null)

  const characterComments: CharacterComment[] = (charCommentRows ?? []).flatMap((row) => {
    const char = CHARACTERS.find((c) => c.slug === row.character_slug)
    if (!char) return []
    return [{
      characterSlug: char.slug,
      characterName: char.name,
      characterUsername: char.username,
      characterAvatarUrl: char.avatarUrl,
      characterAvatarColor: char.avatarColor,
      text: row.text,
    }]
  })

  // Fetch user comments
  const { data: rawComments } = await supabase
    .from('post_comments')
    .select('*, profiles(id, username, display_name, avatar_url)')
    .eq('post_id', id)
    .order('created_at', { ascending: true })

  const commentIds = rawComments?.map((c) => c.id) ?? []
  const { data: charReplyRows } = commentIds.length
    ? await supabase
        .from('character_comments')
        .select('comment_id, character_slug, text')
        .in('comment_id', commentIds)
    : { data: [] }

  const repliesMap = new Map<string, { characterSlug: string; text: string }[]>()
  charReplyRows?.forEach((r) => {
    if (!r.comment_id) return
    const arr = repliesMap.get(r.comment_id) ?? []
    arr.push({ characterSlug: r.character_slug, text: r.text })
    repliesMap.set(r.comment_id, arr)
  })

  const userComments: UserComment[] = (rawComments ?? []).map((c) => ({
    ...c,
    character_replies: (repliesMap.get(c.id) ?? []).flatMap((r) => {
      const char = CHARACTERS.find((ch) => ch.slug === r.characterSlug)
      if (!char) return []
      return [{
        characterSlug: char.slug,
        characterName: char.name,
        characterUsername: char.username,
        characterAvatarUrl: char.avatarUrl,
        characterAvatarColor: char.avatarColor,
        text: r.text,
      }]
    }),
  }))

  // Resolve author (character or user profile)
  const character = post.character_slug
    ? CHARACTERS.find((c) => c.slug === post.character_slug)
    : undefined

  const profile = post.profiles as { id: string; username: string; display_name: string | null; avatar_url: string | null } | null
  const document = post.documents as { id: string; title: string } | null

  const displayName = character?.name ?? profile?.display_name ?? profile?.username ?? 'Usuario'
  const username = character?.username ?? profile?.username ?? 'usuario'
  const avatarUrl = character?.avatarUrl ?? profile?.avatar_url ?? undefined
  const avatarColor = character?.avatarColor ?? 'bg-sky-500'
  const profileHref = character ? `/characters/${character.slug}` : `/profile/${username}`

  const relativeTime = formatDistanceToNow(new Date(post.created_at), {
    addSuffix: true,
    locale: es,
  })

  return (
    <div className="min-h-screen">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link
          href="/feed"
          className="p-1.5 rounded-full hover:bg-zinc-800 transition-colors"
          aria-label="Volver"
        >
          <ArrowLeft className="h-5 w-5 text-white" />
        </Link>
        <h1 className="text-xl font-bold text-white">Post</h1>
      </div>

      {/* Post body */}
      <div className="px-4 pt-4 pb-3 border-b border-zinc-800">
        {/* Author row */}
        <div className="flex gap-3 mb-3">
          <Link href={profileHref} className="shrink-0">
            <Avatar className="h-11 w-11">
              <AvatarImage src={avatarUrl} />
              <AvatarFallback className={`${avatarColor} text-white text-sm`}>
                {displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div>
            <Link href={profileHref} className="font-semibold text-white hover:underline text-sm leading-tight block">
              {displayName}
            </Link>
            <span className="text-zinc-500 text-sm">@{username}</span>
          </div>
        </div>

        {/* Source document */}
        {document && (
          <Link
            href={`/documents/${document.id}`}
            className="text-xs text-sky-500/70 hover:text-sky-400 mb-2 block"
          >
            📚 {document.title}
          </Link>
        )}

        {/* Content — larger font on detail */}
        <RichContent content={post.content} />

        {/* Timestamp */}
        <p className="text-zinc-500 text-sm mt-3">{relativeTime}</p>

        {/* Style tags */}
        {post.style_tags && post.style_tags.filter(shouldShowTag).length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {post.style_tags.filter(shouldShowTag).map((tag: string) => (
              <Badge
                key={tag}
                variant="outline"
                className={`text-[10px] px-1.5 py-0 border-0 ${tagColor(tag)}`}
              >
                {tagLabel(tag)}
              </Badge>
            ))}
          </div>
        )}

        {/* Character comments on the post */}
        {characterComments.length > 0 && (
          <div className="mt-4 space-y-2">
            {characterComments.map((comment) => (
              <div
                key={comment.characterSlug}
                className="flex gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2"
              >
                <Avatar className="h-6 w-6 shrink-0 mt-0.5">
                  <AvatarImage src={comment.characterAvatarUrl} />
                  <AvatarFallback className={`${comment.characterAvatarColor} text-white text-[10px]`}>
                    {comment.characterName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <span className="text-xs font-medium text-zinc-400">
                    @{comment.characterUsername}
                  </span>
                  <p className="text-sm text-zinc-300 leading-snug">{comment.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Comments — always visible in detail view */}
      <div className="px-4">
        <CommentSection
          postId={id}
          initialComments={userComments}
          userAvatarUrl={currentProfile?.avatar_url}
          alwaysOpen
        />
      </div>
    </div>
  )
}
