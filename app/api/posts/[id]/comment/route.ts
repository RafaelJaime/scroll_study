import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateCommentReplies, generateForcedCharacterReplies } from '@/lib/ai/generate-comment-replies'
import { CHARACTERS } from '@/lib/data/characters'
import type { UserComment } from '@/lib/supabase/types'

// GET /api/posts/[id]/comment — fetch all comments for a post
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: postId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: post } = await supabase
    .from('posts')
    .select('id, is_public, user_id')
    .eq('id', postId)
    .single()

  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!post.is_public && post.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data: rawComments } = await supabase
    .from('post_comments')
    .select('*, profiles(id, username, display_name, avatar_url)')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })

  if (!rawComments?.length) {
    return NextResponse.json({ comments: [] })
  }

  const commentIds = rawComments.map((c) => c.id)

  const { data: charReplies } = await supabase
    .from('character_comments')
    .select('comment_id, character_slug, text')
    .in('comment_id', commentIds)

  const repliesMap = new Map<string, { characterSlug: string; text: string }[]>()
  charReplies?.forEach((r) => {
    if (!r.comment_id) return
    const existing = repliesMap.get(r.comment_id) ?? []
    existing.push({ characterSlug: r.character_slug, text: r.text })
    repliesMap.set(r.comment_id, existing)
  })

  const comments: UserComment[] = rawComments.map((c) => {
    const dbReplies = repliesMap.get(c.id) ?? []
    const characterReplies = dbReplies.flatMap((r) => {
      const char = CHARACTERS.find((ch) => ch.slug === r.characterSlug)
      if (!char) return []
      return [{
        characterSlug: char.slug,
        characterName: char.name,
        characterUsername: char.username,
        characterAvatarUrl: char.avatarUrl,
        characterAvatarColor: char.avatarColor,
        text: r.text,
      }]
    })
    return { ...c, character_replies: characterReplies }
  })

  return NextResponse.json({ comments })
}

// POST /api/posts/[id]/comment — create a comment, then generate character replies
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: postId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { content } = body

  if (!content || typeof content !== 'string') {
    return NextResponse.json({ error: 'Content is required' }, { status: 400 })
  }
  const trimmed = content.trim()
  if (trimmed.length === 0) {
    return NextResponse.json({ error: 'Content cannot be empty' }, { status: 400 })
  }
  if (trimmed.length > 280) {
    return NextResponse.json({ error: 'Comment too long (max 280 characters)' }, { status: 400 })
  }

  const { data: post } = await supabase
    .from('posts')
    .select('id, content, is_public, user_id')
    .eq('id', postId)
    .single()

  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!post.is_public && post.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Detect @mentions pointing to known characters
  const mentionedUsernames = (trimmed.match(/@(\w+)/g) ?? []).map((m) => m.slice(1))
  const forcedCharacters = CHARACTERS.filter((c) => mentionedUsernames.includes(c.username))
  const isMentionPrompt = forcedCharacters.length > 0

  // Insert the user comment
  const { data: comment, error: insertError } = await supabase
    .from('post_comments')
    .insert({ post_id: postId, user_id: user.id, content: trimmed })
    .select('*, profiles(id, username, display_name, avatar_url)')
    .single()

  if (insertError || !comment) {
    console.error('[comment] Insert error:', insertError)
    return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 })
  }

  let characterReplies: UserComment['character_replies'] = []
  try {
    let result

    if (isMentionPrompt) {
      // Forced mode: mentioned characters MUST reply using post context
      result = await generateForcedCharacterReplies(post.content, trimmed, forcedCharacters)
    } else {
      // Auto mode: AI decides which followed characters reply
      const { data: followRows } = await supabase
        .from('character_follows')
        .select('character_slug')
        .eq('user_id', user.id)

      const followedCharacters = CHARACTERS.filter((c) =>
        followRows?.some((r) => r.character_slug === c.slug)
      )
      result = await generateCommentReplies(post.content, trimmed, followedCharacters)
    }

    characterReplies = result.comments

    const dbRows = result.existingCharacterComments.map((ec) => ({
      post_id: postId,
      comment_id: comment.id,
      character_slug: ec.characterSlug,
      text: ec.text,
    }))
    if (dbRows.length > 0) {
      await supabase.from('character_comments').insert(dbRows)
    }
  } catch (err) {
    console.error('[comment] Character reply generation failed:', err)
  }

  const enrichedComment: UserComment = {
    ...comment,
    is_mention_prompt: isMentionPrompt,
    character_replies: characterReplies,
  }

  return NextResponse.json({ comment: enrichedComment })
}
