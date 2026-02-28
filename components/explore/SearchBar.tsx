'use client'

import { useState, useRef, useEffect } from 'react'
import { Search, X, Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import Link from 'next/link'
import type { Profile, Post } from '@/lib/supabase/types'
import { useRouter } from 'next/navigation'

interface SearchResults {
  users: Profile[]
  posts: Post[]
}

export default function SearchBar() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function handleChange(value: string) {
    setQuery(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!value.trim() || value.length < 2) {
      setResults(null)
      setOpen(false)
      return
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(value)}`)
        const data = await res.json()
        setResults(data)
        setOpen(true)
      } finally {
        setLoading(false)
      }
    }, 300)
  }

  function clear() {
    setQuery('')
    setResults(null)
    setOpen(false)
  }

  const hasResults = results && (results.users.length > 0 || results.posts.length > 0)

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => hasResults && setOpen(true)}
          placeholder="Buscar usuarios o contenido..."
          className="w-full bg-zinc-800 rounded-full pl-9 pr-9 py-2 text-sm text-white placeholder:text-zinc-500 border border-zinc-700 focus:border-sky-500 focus:outline-none"
        />
        {query && (
          <button onClick={clear} className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-300">
            {loading
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <X className="h-4 w-4" />
            }
          </button>
        )}
      </div>

      {/* Dropdown results */}
      {open && results && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-xl shadow-xl z-50 overflow-hidden">
          {!hasResults ? (
            <p className="text-zinc-500 text-sm text-center py-6">Sin resultados para &ldquo;{query}&rdquo;</p>
          ) : (
            <>
              {/* Users */}
              {results.users.length > 0 && (
                <div>
                  <p className="text-xs text-zinc-600 font-semibold px-4 pt-3 pb-1 uppercase tracking-wider">Usuarios</p>
                  {results.users.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.username}`}
                      onClick={clear}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-800 transition-colors"
                    >
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarImage src={u.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-sky-500 text-white text-xs">
                          {(u.display_name ?? u.username).slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{u.display_name ?? u.username}</p>
                        <p className="text-zinc-500 text-xs">@{u.username}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* Posts */}
              {results.posts.length > 0 && (
                <div>
                  <p className="text-xs text-zinc-600 font-semibold px-4 pt-3 pb-1 uppercase tracking-wider">Posts</p>
                  {results.posts.map((p) => {
                    const profile = p.profiles as Profile | undefined
                    return (
                      <div
                        key={p.id}
                        className="px-4 py-2.5 hover:bg-zinc-800 transition-colors cursor-pointer"
                        onClick={() => { router.push(`/profile/${profile?.username}`); clear() }}
                      >
                        <p className="text-white text-sm line-clamp-2">{p.content}</p>
                        {profile && (
                          <p className="text-zinc-500 text-xs mt-1">@{profile.username}</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
