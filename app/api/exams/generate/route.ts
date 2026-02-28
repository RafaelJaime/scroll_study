import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateExamQuestions } from '@/lib/ai/generate-exam'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { documentId } = await request.json()

  if (!documentId) {
    return NextResponse.json({ error: 'documentId required' }, { status: 400 })
  }

  // Verify user owns document
  const { data: document } = await supabase
    .from('documents')
    .select('id, title, processing_status')
    .eq('id', documentId)
    .eq('user_id', user.id)
    .single()

  if (!document) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 })
  }

  if (document.processing_status !== 'done') {
    return NextResponse.json({ error: 'Document still processing' }, { status: 400 })
  }

  // Get chunks for this document
  const { data: chunks } = await supabase
    .from('document_chunks')
    .select('id, content')
    .eq('document_id', documentId)
    .order('chunk_index')

  if (!chunks || chunks.length === 0) {
    return NextResponse.json({ error: 'No chunks found' }, { status: 400 })
  }

  // Check if questions already exist
  const { count } = await supabase
    .from('exam_questions')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId)

  if (count && count > 0) {
    // Return existing questions
    const { data: existing } = await supabase
      .from('exam_questions')
      .select('*')
      .eq('document_id', documentId)
    return NextResponse.json({ questions: existing })
  }

  // Generate questions from chunks (sample up to 5 chunks)
  const sampledChunks = chunks.sort(() => Math.random() - 0.5).slice(0, 5)
  const allQuestions: ReturnType<typeof generateExamQuestions> extends Promise<infer T> ? T : never[] = []

  for (const chunk of sampledChunks) {
    const generated = await generateExamQuestions(chunk.content, document.title, 3)

    const inserts = generated.map((q) => ({
      document_id: documentId,
      chunk_id: chunk.id,
      question: q.question,
      options: q.options,
      correct_answer: q.correctAnswer,
      explanation: q.explanation,
    }))

    const { data: saved } = await supabase
      .from('exam_questions')
      .insert(inserts)
      .select()

    if (saved) allQuestions.push(...saved as never[])
  }

  return NextResponse.json({ questions: allQuestions })
}
