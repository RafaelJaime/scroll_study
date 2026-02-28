'use client'

import { useState } from 'react'
import { Sparkles, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface GenerateMoreButtonProps {
  documentId: string
  initialHasMore: boolean
}

export default function GenerateMoreButton({ documentId, initialHasMore }: GenerateMoreButtonProps) {
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loading, setLoading] = useState(false)
  const [posts, setPosts] = useState<{ id: string; content: string }[]>([])
  const [error, setError] = useState<string | null>(null)

  if (!hasMore && posts.length === 0) return null

  async function generate() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/documents/generate-next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`)
      setPosts((prev) => [...prev, ...(data.posts ?? [])])
      setHasMore(!!data.hasMore)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      {posts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-white font-semibold">Posts nuevos generados</h2>
          {posts.map((post) => (
            <div key={post.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <p className="text-zinc-300 text-sm leading-relaxed">{post.content}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-red-400 text-sm">{error}</p>
      )}

      {hasMore && (
        <Button
          onClick={generate}
          disabled={loading}
          variant="outline"
          className="w-full border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generando...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4 text-sky-400" />
              Generar más posts
            </>
          )}
        </Button>
      )}
    </div>
  )
}
