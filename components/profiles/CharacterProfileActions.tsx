'use client'

import { useState, useTransition } from 'react'

interface Props {
  slug: string
  initialFollowing: boolean
}

export default function CharacterProfileActions({ slug, initialFollowing }: Props) {
  const [following, setFollowing] = useState(initialFollowing)
  const [isPending, startTransition] = useTransition()

  function toggle() {
    const newFollowing = !following
    setFollowing(newFollowing)

    startTransition(async () => {
      const method = following ? 'DELETE' : 'POST'
      const res = await fetch(`/api/characters/${slug}/follow`, { method })
      if (res.ok) {
        const data = await res.json()
        setFollowing(data.following)
      } else {
        setFollowing(following)
      }
    })
  }

  return (
    <button
      onClick={toggle}
      disabled={isPending}
      className={`
        font-bold rounded-full px-5 py-1.5 text-sm transition-all disabled:opacity-60
        ${following
          ? 'bg-transparent border border-zinc-600 text-white hover:border-red-500 hover:text-red-400 hover:bg-red-500/10'
          : 'bg-white text-black hover:bg-zinc-200'
        }
      `}
    >
      {following ? 'Siguiendo' : 'Seguir'}
    </button>
  )
}
