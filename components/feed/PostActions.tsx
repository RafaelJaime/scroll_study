'use client'

import { useState } from 'react'
import { Heart, Bookmark, Eye, Globe, Lock, MessageCircle } from 'lucide-react'
import { clsx } from 'clsx'
import type { Post } from '@/lib/supabase/types'
import { toast } from 'sonner'

interface PostActionsProps {
  post: Post
  commentCount?: number
  onCommentClick?: () => void
  showComments?: boolean
}

export default function PostActions({
  post,
  commentCount = 0,
  onCommentClick,
  showComments = false,
}: PostActionsProps) {
  const [liked, setLiked] = useState(post.is_liked ?? post.user_interaction === 'like')
  const [saved, setSaved] = useState(post.is_saved ?? post.user_interaction === 'save')
  const [likeCount, setLikeCount] = useState(post.like_count)
  const [saveCount, setSaveCount] = useState(post.save_count)
  const [isPublic, setIsPublic] = useState(post.is_public)

  async function handleLike() {
    const prev = liked
    setLiked(!prev)
    setLikeCount((c) => (prev ? c - 1 : c + 1))

    const res = await fetch(`/api/posts/${post.id}/like`, { method: 'POST' })
    if (!res.ok) {
      setLiked(prev)
      setLikeCount((c) => (prev ? c + 1 : c - 1))
    }
  }

  async function handleSave() {
    const prev = saved
    setSaved(!prev)
    setSaveCount((c) => (prev ? c - 1 : c + 1))

    const res = await fetch(`/api/posts/${post.id}/save`, { method: 'POST' })
    if (!res.ok) {
      setSaved(prev)
      setSaveCount((c) => (prev ? c + 1 : c - 1))
    }
  }

  async function handleTogglePublic() {
    const prev = isPublic
    setIsPublic(!prev)

    const res = await fetch(`/api/posts/${post.id}/publish`, { method: 'POST' })
    if (!res.ok) {
      setIsPublic(prev)
      toast.error('No se pudo cambiar la visibilidad')
    } else {
      toast.success(!prev ? 'Post publicado — visible en Explorar' : 'Post privado')
    }
  }

  return (
    <div className="flex items-center gap-5 mt-3 text-zinc-500">
      {/* Views */}
      <span className="flex items-center gap-1.5 text-sm">
        <Eye className="h-4 w-4" />
        <span>{post.view_count}</span>
      </span>

      {/* Like */}
      <button
        onClick={handleLike}
        className={clsx(
          'flex items-center gap-1.5 text-sm transition-colors hover:text-pink-500 group',
          liked && 'text-pink-500'
        )}
      >
        <Heart
          className={clsx(
            'h-4 w-4 transition-transform group-hover:scale-110',
            liked && 'fill-pink-500'
          )}
        />
        <span>{likeCount}</span>
      </button>

      {/* Save */}
      <button
        onClick={handleSave}
        className={clsx(
          'flex items-center gap-1.5 text-sm transition-colors hover:text-sky-400 group',
          saved && 'text-sky-400'
        )}
      >
        <Bookmark
          className={clsx(
            'h-4 w-4 transition-transform group-hover:scale-110',
            saved && 'fill-sky-400'
          )}
        />
        <span>{saveCount}</span>
      </button>

      {/* Comment */}
      <button
        onClick={onCommentClick}
        className={clsx(
          'flex items-center gap-1.5 text-sm transition-colors hover:text-violet-400 group',
          showComments && 'text-violet-400'
        )}
      >
        <MessageCircle
          className={clsx(
            'h-4 w-4 transition-transform group-hover:scale-110',
            showComments && 'fill-violet-400/20 stroke-violet-400'
          )}
        />
        <span>{commentCount}</span>
      </button>

      {/* Public toggle — only visible to the post owner */}
      {post.is_owner && (
        <button
          onClick={handleTogglePublic}
          title={isPublic ? 'Hacer privado' : 'Publicar (visible para todos)'}
          className={clsx(
            'flex items-center gap-1.5 text-sm transition-colors group ml-auto',
            isPublic
              ? 'text-emerald-500 hover:text-zinc-500'
              : 'text-zinc-600 hover:text-emerald-500'
          )}
        >
          {isPublic ? (
            <Globe className="h-4 w-4 transition-transform group-hover:scale-110" />
          ) : (
            <Lock className="h-4 w-4 transition-transform group-hover:scale-110" />
          )}
          <span className="text-xs">{isPublic ? 'Público' : ''}</span>
        </button>
      )}
    </div>
  )
}
