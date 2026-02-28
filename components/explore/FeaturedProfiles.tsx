import Link from 'next/link'
import { Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { createClient } from '@/lib/supabase/server'
import { CHARACTERS } from '@/lib/data/characters'
import CharacterFollowButton from '@/components/profiles/CharacterFollowButton'

export default async function FeaturedProfiles() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Real follower counts for all characters in one query
  const { data: followRows } = await supabase
    .from('character_follows')
    .select('character_slug')

  const countMap: Record<string, number> = {}
  for (const row of followRows ?? []) {
    countMap[row.character_slug] = (countMap[row.character_slug] ?? 0) + 1
  }

  // Which ones the current user follows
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
    <div className="border-b border-zinc-800 py-4">
      <div className="px-4 mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-white font-semibold text-[15px]">Influencers</h2>
          <p className="text-zinc-500 text-xs">Personajes que generan contenido educativo</p>
        </div>
        <Link href="/characters" className="text-sky-500 text-sm hover:text-sky-400 transition-colors">
          Ver todos
        </Link>
      </div>

      {/* Twitter-style profile cards — horizontal scroll */}
      <div className="flex gap-3 px-4 overflow-x-auto pb-2 scrollbar-hide">
        {CHARACTERS.map((char) => {
          const count = countMap[char.slug] ?? 0
          const isFollowing = followingSet.has(char.slug)

          return (
            <Link
              key={char.slug}
              href={`/characters/${char.slug}`}
              className="flex-shrink-0 w-[200px] rounded-2xl border border-zinc-800 bg-zinc-950 hover:border-zinc-600 transition-colors"
            >
              {/* Banner + avatar overlap */}
              <div className="relative">
                <div className={`h-14 bg-gradient-to-r ${char.bannerColor} rounded-t-2xl`} />
                <Avatar className={`absolute bottom-0 left-3 translate-y-1/2 h-10 w-10 border-2 border-zinc-950 z-10`}>
                  <AvatarImage src={char.avatarUrl} alt={char.name} />
                  <AvatarFallback className={`${char.avatarColor} text-lg`}>{char.emoji}</AvatarFallback>
                </Avatar>
              </div>

              {/* Follow button */}
              <div className="px-3 pt-1 flex justify-end">
                <CharacterFollowButton
                  slug={char.slug}
                  initialFollowing={isFollowing}
                  initialCount={count}
                  compact
                  showCount
                />
              </div>

              {/* Name + username */}
              <div className="px-3 pt-4 pb-3">
                <p className="text-white font-bold text-sm leading-tight">{char.name}</p>
                <p className="text-zinc-500 text-xs">@{char.username}</p>
              </div>

              {/* Bio */}
              <div className="px-3 pb-3">
                <p className="text-zinc-300 text-xs leading-snug line-clamp-2">{char.bio}</p>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 px-4 mt-3">
        <Button asChild variant="outline" size="sm" className="flex-1 border-zinc-700 bg-transparent text-white hover:bg-zinc-800 hover:border-zinc-600 gap-2 rounded-full text-xs">
          <Link href="/characters/create">
            <Plus className="h-3.5 w-3.5" />
            Crear el tuyo
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="flex-1 border-zinc-700 bg-transparent text-white hover:bg-zinc-800 hover:border-zinc-600 gap-2 rounded-full text-xs">
          <Link href="/characters/community">
            <Users className="h-3.5 w-3.5" />
            Ver de la comunidad
          </Link>
        </Button>
      </div>
    </div>
  )
}
