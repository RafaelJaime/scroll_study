'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import PostActions from './PostActions'
import CommentSection from './CommentSection'
import type { Post, CharacterComment } from '@/lib/supabase/types'
import type { Character } from '@/lib/data/characters'
import { CHARACTERS } from '@/lib/data/characters'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

// Render post content with @mentions highlighted as links
function RichContent({ content }: { content: string }) {
  const parts = content.split(/(@\w+)/g)
  return (
    <p className="text-white text-[15px] leading-relaxed whitespace-pre-wrap">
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

// Colors by dimension prefix (dim:value → pick color by dim)
const DIM_COLORS: Record<string, string> = {
  estilo:      'bg-purple-900/50 text-purple-300',
  tono:        'bg-amber-900/50 text-amber-300',
  complejidad: 'bg-sky-900/50 text-sky-300',
  formato:     'bg-emerald-900/50 text-emerald-300',
}

// Legacy flat tags (for posts generated before the v2 taxonomy)
const LEGACY_COLORS: Record<string, string> = {
  formal:           'bg-zinc-700 text-zinc-300',
  analogia:         'bg-purple-900/50 text-purple-300',
  esquema:          'bg-blue-900/50 text-blue-300',
  'pregunta-retorica': 'bg-yellow-900/50 text-yellow-300',
  narrativo:        'bg-green-900/50 text-green-300',
  'dato-clave':     'bg-red-900/50 text-red-300',
  simplificado:     'bg-orange-900/50 text-orange-300',
  tecnico:          'bg-indigo-900/50 text-indigo-300',
}

function tagColor(tag: string): string {
  const dim = tag.split(':')[0]
  return DIM_COLORS[dim] ?? LEGACY_COLORS[tag] ?? 'bg-zinc-800 text-zinc-400'
}

// Display label: "estilo:analogia" → "analogia"
function tagLabel(tag: string): string {
  return tag.includes(':') ? tag.split(':')[1] : tag
}

// Only show estilo and complejidad tags to avoid visual noise
function shouldShowTag(tag: string): boolean {
  const dim = tag.split(':')[0]
  return dim === 'estilo' || dim === 'complejidad' || !tag.includes(':')
}

interface FeedPostProps {
  post: Post
  character?: Character
}

export default function FeedPost({ post, character }: FeedPostProps) {
  const router = useRouter()
  const ref = useRef<HTMLDivElement>(null)
  const [viewTracked, setViewTracked] = useState(post.is_viewed ?? false)
  const [showComments, setShowComments] = useState(false)
  const viewStartRef = useRef<number>(0)

  const profile = post.profiles as Post['profiles']
  const document = post.documents as Post['documents']
  const userAvatarUrl = (profile as { avatar_url?: string | null } | undefined)?.avatar_url

  // Track when post enters viewport
  useEffect(() => {
    if (viewTracked) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry.isIntersecting) {
          viewStartRef.current = Date.now()
        } else if (viewStartRef.current > 0) {
          const duration = Date.now() - viewStartRef.current
          viewStartRef.current = 0
          if (duration > 500) {
            // Only count if visible for >500ms
            setViewTracked(true)
            fetch(`/api/posts/${post.id}/view`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ readDurationMs: duration }),
            })
          }
        }
      },
      { threshold: 0.7 }
    )

    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [post.id, viewTracked])

  const displayName = character?.name ?? profile?.display_name ?? profile?.username ?? 'Usuario'
  const username = character?.username ?? profile?.username ?? 'usuario'
  const avatarUrl = character?.avatarUrl ?? userAvatarUrl ?? undefined
  const profileHref = character ? `/characters/${character.slug}` : `/profile/${username}`

  const relativeTime = formatDistanceToNow(new Date(post.created_at), {
    addSuffix: true,
    locale: es,
  })

  function handleArticleClick(e: React.MouseEvent) {
    // Navigate to detail only when clicking on non-interactive content
    const target = e.target as HTMLElement
    if (target.closest('a, button, [data-no-navigate]')) return
    router.push(`/posts/${post.id}`)
  }

  return (
    <article
      ref={ref}
      onClick={handleArticleClick}
      className="border-b border-zinc-800 px-4 py-4 hover:bg-zinc-900/50 transition-colors cursor-pointer select-none"
    >
      <div className="flex gap-3">
        {/* Avatar — stops propagation so it goes to profile, not post detail */}
        <Link href={profileHref} className="shrink-0" onClick={(e) => e.stopPropagation()}>
          <Avatar className="h-10 w-10">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback className={`${character?.avatarColor ?? 'bg-sky-500'} text-white text-sm`}>
              {displayName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={profileHref}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-white hover:underline text-sm"
            >
              {displayName}
            </Link>
            <span className="text-zinc-500 text-sm">@{username}</span>
            <span className="text-zinc-600 text-sm">·</span>
            <span className="text-zinc-500 text-sm">{relativeTime}</span>
          </div>

          {/* Source document */}
          {document && (
            <Link
              href={`/documents/${document.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs text-sky-500/70 hover:text-sky-400 mb-1.5 block"
            >
              📚 {document.title}
            </Link>
          )}

          {/* Content */}
          <RichContent content={post.content} />

          {/* Style tags */}
          {post.style_tags && post.style_tags.filter(shouldShowTag).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {post.style_tags.filter(shouldShowTag).map((tag) => (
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

          {/* Character comments */}
          {post.character_comments && post.character_comments.length > 0 && (
            <div className="mt-3 space-y-2">
              {post.character_comments.map((comment: CharacterComment) => (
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

          {/* Actions — stop propagation so buttons don't trigger navigation */}
          <div onClick={(e) => e.stopPropagation()}>
            <PostActions
              post={post}
              commentCount={post.comment_count ?? post.user_comments?.length ?? 0}
              onCommentClick={() => setShowComments((v) => !v)}
              showComments={showComments}
            />
          </div>

          {/* Comment section — stop propagation so typing doesn't trigger navigation */}
          {showComments && (
            <div onClick={(e) => e.stopPropagation()}>
              <CommentSection
                postId={post.id}
                initialComments={post.user_comments ?? []}
                userAvatarUrl={userAvatarUrl}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
