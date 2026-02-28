import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { name, username, bio, prompt, emoji, avatarColor, bannerColor } = body

  if (!name?.trim() || !username?.trim() || !bio?.trim() || !prompt?.trim()) {
    return NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 })
  }

  // Normalize username to a safe slug
  const slug = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/__+/g, '_').replace(/^_|_$/g, '')

  if (slug.length < 3) {
    return NextResponse.json({ error: 'El handle debe tener al menos 3 caracteres válidos' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('custom_characters')
    .insert({
      user_id: user.id,
      name: name.trim(),
      username: slug,
      bio: bio.trim(),
      prompt: prompt.trim(),
      emoji: emoji ?? '🤖',
      avatar_color: avatarColor ?? 'bg-sky-700',
      banner_color: bannerColor ?? 'from-sky-950 via-zinc-900 to-sky-950',
    })
    .select('username')
    .single()

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Ese handle ya está en uso. Elige otro.' }, { status: 409 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ slug: data.username })
}
