'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

interface FollowButtonProps {
  username: string
  initialFollowing: boolean
}

export default function FollowButton({ username, initialFollowing }: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [loading, setLoading] = useState(false)

  async function handleToggle() {
    setLoading(true)
    const prev = following
    setFollowing(!prev)

    const res = await fetch(`/api/users/${username}/follow`, { method: 'POST' })

    if (!res.ok) {
      setFollowing(prev)
      toast.error('No se pudo completar la acción')
    } else {
      const data = await res.json()
      if (data.following) {
        toast.success(`Ahora sigues a @${username}`)
      }
    }
    setLoading(false)
  }

  return (
    <Button
      onClick={handleToggle}
      disabled={loading}
      size="sm"
      variant={following ? 'outline' : 'default'}
      className={
        following
          ? 'border-zinc-600 text-white hover:border-red-400 hover:text-red-400 rounded-full'
          : 'bg-white text-black hover:bg-zinc-200 font-bold rounded-full'
      }
    >
      {following ? 'Siguiendo' : 'Seguir'}
    </Button>
  )
}
