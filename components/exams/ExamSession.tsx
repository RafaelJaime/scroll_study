'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { clsx } from 'clsx'
import { Loader2, CheckCircle2, XCircle, GraduationCap } from 'lucide-react'
import type { ExamQuestion } from '@/lib/supabase/types'
import Link from 'next/link'

interface ExamSessionProps {
  documentId: string
  documentTitle: string
  processingStatus: string
}

type Phase = 'idle' | 'loading' | 'active' | 'results'

interface Result {
  questionId: string
  answer: string
  isCorrect: boolean
  correctAnswer: string
  explanation: string | null
}

export default function ExamSession({ documentId, documentTitle, processingStatus }: ExamSessionProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [results, setResults] = useState<Result[]>([])
  const [score, setScore] = useState(0)
  const [total, setTotal] = useState(0)

  async function startExam() {
    setPhase('loading')
    const res = await fetch('/api/exams/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId }),
    })

    if (!res.ok) {
      setPhase('idle')
      return
    }

    const data = await res.json()
    setQuestions(data.questions)
    setCurrent(0)
    setAnswers({})
    setPhase('active')
  }

  async function submitExam() {
    setPhase('loading')
    const answerArray = questions.map((q) => ({
      questionId: q.id,
      answer: answers[q.id] ?? '',
    }))

    const res = await fetch('/api/exams/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, answers: answerArray }),
    })

    const data = await res.json()
    setResults(data.results)
    setScore(data.score)
    setTotal(data.total)
    setPhase('results')
  }

  if (processingStatus !== 'done') {
    return (
      <div className="py-16 text-center text-zinc-500">
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-sky-400" />
        <p>El documento aún se está procesando. Vuelve en unos momentos.</p>
      </div>
    )
  }

  if (phase === 'idle') {
    return (
      <div className="text-center py-12 space-y-4">
        <GraduationCap className="h-14 w-14 text-sky-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">¿Listo para el examen?</h2>
        <p className="text-zinc-500 text-sm max-w-xs mx-auto">
          Se generarán preguntas sobre <span className="text-zinc-300">{documentTitle}</span>.
          Las preguntas se crean con IA a partir del contenido.
        </p>
        <Button
          onClick={startExam}
          className="bg-sky-500 hover:bg-sky-400 text-white rounded-full font-bold h-11 px-8"
        >
          Empezar examen
        </Button>
      </div>
    )
  }

  if (phase === 'loading') {
    return (
      <div className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-sky-400" />
        <p className="text-zinc-400">Preparando preguntas...</p>
      </div>
    )
  }

  if (phase === 'results') {
    const pct = total > 0 ? Math.round((score / total) * 100) : 0
    const passing = pct >= 60

    return (
      <div className="space-y-6">
        {/* Score summary */}
        <div className="text-center py-8 space-y-3">
          <div className={clsx('text-6xl font-black', passing ? 'text-green-400' : 'text-red-400')}>
            {pct}%
          </div>
          <p className="text-zinc-400">{score} de {total} correctas</p>
          <Progress
            value={pct}
            className={clsx('h-3 mx-8', passing ? '[&>div]:bg-green-500' : '[&>div]:bg-red-500')}
          />
          <p className={clsx('text-sm font-medium', passing ? 'text-green-400' : 'text-yellow-400')}>
            {pct >= 80 ? '¡Excelente!' : pct >= 60 ? 'Bien, sigue estudiando' : 'Necesitas repasar más'}
          </p>
        </div>

        {/* Detailed results */}
        <div className="space-y-4">
          {results.map((result, i) => {
            const q = questions.find((q) => q.id === result.questionId)
            return (
              <div
                key={result.questionId}
                className={clsx(
                  'border rounded-xl p-4 space-y-3',
                  result.isCorrect ? 'border-green-800 bg-green-900/20' : 'border-red-800 bg-red-900/20'
                )}
              >
                <div className="flex items-start gap-2">
                  {result.isCorrect
                    ? <CheckCircle2 className="h-5 w-5 text-green-400 shrink-0 mt-0.5" />
                    : <XCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  }
                  <p className="text-white text-sm font-medium">
                    {i + 1}. {q?.question}
                  </p>
                </div>

                {q?.options && (
                  <div className="space-y-1 ml-7">
                    {q.options.map((opt) => (
                      <div
                        key={opt.label}
                        className={clsx(
                          'text-xs px-3 py-1.5 rounded-lg',
                          opt.label === result.correctAnswer
                            ? 'bg-green-800/50 text-green-300'
                            : opt.label === result.answer && !result.isCorrect
                            ? 'bg-red-800/50 text-red-300'
                            : 'text-zinc-500'
                        )}
                      >
                        <span className="font-semibold">{opt.label})</span> {opt.text}
                      </div>
                    ))}
                  </div>
                )}

                {result.explanation && (
                  <p className="text-xs text-zinc-500 ml-7 italic">{result.explanation}</p>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex gap-3 pt-2">
          <Button
            onClick={startExam}
            variant="outline"
            className="flex-1 border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
          >
            Repetir examen
          </Button>
          <Link href="/exams" className="flex-1">
            <Button className="w-full bg-sky-500 hover:bg-sky-400 text-white rounded-full">
              Volver a exámenes
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  // Active exam
  const question = questions[current]
  const progress = ((current + 1) / questions.length) * 100

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm text-zinc-500">
          <span>Pregunta {current + 1} de {questions.length}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <Progress value={progress} className="h-2 bg-zinc-800 [&>div]:bg-sky-500" />
      </div>

      {/* Question */}
      <div className="space-y-4">
        <p className="text-white text-lg font-medium leading-relaxed">{question.question}</p>

        <div className="space-y-2">
          {question.options.map((opt) => {
            const selected = answers[question.id] === opt.label
            return (
              <button
                key={opt.label}
                onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: opt.label }))}
                className={clsx(
                  'w-full text-left px-4 py-3 rounded-xl border transition-colors text-sm',
                  selected
                    ? 'border-sky-500 bg-sky-500/10 text-white'
                    : 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-white hover:bg-zinc-800/50'
                )}
              >
                <span className="font-semibold mr-2">{opt.label})</span>
                {opt.text}
              </button>
            )
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        {current > 0 && (
          <Button
            onClick={() => setCurrent((c) => c - 1)}
            variant="outline"
            className="border-zinc-700 text-white hover:bg-zinc-800 rounded-full"
          >
            Anterior
          </Button>
        )}

        {current < questions.length - 1 ? (
          <Button
            onClick={() => setCurrent((c) => c + 1)}
            disabled={!answers[question.id]}
            className="flex-1 bg-sky-500 hover:bg-sky-400 text-white rounded-full font-bold"
          >
            Siguiente
          </Button>
        ) : (
          <Button
            onClick={submitExam}
            disabled={Object.keys(answers).length < questions.length}
            className="flex-1 bg-green-600 hover:bg-green-500 text-white rounded-full font-bold"
          >
            Finalizar examen
          </Button>
        )}
      </div>
    </div>
  )
}
