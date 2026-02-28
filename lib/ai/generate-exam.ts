import OpenAI from 'openai'

const client = new OpenAI()

export interface GeneratedQuestion {
  question: string
  options: { label: string; text: string }[]
  correctAnswer: string
  explanation: string
}

const SYSTEM_PROMPT = `Eres un experto en crear preguntas de examen a partir de material de estudio.
Crea preguntas de opción múltiple (4 opciones: a, b, c, d) que evalúen la comprensión real del contenido.

Reglas:
- Las preguntas deben ser claras y específicas
- Las opciones incorrectas deben ser plausibles pero claramente incorrectas para quien conoce el tema
- Incluye una explicación breve de por qué la respuesta correcta es correcta
- Varía el nivel de dificultad
- Escribe en español

Devuelve SIEMPRE un JSON con este formato exacto:
{
  "questions": [
    {
      "question": "texto de la pregunta",
      "options": [
        {"label": "a", "text": "opción a"},
        {"label": "b", "text": "opción b"},
        {"label": "c", "text": "opción c"},
        {"label": "d", "text": "opción d"}
      ],
      "correct_answer": "a",
      "explanation": "explicación breve"
    }
  ]
}`

export async function generateExamQuestions(
  chunkContent: string,
  documentTitle: string,
  questionsCount = 5
): Promise<GeneratedQuestion[]> {
  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 2048,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Genera ${questionsCount} preguntas de examen basadas en este fragmento del documento "${documentTitle}":

---
${chunkContent}
---`,
      },
    ],
  })

  const text = response.choices[0].message.content ?? ''

  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('No valid JSON in AI response')

  const parsed = JSON.parse(jsonMatch[0])

  return parsed.questions.map((q: {
    question: string
    options: { label: string; text: string }[]
    correct_answer: string
    explanation: string
  }) => ({
    question: q.question,
    options: q.options,
    correctAnswer: q.correct_answer,
    explanation: q.explanation,
  }))
}
