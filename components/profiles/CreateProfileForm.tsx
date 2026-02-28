'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

const EMOJIS = ['🤖', '🧠', '🎭', '🦊', '🐉', '🌙', '⚡', '🔥', '🌊', '🌿', '💎', '🎯', '🚀', '🎪', '👾', '🦋', '🏴‍☠️', '🧙', '🧛', '🦸']

const COLOR_OPTIONS: { label: string; avatarColor: string; bannerColor: string }[] = [
  { label: 'Cielo', avatarColor: 'bg-sky-700', bannerColor: 'from-sky-950 via-zinc-900 to-sky-950' },
  { label: 'Esmeralda', avatarColor: 'bg-emerald-700', bannerColor: 'from-emerald-950 via-zinc-900 to-emerald-950' },
  { label: 'Violeta', avatarColor: 'bg-violet-700', bannerColor: 'from-violet-950 via-zinc-900 to-violet-950' },
  { label: 'Rosa', avatarColor: 'bg-pink-700', bannerColor: 'from-pink-950 via-zinc-900 to-pink-950' },
  { label: 'Ámbar', avatarColor: 'bg-amber-700', bannerColor: 'from-amber-950 via-zinc-900 to-amber-950' },
  { label: 'Rojo', avatarColor: 'bg-red-700', bannerColor: 'from-red-950 via-zinc-900 to-red-950' },
  { label: 'Pizarra', avatarColor: 'bg-slate-600', bannerColor: 'from-slate-800 via-zinc-900 to-slate-800' },
  { label: 'Zinc', avatarColor: 'bg-zinc-600', bannerColor: 'from-zinc-800 via-zinc-900 to-zinc-800' },
]

function toSlug(value: string) {
  return value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').replace(/__+/g, '_').replace(/^_|_$/g, '')
}

export default function CreateProfileForm() {
  const router = useRouter()

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameTouched, setUsernameTouched] = useState(false)
  const [bio, setBio] = useState('')
  const [prompt, setPrompt] = useState('')
  const [emoji, setEmoji] = useState('🤖')
  const [colorIdx, setColorIdx] = useState(0)
  const [loading, setLoading] = useState(false)

  const selectedColor = COLOR_OPTIONS[colorIdx]

  function handleNameChange(value: string) {
    setName(value)
    if (!usernameTouched) {
      setUsername(toSlug(value))
    }
  }

  function handleUsernameChange(value: string) {
    setUsernameTouched(true)
    setUsername(toSlug(value))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !username.trim() || !bio.trim() || !prompt.trim()) {
      toast.error('Rellena todos los campos obligatorios')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/characters/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          username,
          bio,
          prompt,
          emoji,
          avatarColor: selectedColor.avatarColor,
          bannerColor: selectedColor.bannerColor,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? 'Error al crear el perfil')
        return
      }

      toast.success('¡Perfil creado!')
      router.push(`/characters/custom/${data.slug}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 px-4 py-6">
      {/* Preview card */}
      <div className="flex items-center gap-3 p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
        <Avatar className={`h-14 w-14 shrink-0 ${selectedColor.avatarColor}`}>
          <AvatarFallback className={`${selectedColor.avatarColor} text-3xl`}>{emoji}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-white font-bold text-sm truncate">{name || 'Nombre del perfil'}</p>
          <p className="text-zinc-500 text-xs">@{username || 'handle'}</p>
          <p className="text-zinc-400 text-xs mt-0.5 line-clamp-1">{bio || 'Descripción del perfil...'}</p>
        </div>
      </div>

      {/* Emoji */}
      <div className="space-y-2">
        <Label className="text-zinc-300">Emoji</Label>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              className={`text-2xl w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                emoji === e ? 'bg-sky-600 ring-2 ring-sky-400' : 'bg-zinc-800 hover:bg-zinc-700'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* Color */}
      <div className="space-y-2">
        <Label className="text-zinc-300">Color</Label>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((opt, i) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setColorIdx(i)}
              className={`w-8 h-8 rounded-full ${opt.avatarColor} transition-all ${
                colorIdx === i ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : ''
              }`}
              title={opt.label}
            />
          ))}
        </div>
      </div>

      {/* Name */}
      <div className="space-y-2">
        <Label htmlFor="name" className="text-zinc-300">Nombre <span className="text-red-500">*</span></Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="Ej: Nikola Tesla"
          maxLength={50}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500"
        />
        <p className="text-xs text-zinc-600">{name.length}/50</p>
      </div>

      {/* Username */}
      <div className="space-y-2">
        <Label htmlFor="username" className="text-zinc-300">Handle <span className="text-red-500">*</span></Label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">@</span>
          <Input
            id="username"
            value={username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            placeholder="nikola_tesla"
            maxLength={30}
            className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 pl-7"
          />
        </div>
        <p className="text-xs text-zinc-600">{username.length}/30 · Solo letras, números y _</p>
      </div>

      {/* Bio */}
      <div className="space-y-2">
        <Label htmlFor="bio" className="text-zinc-300">Descripción <span className="text-red-500">*</span></Label>
        <Textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="¿Quién es este personaje? Ej: Inventor y físico del siglo XIX. Obsesionado con la electricidad y las frecuencias."
          maxLength={200}
          rows={3}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 resize-none"
        />
        <p className="text-xs text-zinc-600">{bio.length}/200</p>
      </div>

      {/* Prompt */}
      <div className="space-y-2">
        <Label htmlFor="prompt" className="text-zinc-300">
          Prompt de escritura <span className="text-red-500">*</span>
        </Label>
        <p className="text-xs text-zinc-500">
          Describe cómo debe escribir este personaje al generar contenido educativo. Sé específico con el tono, vocabulario y estilo.
        </p>
        <Textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ej: Escribe como Nikola Tesla: apasionado, visionario y algo excéntrico. Usa analogías eléctricas y referencias a la naturaleza. Mezcla ciencia con filosofía. Menciona tus inventos cuando sea relevante."
          maxLength={500}
          rows={5}
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 resize-none"
        />
        <p className="text-xs text-zinc-600">{prompt.length}/500</p>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          className="border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
          onClick={() => router.back()}
          disabled={loading}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={loading || !name.trim() || !username.trim() || !bio.trim() || !prompt.trim()}
          className="flex-1 bg-white text-black hover:bg-zinc-200 font-bold rounded-full"
        >
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creando...</> : 'Crear perfil'}
        </Button>
      </div>
    </form>
  )
}
