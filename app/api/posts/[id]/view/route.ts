import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { computeReadTimePreferenceUpdate } from '@/lib/algorithm/feed-ranker'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: postId } = await params
  const body = await request.json().catch(() => ({}))
  const readDurationMs: number = body.readDurationMs ?? 0

  // Record the view
  await supabase.from('post_views').upsert(
    { user_id: user.id, post_id: postId, read_duration_ms: readDurationMs },
    { onConflict: 'user_id,post_id', ignoreDuplicates: false }
  )

  // Use read time as a passive preference signal (fire-and-forget)
  if (readDurationMs >= 2000) {
    updateReadTimePreferences(user.id, postId, readDurationMs, supabase).catch(
      (e) => console.error('read-time preference update failed:', e)
    )
  }

  return NextResponse.json({ ok: true })
}

async function updateReadTimePreferences(
  userId: string,
  postId: string,
  readDurationMs: number,
  supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>
) {
  // Get post style_tags
  const { data: post } = await supabase
    .from('posts')
    .select('style_tags')
    .eq('id', postId)
    .single()

  if (!post || !post.style_tags?.length) return

  // Get existing preferences
  const { data: existing } = await supabase
    .from('user_style_preferences')
    .select('*')
    .eq('user_id', userId)

  const updates = computeReadTimePreferenceUpdate(
    post.style_tags,
    readDurationMs,
    existing ?? []
  )

  for (const update of updates) {
    await supabase.from('user_style_preferences').upsert({
      user_id: userId,
      style_tag: update.style_tag,
      score: update.score,
      updated_at: new Date().toISOString(),
    })
  }
}
