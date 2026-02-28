import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface SubmitBody {
  documentId: string
  answers: { questionId: string; answer: string }[]
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { documentId, answers }: SubmitBody = await request.json()

  if (!documentId || !answers?.length) {
    return NextResponse.json({ error: 'documentId and answers required' }, { status: 400 })
  }

  // Get correct answers for the questions
  const questionIds = answers.map((a) => a.questionId)
  const { data: questions } = await supabase
    .from('exam_questions')
    .select('id, correct_answer, explanation')
    .in('id', questionIds)

  if (!questions) {
    return NextResponse.json({ error: 'Questions not found' }, { status: 404 })
  }

  const correctMap = new Map(questions.map((q) => [q.id, q.correct_answer]))

  // Score answers
  const scoredAnswers = answers.map((a) => ({
    questionId: a.questionId,
    answer: a.answer,
    isCorrect: correctMap.get(a.questionId) === a.answer,
  }))

  const score = scoredAnswers.filter((a) => a.isCorrect).length
  const total = answers.length

  // Create exam session
  const { data: session, error: sessionError } = await supabase
    .from('exam_sessions')
    .insert({
      user_id: user.id,
      document_id: documentId,
      score,
      total,
      completed_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (sessionError || !session) {
    return NextResponse.json({ error: 'Failed to save session' }, { status: 500 })
  }

  // Save individual answers
  const answerInserts = scoredAnswers.map((a) => ({
    session_id: session.id,
    question_id: a.questionId,
    answer: a.answer,
    is_correct: a.isCorrect,
  }))

  await supabase.from('exam_answers').insert(answerInserts)

  // Build results with explanations
  const results = scoredAnswers.map((a) => {
    const q = questions.find((q) => q.id === a.questionId)
    return {
      ...a,
      correctAnswer: q?.correct_answer,
      explanation: q?.explanation,
    }
  })

  return NextResponse.json({ session, score, total, percentage: Math.round((score / total) * 100), results })
}
