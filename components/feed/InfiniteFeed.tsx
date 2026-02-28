'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import FeedPost from './FeedPost'
import PostComposer from './PostComposer'
import type { Post } from '@/lib/supabase/types'
import { CHARACTERS } from '@/lib/data/characters'
import type { Character } from '@/lib/data/characters'
import { Loader2, Sparkles } from 'lucide-react'

interface ComposerProfile {
  username: string
  display_name: string | null
  avatar_url: string | null
}

interface InfiniteFeedProps {
  profile: ComposerProfile | null
}

export default function InfiniteFeed({ profile }: InfiniteFeedProps) {
  const [posts, setPosts] = useState<Post[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [hasMoreChunks, setHasMoreChunks] = useState(false)
  const [hasMorePosts, setHasMorePosts] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const initialized = useRef(false)

  const hasMore = hasMoreChunks || hasMorePosts

  const fetchPosts = useCallback(async (cursorParam?: string | null) => {
    if (loading) return
    setLoading(true)
    setError(null)

    try {
      const url = cursorParam
        ? `/api/feed?cursor=${encodeURIComponent(cursorParam)}`
        : '/api/feed'

      const res = await fetch(url)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const data = await res.json()
      setPosts((prev) => cursorParam ? [...prev, ...data.posts] : data.posts)
      setCursor(data.nextCursor)
      setHasMorePosts(!!data.nextCursor)
      setHasMoreChunks(!!data.hasMoreChunks)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error desconocido'
      setError(msg)
      console.error('[feed]', err)
    } finally {
      setLoading(false)
    }
  }, [loading])

  const generateNext = useCallback(async () => {
    if (generating) return
    setGenerating(true)
    setError(null)

    try {
      const res = await fetch('/api/documents/generate-next', { method: 'POST' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const data = await res.json()
      if (data.posts?.length > 0) {
        setPosts((prev) => [...prev, ...data.posts])
      }
      setHasMoreChunks(!!data.hasMore)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al generar contenido'
      setError(msg)
      console.error('[generate-next]', err)
    } finally {
      setGenerating(false)
    }
  }, [generating])

  // Initial load
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    fetchPosts()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-trigger generation when feed is empty but chunks are pending
  useEffect(() => {
    if (!loading && !generating && posts.length === 0 && hasMoreChunks) {
      generateNext()
    }
  }, [loading, generating, posts.length, hasMoreChunks]) // eslint-disable-line react-hooks/exhaustive-deps

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!hasMore || loading || generating) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          if (hasMoreChunks) {
            generateNext()
          } else if (cursor) {
            fetchPosts(cursor)
          }
        }
      },
      { threshold: 0.1 }
    )

    if (sentinelRef.current) observer.observe(sentinelRef.current)
    return () => observer.disconnect()
  }, [hasMore, loading, generating, cursor, hasMoreChunks, fetchPosts, generateNext])

  // Prepend a newly created user note to the top of the feed
  const handlePostCreated = (post: Post) => {
    setPosts((prev) => [post, ...prev])
  }

  const composer = profile ? (
    <PostComposer profile={profile} onPostCreated={handlePostCreated} />
  ) : null

  if (error && posts.length === 0) {
    return (
      <>
        {composer}
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
          <p className="text-lg">Error al cargar el feed</p>
          <p className="text-sm text-zinc-600 mt-1 font-mono">{error}</p>
          <button
            onClick={() => fetchPosts()}
            className="mt-4 text-sky-400 hover:underline text-sm"
          >
            Intentar de nuevo
          </button>
        </div>
      </>
    )
  }

  if ((loading || generating) && posts.length === 0) {
    return (
      <>
        {composer}
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500 gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
          <p className="text-sm text-zinc-500">Generando tu contenido de estudio...</p>
        </div>
      </>
    )
  }

  if (!loading && !generating && posts.length === 0) {
    return (
      <>
        {composer}
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500 px-8 text-center">
          <p className="text-4xl mb-4">📭</p>
          <p className="text-lg font-medium text-zinc-300">No tienes documentos subidos</p>
          <p className="text-sm mt-2 text-zinc-500 max-w-xs">
            Sube un PDF, Word o pega texto y la IA generará posts de estudio para tu feed.
          </p>
          <a
            href="/documents/new"
            className="mt-6 px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white text-sm font-medium rounded-full transition-colors"
          >
            Subir primer documento
          </a>
        </div>
      </>
    )
  }

  return (
    <div>
      {composer}

      {posts.map((post) => {
        const character: Character | undefined = post.character_slug
          ? CHARACTERS.find((c) => c.slug === post.character_slug)
          : undefined
        return <FeedPost key={post.id} post={post} character={character} />
      })}

      {/* Sentinel for infinite scroll */}
      <div ref={sentinelRef} className="h-4" />

      {/* Loading indicator */}
      {generating && (
        <div className="flex items-center justify-center gap-2 py-8 text-zinc-500">
          <Sparkles className="h-4 w-4 text-sky-400 animate-pulse" />
          <span className="text-sm">Generando más contenido...</span>
        </div>
      )}

      {loading && !generating && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
        </div>
      )}

      {!hasMore && posts.length > 0 && (
        <p className="text-center text-zinc-600 text-sm py-8">
          Has llegado al final · Sube más documentos para más contenido
        </p>
      )}
    </div>
  )
}
