import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const q = new URL(request.url).searchParams.get('q')?.trim()
  if (!q || q.length < 2) return NextResponse.json({ users: [], posts: [] })

  const [usersResult, postsResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
      .neq('id', user.id)
      .limit(5),

    supabase
      .from('posts')
      .select(`
        id, content, style_tags, like_count, save_count, view_count,
        is_public, created_at, user_id,
        profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
        documents!posts_document_id_fkey(id, title)
      `)
      .eq('is_public', true)
      .ilike('content', `%${q}%`)
      .order('like_count', { ascending: false })
      .limit(10),
  ])

  return NextResponse.json({
    users: usersResult.data ?? [],
    posts: postsResult.data ?? [],
  })
}
