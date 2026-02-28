'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import type { Profile } from '@/lib/supabase/types'

interface EditProfileFormProps {
  profile: Profile
}

export default function EditProfileForm({ profile }: EditProfileFormProps) {
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [prompt, setPrompt] = useState(profile.prompt ?? '')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim() || null,
        bio: bio.trim() || null,
        prompt: prompt.trim() || null,
      })
      .eq('id', profile.id)

    if (error) {
      toast.error('Error al guardar los cambios')
    } else {
      toast.success('Perfil actualizado')
      router.push(`/profile/${profile.username}`)
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-md">
      {/* Avatar preview */}
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarImage src={profile.avatar_url ?? undefined} />
          <AvatarFallback className="bg-sky-500 text-white text-xl">
            {(displayName || profile.username).slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-white font-medium">@{profile.username}</p>
          <p className="text-zinc-500 text-xs mt-0.5">El nombre de usuario no se puede cambiar</p>
        </div>
      </div>

      {/* Display name */}
      <div className="space-y-2">
        <Label htmlFor="displayName" className="text-zinc-300">Nombre</Label>
        <Input
          id="displayName"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Tu nombre visible"
          maxLength={50}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500"
        />
        <p className="text-xs text-zinc-600">{displayName.length}/50</p>
      </div>

      {/* Bio */}
      <div className="space-y-2">
        <Label htmlFor="bio" className="text-zinc-300">Biografía</Label>
        <Textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Cuéntanos algo sobre ti..."
          maxLength={160}
          rows={3}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 resize-none"
        />
        <p className="text-xs text-zinc-600">{bio.length}/160</p>
      </div>

      {/* Prompt */}
      <div className="space-y-2 pt-2 border-t border-zinc-800">
        <div>
          <Label htmlFor="prompt" className="text-zinc-300">Prompt de escritura</Label>
          <p className="text-xs text-zinc-500 mt-0.5">
            Define cómo escribes. Cuando lo actives, tu perfil generará contenido automáticamente en el feed de tus seguidores.
          </p>
        </div>
        <Textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ej: Escribe de forma directa y apasionada, con ejemplos prácticos. Usa un tono motivador y cercano, como si hablaras con un amigo que quiere aprender."
          maxLength={500}
          rows={4}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 resize-none"
        />
        <p className="text-xs text-zinc-600">{prompt.length}/500 · Deja vacío para desactivar</p>
      </div>

      <div className="flex gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          className="border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
          onClick={() => router.back()}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={loading}
          className="bg-white text-black hover:bg-zinc-200 font-bold rounded-full"
        >
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</> : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  )
}
