import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import type { Profile } from '@/lib/supabase/types'

async function getSuggestedUsers(currentUserId: string): Promise<Profile[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .neq('id', currentUserId)
    .limit(3)
  return data ?? []
}

interface RightPanelProps {
  userId: string
}

export default async function RightPanel({ userId }: RightPanelProps) {
  const suggested = await getSuggestedUsers(userId)

  return (
    <aside className="sticky top-0 h-screen w-80 hidden xl:flex flex-col py-4 px-4 border-l border-zinc-800 gap-6">
      {/* Search bar placeholder */}
      <div className="bg-zinc-800 rounded-full px-4 py-2.5 text-zinc-500 text-sm">
        Buscar en ScrollStudy
      </div>

      {/* Suggested users */}
      {suggested.length > 0 && (
        <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
          <h2 className="text-white font-bold text-lg px-4 pt-4 pb-2">A quién seguir</h2>
          {suggested.map((user) => (
            <div key={user.id} className="flex items-center justify-between px-4 py-3 hover:bg-zinc-800 transition-colors">
              <Link href={`/profile/${user.username}`} className="flex items-center gap-3 min-w-0">
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarImage src={user.avatar_url ?? undefined} />
                  <AvatarFallback className="bg-sky-500 text-white text-sm">
                    {(user.display_name ?? user.username).slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-white text-sm font-semibold truncate">{user.display_name ?? user.username}</p>
                  <p className="text-zinc-500 text-xs truncate">@{user.username}</p>
                </div>
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="ml-2 shrink-0 text-white border-white hover:bg-white hover:text-black rounded-full text-xs font-bold h-7 px-3"
              >
                Seguir
              </Button>
            </div>
          ))}
          <Link href="/explore" className="block px-4 py-3 text-sky-400 text-sm hover:bg-zinc-800 transition-colors rounded-b-2xl">
            Mostrar más
          </Link>
        </div>
      )}

      <p className="text-xs text-zinc-600 px-1">
        ScrollStudy · Estudio inteligente con IA
      </p>
    </aside>
  )
}
