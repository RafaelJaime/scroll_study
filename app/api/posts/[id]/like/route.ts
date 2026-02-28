import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { computePreferenceUpdate } from '@/lib/algorithm/feed-ranker'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: postId } = await params

  // Get post to access style_tags
  const { data: post } = await supabase
    .from('posts')
    .select('style_tags')
    .eq('id', postId)
    .single()

  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })

  // Toggle like
  const { data: existing } = await supabase
    .from('post_interactions')
    .select('id')
    .eq('user_id', user.id)
    .eq('post_id', postId)
    .eq('type', 'like')
    .single()

  if (existing) {
    await supabase.from('post_interactions').delete().eq('id', existing.id)
    return NextResponse.json({ liked: false })
  } else {
    await supabase.from('post_interactions').insert({
      user_id: user.id,
      post_id: postId,
      type: 'like',
    })

    // Update style preferences
    await updateStylePreferences(user.id, post.style_tags, 'like', supabase)

    return NextResponse.json({ liked: true })
  }
}

async function updateStylePreferences(
  userId: string,
  styleTags: string[],
  interaction: 'like' | 'save' | 'skip',
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  if (styleTags.length === 0) return

  const { data: existing } = await supabase
    .from('user_style_preferences')
    .select('*')
    .eq('user_id', userId)

  const updates = computePreferenceUpdate(styleTags, interaction, existing ?? [])

  for (const update of updates) {
    await supabase
      .from('user_style_preferences')
      .upsert({
        user_id: userId,
        style_tag: update.style_tag,
        score: update.score,
        updated_at: new Date().toISOString(),
      })
  }
}
