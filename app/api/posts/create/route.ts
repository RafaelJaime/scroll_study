import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateCharacterPost } from '@/lib/ai/generate-character-post'
import { assignCharactersToPosts } from '@/lib/ai/assign-characters'
import { CHARACTERS } from '@/lib/data/characters'
import type { Post } from '@/lib/supabase/types'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { content, mentionedCharacters = [], referencedDocumentIds = [] } = body

  if (!content || typeof content !== 'string') {
    return NextResponse.json({ error: 'Content is required' }, { status: 400 })
  }

  const trimmed = content.trim()
  if (trimmed.length === 0) {
    return NextResponse.json({ error: 'Content cannot be empty' }, { status: 400 })
  }
  if (trimmed.length > 500) {
    return NextResponse.json({ error: 'Content too long (max 500 characters)' }, { status: 400 })
  }

  // Save the user's post
  const { data: post, error } = await supabase
    .from('posts')
    .insert({
      user_id: user.id,
      document_id: null,
      chunk_id: null,
      content: trimmed,
      style_tags: [],
      post_type: 'user_note',
      mentioned_characters: mentionedCharacters,
      referenced_document_ids: referencedDocumentIds,
      is_public: false,
    })
    .select(`
      *,
      profiles!posts_user_id_fkey(id, username, display_name, avatar_url)
    `)
    .single()

  if (error) {
    console.error('[create] User post insert error:', JSON.stringify(error, null, 2))
    return NextResponse.json({ error: error.message, details: error }, { status: 500 })
  }

  // Auto-generate character comments on the new post
  let postCharacterComments: Post['character_comments'] = []
  try {
    const { data: followRows } = await supabase
      .from('character_follows')
      .select('character_slug')
      .eq('user_id', user.id)

    const followedCharacters = CHARACTERS.filter((c) =>
      followRows?.some((r) => r.character_slug === c.slug)
    )

    const assignments = await assignCharactersToPosts(
      [{ id: post.id, content: trimmed }],
      followedCharacters
    )

    const assignment = assignments[0]
    if (assignment && assignment.comments.length > 0) {
      postCharacterComments = assignment.comments

      // Persist existing-character comments to DB
      const dbRows = assignment.existingCharacterComments.map((ec) => ({
        post_id: post.id,
        character_slug: ec.characterSlug,
        text: ec.text,
      }))
      if (dbRows.length > 0) {
        await supabase.from('character_comments').insert(dbRows)
      }
    }
  } catch (err) {
    console.error('[create] Character comment generation failed:', err)
    // Non-critical — continue without comments
  }

  const userPost: Post = {
    ...post,
    is_owner: true,
    is_liked: false,
    is_saved: false,
    is_viewed: false,
    character_comments: postCharacterComments,
    user_comments: [],
    comment_count: 0,
  }

  // Generate character response posts when characters are mentioned AND documents referenced
  const generatedPosts: Post[] = []

  if (mentionedCharacters.length > 0 && referencedDocumentIds.length > 0) {
    try {
      // Fetch document metadata
      const { data: docs } = await supabase
        .from('documents')
        .select('id, title')
        .in('id', referencedDocumentIds)

      const docTitleMap = new Map(docs?.map((d) => [d.id, d.title]) ?? [])

      // Fetch chunks (first few per document for context)
      const { data: chunks } = await supabase
        .from('document_chunks')
        .select('document_id, chunk_index, content')
        .in('document_id', referencedDocumentIds)
        .order('chunk_index', { ascending: true })
        .limit(6)

      // Combine chunk content per document
      const docContentMap = new Map<string, string>()
      chunks?.forEach((c) => {
        docContentMap.set(c.document_id, (docContentMap.get(c.document_id) ?? '') + '\n' + c.content)
      })

      const docId = referencedDocumentIds[0]
      const docContent = docContentMap.get(docId) ?? ''
      const docTitle = docTitleMap.get(docId) ?? 'Documento'

      // Generate a post for each mentioned character
      for (const slug of mentionedCharacters) {
        const character = CHARACTERS.find((c) => c.slug === slug)
        if (!character || !docContent) continue

        const generatedContent = await generateCharacterPost(character, docTitle, docContent, trimmed)
        if (!generatedContent) continue

        const { data: charPost, error: charError } = await supabase
          .from('posts')
          .insert({
            user_id: user.id,
            document_id: docId,
            chunk_id: null,
            content: generatedContent,
            style_tags: [],
            post_type: 'ai_generated',
            character_slug: slug,
            is_public: false,
          })
          .select(`
            *,
            profiles!posts_user_id_fkey(id, username, display_name, avatar_url),
            documents!posts_document_id_fkey(id, title)
          `)
          .single()

        if (charPost && !charError) {
          generatedPosts.push({
            ...charPost,
            is_owner: true,
            is_liked: false,
            is_saved: false,
            is_viewed: false,
            character_comments: [],
            user_comments: [],
            comment_count: 0,
          })
        }
      }
    } catch (err) {
      console.error('[create] Character response generation failed:', err)
      // Non-critical — return user post even if generation fails
    }
  }

  return NextResponse.json({ post: userPost, generatedPosts })
}
