import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: postId } = await params

  // Verify ownership
  const { data: post } = await supabase
    .from('posts')
    .select('id, is_public, user_id')
    .eq('id', postId)
    .eq('user_id', user.id)
    .single()

  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })

  const newValue = !post.is_public

  await supabase
    .from('posts')
    .update({ is_public: newValue })
    .eq('id', postId)

  return NextResponse.json({ is_public: newValue })
}
