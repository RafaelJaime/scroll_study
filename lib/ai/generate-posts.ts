import OpenAI from 'openai'

const client = new OpenAI()

export interface GeneratedPost {
  content: string
  styleTags: string[]
}

/**
 * Multi-dimensional tag taxonomy.
 * Each post receives one tag per dimension (format: "dim:value"),
 * allowing the algorithm to learn preferences independently per axis.
 *
 * estilo:      HOW the concept is expressed
 * tono:        emotional register
 * complejidad: cognitive difficulty level
 * formato:     structural shape of the post
 */
export const TAG_TAXONOMY = {
  estilo: [
    'analogia',           // explains via comparison to something familiar
    'esquema',            // structured breakdown / bullet points
    'narrativo',          // mini-story or example scenario
    'dato-clave',         // single key fact, no filler
    'simplificado',       // maximum plain language
    'tecnico',            // precise academic vocabulary
    'pregunta-retorica',  // opens with a provocative question
    'formal',             // neutral academic tone
  ],
  tono: [
    'serio',
    'humoristico',
    'empatico',
    'sorprendente',
    'desafiante',         // challenges the reader's assumptions
  ],
  complejidad: ['basico', 'intermedio', 'avanzado'],
  formato: ['lista', 'parrafo', 'pregunta', 'comparacion', 'definicion'],
} as const

const SYSTEM_PROMPT = `Eres un experto en transformar material de estudio en publicaciones atractivas para una red social educativa.
Tu objetivo es crear posts cortos (máximo 280 caracteres) que enseñen conceptos DISTINTOS del fragmento.

Reglas CRÍTICAS:
- CADA post debe enseñar un concepto, dato o idea DIFERENTE del fragmento. Nunca repitas la misma idea con otras palabras.
- Antes de generar los posts, identifica los N conceptos/datos más relevantes del fragmento (uno por post).
- Si el fragmento tiene pocos conceptos distintos, profundiza: causas, consecuencias, ejemplos, excepciones, contexto histórico, aplicaciones prácticas.
- Cada post debe ser autónomo y comprensible sin contexto adicional
- No uses hashtags
- Usa emojis solo si añaden claridad real (máximo 1 por post)
- El contenido debe ser fiel al original, no inventar información
- Escribe en español

Taxonomía de etiquetas — pon EXACTAMENTE UNA por dimensión con este formato "dim:valor":
- estilo: analogia | esquema | narrativo | dato-clave | simplificado | tecnico | pregunta-retorica | formal
- tono: serio | humoristico | empatico | sorprendente | desafiante
- complejidad: basico | intermedio | avanzado
- formato: lista | parrafo | pregunta | comparacion | definicion

Devuelve SIEMPRE un JSON válido con este formato exacto:
{
  "posts": [
    {
      "concept": "breve descripción del concepto específico que cubre este post",
      "content": "texto del post aquí",
      "style_tags": ["estilo:analogia", "tono:empatico", "complejidad:basico", "formato:parrafo"]
    }
  ]
}`

export async function generatePostsFromChunk(
  chunkContent: string,
  documentTitle: string,
  postsCount = 3
): Promise<GeneratedPost[]> {
  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1500,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Genera ${postsCount} posts educativos sobre "${documentTitle}". CADA post debe cubrir un concepto o dato DIFERENTE del fragmento — no repitas la idea principal en todos.

Pasos:
1. Identifica ${postsCount} conceptos/datos distintos presentes en el fragmento.
2. Genera un post por concepto, variando también estilo y complejidad.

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

  return parsed.posts.map((p: { content: string; style_tags: string[]; concept?: string }) => ({
    content: p.content,
    styleTags: p.style_tags,
  }))
}
