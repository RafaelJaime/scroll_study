import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generatePostsFromChunk } from '@/lib/ai/generate-posts'
import { assignCharactersToPosts } from '@/lib/ai/assign-characters'
import { CHARACTERS } from '@/lib/data/characters'
import type { Post } from '@/lib/supabase/types'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => ({}))
  const documentId: string | undefined = body.documentId

  // Each chunk can be re-generated up to this many posts total
  const MAX_POSTS_PER_CHUNK = 6

  try {
    // Get user's documents (most recent first to prioritize newest uploads)
    let docsQuery = supabase
      .from('documents')
      .select('id, title, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (documentId) {
      docsQuery = docsQuery.eq('id', documentId)
    }

    const { data: docs } = await docsQuery

    if (!docs?.length) {
      return NextResponse.json({ posts: [], hasMore: false })
    }

    const docIds = docs.map((d) => d.id)
    const titleMap = new Map(docs.map((d) => [d.id, d.title]))

    // Count how many posts already exist per chunk
    let existingQuery = supabase
      .from('posts')
      .select('chunk_id')
      .eq('user_id', user.id)

    if (documentId) {
      existingQuery = existingQuery.eq('document_id', documentId)
    }

    const { data: existingPosts } = await existingQuery
    const chunkPostCount = new Map<string, number>()
    existingPosts?.forEach((p) => {
      if (p.chunk_id) chunkPostCount.set(p.chunk_id, (chunkPostCount.get(p.chunk_id) ?? 0) + 1)
    })

    // Fetch all chunks ordered by chunk_index
    const { data: allChunks } = await supabase
      .from('document_chunks')
      .select('id, document_id, chunk_index, content')
      .in('document_id', docIds)
      .order('chunk_index', { ascending: true })

    if (!allChunks?.length) {
      return NextResponse.json({ posts: [], hasMore: false })
    }

    if (!documentId) {
      // Sort: most recent document first, then by chunk_index
      const docOrder = new Map(docs.map((d, i) => [d.id, i]))
      allChunks.sort((a, b) => {
        const docDiff = (docOrder.get(a.document_id) ?? 0) - (docOrder.get(b.document_id) ?? 0)
        if (docDiff !== 0) return docDiff
        return a.chunk_index - b.chunk_index
      })
    }

    // Pick the chunk with the fewest posts that hasn't hit the cap yet
    const eligible = allChunks.filter((c) => (chunkPostCount.get(c.id) ?? 0) < MAX_POSTS_PER_CHUNK)
    const nextChunk = eligible.sort(
      (a, b) => (chunkPostCount.get(a.id) ?? 0) - (chunkPostCount.get(b.id) ?? 0)
    )[0]

    if (!nextChunk) {
      return NextResponse.json({ posts: [], hasMore: false })
    }

    // Resolve followed characters (needed for both author and comment assignment)
    const { data: followRows } = await supabase
      .from('character_follows')
      .select('character_slug')
      .eq('user_id', user.id)

    const followedCharacters = CHARACTERS.filter((c) =>
      followRows?.some((r) => r.character_slug === c.slug)
    )

    // Generate posts for this chunk
    const title = titleMap.get(nextChunk.document_id) ?? 'Documento'
    const generated = await generatePostsFromChunk(nextChunk.content, title, 2)

    // AI assigns author + comments contextually based on post content
    // Dynamic (ad-hoc) characters can appear as commenters even if not in the followed pool
    const characterAssignments = await assignCharactersToPosts(
      generated.map((p, i) => ({ id: String(i), content: p.content })),
      followedCharacters
    )

    // Save posts with AI-assigned character_slug as author
    const { data: savedPosts } = await supabase
      .from('posts')
      .insert(
        generated.map((p, i) => ({
          user_id: user.id,
          document_id: nextChunk.document_id,
          chunk_id: nextChunk.id,
          content: p.content,
          style_tags: p.styleTags,
          character_slug: characterAssignments[i]?.authorSlug ?? null,
          is_public: false,
        }))
      )
      .select(`
        *,
        profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
        documents!posts_document_id_fkey(id, title)
      `)

    // Check if more content can still be generated
    const updatedCount = (chunkPostCount.get(nextChunk.id) ?? 0) + generated.length
    const tempMap = new Map(chunkPostCount)
    tempMap.set(nextChunk.id, updatedCount)
    const hasMore = allChunks.some((c) => (tempMap.get(c.id) ?? 0) < MAX_POSTS_PER_CHUNK)

    const basePosts = savedPosts ?? []

    // Build comment map and persist all comments (including dynamic characters) to DB
    const characterCommentMap = new Map<string, Post['character_comments']>()
    try {
      const dbRows: {
        post_id: string
        character_slug: string
        text: string
        character_name?: string
        character_username?: string
        character_avatar_url?: string
        character_avatar_color?: string
      }[] = []

      basePosts.forEach((savedPost, i) => {
        const assignment = characterAssignments[i]
        if (!assignment) return

        if (assignment.comments.length > 0) {
          characterCommentMap.set(savedPost.id, assignment.comments)
        }

        for (const pc of assignment.persistableComments) {
          const row: typeof dbRows[number] = { post_id: savedPost.id, character_slug: pc.characterSlug, text: pc.text }
          if (pc.characterName)       row.character_name        = pc.characterName
          if (pc.characterUsername)   row.character_username    = pc.characterUsername
          if (pc.characterAvatarUrl)  row.character_avatar_url  = pc.characterAvatarUrl
          if (pc.characterAvatarColor) row.character_avatar_color = pc.characterAvatarColor
          dbRows.push(row)
        }
      })

      if (dbRows.length > 0) {
        await supabase.from('character_comments').insert(dbRows)
      }
    } catch {
      // Comments are non-critical — silently skip
    }

    const enrichedPosts: Post[] = basePosts.map((p) => ({
      ...p,
      is_owner: true,
      is_viewed: false,
      is_liked: false,
      is_saved: false,
      user_interaction: null,
      character_comments: characterCommentMap.get(p.id),
    }))

    return NextResponse.json({ posts: enrichedPosts, hasMore })
  } catch (error) {
    console.error('generate-next error:', error)
    return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 })
  }
}
