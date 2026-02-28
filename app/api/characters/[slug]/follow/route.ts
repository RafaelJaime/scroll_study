import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { getCharacter } from '@/lib/data/characters'

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  if (!getCharacter(slug)) {
    return NextResponse.json({ error: 'Character not found' }, { status: 404 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabase
    .from('character_follows')
    .insert({ user_id: user.id, character_slug: slug })

  if (error && error.code !== '23505') { // 23505 = unique_violation (already following)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Character follows the user back (ignore if already exists)
  await supabase
    .from('character_user_follows')
    .insert({ character_slug: slug, user_id: user.id })

  const { count } = await supabase
    .from('character_follows')
    .select('*', { count: 'exact', head: true })
    .eq('character_slug', slug)

  return NextResponse.json({ following: true, count: count ?? 0 })
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await supabase
    .from('character_follows')
    .delete()
    .eq('user_id', user.id)
    .eq('character_slug', slug)

  // Remove character's follow of this user too
  await supabase
    .from('character_user_follows')
    .delete()
    .eq('character_slug', slug)
    .eq('user_id', user.id)

  const { count } = await supabase
    .from('character_follows')
    .select('*', { count: 'exact', head: true })
    .eq('character_slug', slug)

  return NextResponse.json({ following: false, count: count ?? 0 })
}
