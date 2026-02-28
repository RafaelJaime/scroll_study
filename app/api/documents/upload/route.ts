import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { detectFormat, parseDocument } from '@/lib/documents/parser'
import { chunkText } from '@/lib/documents/chunker'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const pastedText = formData.get('text') as string | null
    const title = formData.get('title') as string

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    let rawText: string
    let format: ReturnType<typeof detectFormat>
    let fileUrl: string | null = null

    if (file) {
      const buffer = Buffer.from(await file.arrayBuffer())
      format = detectFormat(file.name, file.type)
      rawText = await parseDocument(buffer, format)

      // Upload to Supabase Storage
      const filePath = `${user.id}/${Date.now()}-${file.name}`
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, buffer, { contentType: file.type })

      if (!uploadError) {
        const { data: urlData } = supabase.storage
          .from('documents')
          .getPublicUrl(filePath)
        fileUrl = urlData.publicUrl
      }
    } else if (pastedText) {
      rawText = pastedText
      format = 'text'
    } else {
      return NextResponse.json({ error: 'No content provided' }, { status: 400 })
    }

    // Ensure profile exists (fallback if trigger didn't fire on signup)
    await supabase.from('profiles').upsert(
      {
        id: user.id,
        username: user.email?.split('@')[0] ?? user.id.slice(0, 8),
        display_name: user.user_metadata?.display_name ?? user.email?.split('@')[0] ?? null,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    )

    // Insert document
    const { data: document, error: docError } = await supabase
      .from('documents')
      .insert({
        user_id: user.id,
        title,
        format,
        raw_text: rawText,
        file_url: fileUrl,
        processing_status: 'processing',
      })
      .select()
      .single()

    if (docError || !document) {
      console.error('Document insert error:', docError)
      return NextResponse.json(
        { error: docError?.message ?? 'Failed to save document' },
        { status: 500 }
      )
    }

    // Chunk document in background (fire and forget)
    processDocument(document.id, rawText, supabase).catch(async (err) => {
      console.error('Processing error:', err)
      await supabase
        .from('documents')
        .update({ processing_status: 'error', processing_error: err.message })
        .eq('id', document.id)
    })

    return NextResponse.json({ document }, { status: 201 })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function processDocument(
  documentId: string,
  rawText: string,
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const chunks = chunkText(rawText)

  // Save chunks
  const chunkInserts = chunks.map((chunk) => ({
    document_id: documentId,
    chunk_index: chunk.index,
    content: chunk.content,
    token_count: chunk.tokenCount,
  }))

  const { data: savedChunks, error: chunksError } = await supabase
    .from('document_chunks')
    .insert(chunkInserts)
    .select()

  if (chunksError || !savedChunks) {
    console.error('Chunks insert error:', chunksError)
    throw new Error(`Failed to save chunks: ${chunksError?.message ?? 'unknown'}`)
  }

  // Mark document as done (posts will be generated lazily on scroll)
  await supabase
    .from('documents')
    .update({ chunk_count: chunks.length, processing_status: 'done' })
    .eq('id', documentId)
}
