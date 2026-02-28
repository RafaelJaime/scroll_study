'use client'

import { useState, useTransition } from 'react'

interface Props {
  slug: string
  initialFollowing: boolean
  initialCount: number
  /** compact = small pill used in cards/lists */
  compact?: boolean
  /** also render the follower count so it updates instantly */
  showCount?: boolean
}

export default function CharacterFollowButton({
  slug,
  initialFollowing,
  initialCount,
  compact = false,
  showCount = false,
}: Props) {
  const [following, setFollowing] = useState(initialFollowing)
  const [count, setCount] = useState(initialCount)
  const [isPending, startTransition] = useTransition()

  function toggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()

    // Optimistic update
    const newFollowing = !following
    setFollowing(newFollowing)
    setCount((c) => newFollowing ? c + 1 : Math.max(0, c - 1))

    startTransition(async () => {
      const method = following ? 'DELETE' : 'POST'
      const res = await fetch(`/api/characters/${slug}/follow`, { method })
      if (res.ok) {
        const data = await res.json()
        setFollowing(data.following)
        setCount(data.count)
      } else {
        // Revert on error
        setFollowing(following)
        setCount(initialCount)
      }
    })
  }

  const followBtn = (
    <button
      onClick={toggle}
      disabled={isPending}
      className={`shrink-0 font-semibold rounded-full transition-colors disabled:opacity-60 ${
        compact ? 'text-xs px-3 py-1' : 'text-sm px-5 py-1.5'
      } ${
        following
          ? 'border border-zinc-600 text-white hover:border-red-500 hover:text-red-400 bg-transparent'
          : compact
            ? 'bg-white text-black hover:bg-zinc-200'
            : 'border border-white text-white hover:bg-white hover:text-black'
      }`}
    >
      {following ? 'Siguiendo' : 'Seguir'}
    </button>
  )

  if (!showCount) return followBtn

  return (
    <div className={compact ? 'flex flex-col items-end gap-1' : 'flex flex-col items-start gap-2'}>
      {followBtn}
      <span className={compact ? 'text-[11px] text-zinc-500' : 'text-sm text-zinc-500'}>
        <span className="text-white font-semibold">{count.toLocaleString('es')}</span>
        {' '}seguidores
      </span>
    </div>
  )
}
