import Link from 'next/link'
import { ArrowLeft, Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { createClient } from '@/lib/supabase/server'
import { CHARACTERS } from '@/lib/data/characters'
import CharacterFollowButton from '@/components/profiles/CharacterFollowButton'

export default async function CharactersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: followCounts } = await supabase
    .from('character_follows')
    .select('character_slug')

  const countMap: Record<string, number> = {}
  for (const row of followCounts ?? []) {
    countMap[row.character_slug] = (countMap[row.character_slug] ?? 0) + 1
  }

  const followingSet = new Set<string>()
  if (user) {
    const { data: userFollows } = await supabase
      .from('character_follows')
      .select('character_slug')
      .eq('user_id', user.id)
    for (const row of userFollows ?? []) {
      followingSet.add(row.character_slug)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/explore" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[17px] font-bold text-white leading-tight">Personajes</h1>
          <p className="text-xs text-zinc-500">{CHARACTERS.length} personajes · generan contenido educativo</p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 px-4 py-4 border-b border-zinc-800">
        <Button asChild variant="outline" size="sm" className="flex-1 border-zinc-700 bg-transparent text-white hover:bg-zinc-800 hover:border-zinc-600 gap-2 rounded-full">
          <Link href="/characters/create">
            <Plus className="h-4 w-4" />
            Crear el tuyo
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="flex-1 border-zinc-700 bg-transparent text-white hover:bg-zinc-800 hover:border-zinc-600 gap-2 rounded-full">
          <Link href="/characters/community">
            <Users className="h-4 w-4" />
            Ver de la comunidad
          </Link>
        </Button>
      </div>

      {/* Section label */}
      <div className="px-4 py-3 border-b border-zinc-800">
        <p className="text-zinc-500 text-sm font-medium">Personajes destacados</p>
        <p className="text-zinc-600 text-xs mt-0.5">Personajes de ficción que generan posts educativos con su propio estilo</p>
      </div>

      {/* Character list */}
      <div>
        {CHARACTERS.map((char) => {
          const count = countMap[char.slug] ?? 0
          const isFollowing = followingSet.has(char.slug)

          return (
            <div key={char.slug} className="flex items-start gap-3 px-4 py-4 border-b border-zinc-800 hover:bg-zinc-900/50 transition-colors">
              <Link href={`/characters/${char.slug}`} className="flex items-start gap-3 flex-1 min-w-0">
                <Avatar className="h-12 w-12 shrink-0">
                  <AvatarImage src={char.avatarUrl} alt={char.name} />
                  <AvatarFallback className={`${char.avatarColor} text-2xl`}>{char.emoji}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm leading-tight truncate">{char.name}</p>
                  <p className="text-zinc-500 text-xs">@{char.username}</p>
                  <p className="text-zinc-300 text-sm mt-1 line-clamp-2 leading-snug">{char.bio}</p>
                  <p className="text-zinc-500 text-xs mt-1">
                    <span className="text-white font-semibold">{count.toLocaleString('es')}</span> seguidores
                  </p>
                </div>
              </Link>

              <CharacterFollowButton
                slug={char.slug}
                initialFollowing={isFollowing}
                initialCount={count}
                compact
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
