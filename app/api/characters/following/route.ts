import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { CHARACTERS } from '@/lib/data/characters'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: rows } = await supabase
    .from('character_follows')
    .select('character_slug')
    .eq('user_id', user.id)

  const slugs = new Set(rows?.map((r) => r.character_slug) ?? [])
  const characters = CHARACTERS.filter((c) => slugs.has(c.slug))

  return NextResponse.json({ characters })
}
