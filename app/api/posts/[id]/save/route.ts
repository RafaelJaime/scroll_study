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

  const { data: post } = await supabase
    .from('posts')
    .select('style_tags')
    .eq('id', postId)
    .single()

  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })

  const { data: existing } = await supabase
    .from('post_interactions')
    .select('id')
    .eq('user_id', user.id)
    .eq('post_id', postId)
    .eq('type', 'save')
    .single()

  if (existing) {
    await supabase.from('post_interactions').delete().eq('id', existing.id)
    return NextResponse.json({ saved: false })
  } else {
    await supabase.from('post_interactions').insert({
      user_id: user.id,
      post_id: postId,
      type: 'save',
    })

    // Update style preferences
    const { data: existingPrefs } = await supabase
      .from('user_style_preferences')
      .select('*')
      .eq('user_id', user.id)

    const updates = computePreferenceUpdate(post.style_tags, 'save', existingPrefs ?? [])

    for (const update of updates) {
      await supabase.from('user_style_preferences').upsert({
        user_id: user.id,
        style_tag: update.style_tag,
        score: update.score,
        updated_at: new Date().toISOString(),
      })
    }

    return NextResponse.json({ saved: true })
  }
}
