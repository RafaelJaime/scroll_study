import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, MapPin, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export default async function CustomCharacterPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = await createClient()

  const { data: character } = await supabase
    .from('custom_characters')
    .select('*')
    .eq('username', slug)
    .single()

  if (!character) notFound()

  const { data: creator } = await supabase
    .from('profiles')
    .select('username, display_name')
    .eq('id', character.user_id)
    .single()

  const createdYear = new Date(character.created_at).getFullYear()
  const createdMonth = new Date(character.created_at).toLocaleString('es', { month: 'long' })

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/characters" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[17px] font-bold text-white leading-tight">{character.name}</h1>
          <p className="text-xs text-zinc-500">Personaje personalizado</p>
        </div>
      </div>

      {/* Banner */}
      <div className={`h-36 bg-gradient-to-r ${character.banner_color}`} />

      {/* Profile info */}
      <div className="px-4 pb-4">
        <div className="flex items-start justify-between mb-3">
          <Avatar className="h-20 w-20 border-4 border-black -mt-10">
            <AvatarFallback className={`${character.avatar_color} text-4xl`}>{character.emoji}</AvatarFallback>
          </Avatar>
        </div>

        <h2 className="text-[20px] font-bold text-white leading-tight">{character.name}</h2>
        <p className="text-zinc-500 text-sm mb-3">@{character.username}</p>
        <p className="text-white text-[15px] leading-relaxed mb-3">{character.bio}</p>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-500 text-sm mb-3">
          {creator && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              Creado por @{creator.username}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            Se unió en {createdMonth.charAt(0).toUpperCase() + createdMonth.slice(1)} {createdYear}
          </span>
        </div>
      </div>

      {/* Empty state */}
      <div className="border-t border-zinc-800">
        <div className="flex flex-col items-center py-16 text-zinc-500">
          <p className="text-4xl mb-4">{character.emoji}</p>
          <p className="text-sm">Aún no hay posts</p>
          <p className="text-xs text-zinc-600 mt-1">Sube un documento y selecciona este personaje para generar contenido</p>
        </div>
      </div>
    </div>
  )
}
