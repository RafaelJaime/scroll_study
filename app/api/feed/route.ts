import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { CHARACTERS } from '@/lib/data/characters'
import type { Post, UserComment } from '@/lib/supabase/types'

const PAGE_SIZE = 20

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const cursor = searchParams.get('cursor') // ISO date string for pagination

  // Get user's followed accounts
  const { data: follows } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', user.id)

  const followingIds = follows?.map((f) => f.following_id) ?? []

  // Build feed query — fix: avoid invalid .in.() when followingIds is empty
  let query = supabase
    .from('posts')
    .select(`
      *,
      profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
      documents!posts_document_id_fkey(id, title)
    `)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)

  if (followingIds.length > 0) {
    query = query.or(
      `user_id.eq.${user.id},and(user_id.in.(${followingIds.join(',')}),is_public.eq.true)`
    )
  } else {
    query = query.eq('user_id', user.id)
  }

  if (cursor) {
    query = query.lt('created_at', cursor)
  }

  const { data: rawPosts, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const posts: Post[] = rawPosts ?? []

  // Check if more content can be generated (chunks under the per-chunk post cap)
  const MAX_POSTS_PER_CHUNK = 6
  let hasMoreChunks = false
  const { data: userDocs } = await supabase
    .from('documents')
    .select('id')
    .eq('user_id', user.id)

  if (userDocs && userDocs.length > 0) {
    const userDocIds = userDocs.map((d) => d.id)

    const [{ data: genPosts }, { data: allChunks }] = await Promise.all([
      supabase.from('posts').select('chunk_id').eq('user_id', user.id).not('chunk_id', 'is', null),
      supabase.from('document_chunks').select('id').in('document_id', userDocIds),
    ])

    const chunkCount = new Map<string, number>()
    genPosts?.forEach((p) => {
      chunkCount.set(p.chunk_id, (chunkCount.get(p.chunk_id) ?? 0) + 1)
    })

    hasMoreChunks = allChunks?.some((c) => (chunkCount.get(c.id) ?? 0) < MAX_POSTS_PER_CHUNK) ?? false
  }

  if (posts.length === 0) {
    return NextResponse.json({ posts: [], nextCursor: null, hasMoreChunks })
  }

  const postIds = posts.map((p) => p.id)

  // Fetch views, interactions, character comments, and user comments in parallel
  const [
    viewsResult,
    interactionsResult,
    charCommentsResult,
    userCommentsResult,
  ] = await Promise.all([
    supabase
      .from('post_views')
      .select('post_id')
      .eq('user_id', user.id)
      .in('post_id', postIds),
    supabase
      .from('post_interactions')
      .select('post_id, type')
      .eq('user_id', user.id)
      .in('post_id', postIds),
    // Character comments on posts (post-level only, not comment replies)
    supabase
      .from('character_comments')
      .select('post_id, character_slug, text, character_name, character_username, character_avatar_url, character_avatar_color')
      .in('post_id', postIds)
      .is('comment_id', null),
    // User comments (with comment count only — full comments loaded on demand)
    supabase
      .from('post_comments')
      .select('id, post_id, user_id, content, created_at, profiles(id, username, display_name, avatar_url)')
      .in('post_id', postIds)
      .order('created_at', { ascending: true }),
  ])

  const viewedIds = new Set(viewsResult.data?.map((v) => v.post_id) ?? [])
  const likedIds = new Set(
    interactionsResult.data?.filter((i) => i.type === 'like').map((i) => i.post_id) ?? []
  )
  const savedIds = new Set(
    interactionsResult.data?.filter((i) => i.type === 'save').map((i) => i.post_id) ?? []
  )

  // Build character comments map: post_id → CharacterComment[]
  const charCommentsByPost = new Map<string, Post['character_comments']>()
  charCommentsResult.data?.forEach((cc) => {
    const catalogueChar = CHARACTERS.find((c) => c.slug === cc.character_slug)
    const existing = charCommentsByPost.get(cc.post_id) ?? []

    if (catalogueChar) {
      existing.push({
        characterSlug: catalogueChar.slug,
        characterName: catalogueChar.name,
        characterUsername: catalogueChar.username,
        characterAvatarUrl: catalogueChar.avatarUrl,
        characterAvatarColor: catalogueChar.avatarColor,
        text: cc.text,
      })
    } else if (cc.character_name && cc.character_username) {
      // Dynamic character — reconstruct from stored metadata
      existing.push({
        characterSlug: cc.character_slug,
        characterName: cc.character_name,
        characterUsername: cc.character_username,
        characterAvatarUrl: cc.character_avatar_url ?? `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(cc.character_username)}&backgroundColor=27272a`,
        characterAvatarColor: cc.character_avatar_color ?? 'bg-zinc-700',
        text: cc.text,
      })
    } else {
      return // unknown character with no metadata, skip
    }

    charCommentsByPost.set(cc.post_id, existing)
  })

  // Build user comments map: post_id → UserComment[]
  // (character_replies for these comments are fetched lazily in CommentSection)
  const userCommentsByPost = new Map<string, UserComment[]>()
  userCommentsResult.data?.forEach((uc) => {
    const existing = userCommentsByPost.get(uc.post_id) ?? []
    existing.push({ ...uc, character_replies: [] })
    userCommentsByPost.set(uc.post_id, existing)
  })

  // Enrich posts — is_owner enables the public toggle in the UI
  const enrichedPosts = posts.map((post) => ({
    ...post,
    is_viewed: viewedIds.has(post.id),
    is_liked: likedIds.has(post.id),
    is_saved: savedIds.has(post.id),
    user_interaction: null,
    is_owner: post.user_id === user.id,
    character_comments: charCommentsByPost.get(post.id) ?? [],
    user_comments: userCommentsByPost.get(post.id) ?? [],
    comment_count: userCommentsByPost.get(post.id)?.length ?? 0,
  }))

  const nextCursor =
    enrichedPosts.length === PAGE_SIZE
      ? enrichedPosts[enrichedPosts.length - 1].created_at
      : null

  return NextResponse.json({ posts: enrichedPosts, nextCursor, hasMoreChunks })
}
