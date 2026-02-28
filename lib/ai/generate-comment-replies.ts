import OpenAI from 'openai'
import type { Character } from '@/lib/data/characters'
import type { CharacterComment } from '@/lib/supabase/types'

const client = new OpenAI()

export interface CommentReplyResult {
  comments: CharacterComment[]
  existingCharacterComments: { characterSlug: string; text: string }[]
}

/**
 * AUTO MODE: AI decides which followed characters (0-2) would reply to the comment.
 */
export async function generateCommentReplies(
  postContent: string,
  commentContent: string,
  availableCharacters: Character[]
): Promise<CommentReplyResult> {
  const charactersBlock =
    availableCharacters.length > 0
      ? availableCharacters
          .map((c) => `- slug:"${c.slug}" | ${c.name} (@${c.username}) ${c.emoji} | ${c.bio}`)
          .join('\n')
      : '(ninguno disponible)'

  const systemPrompt = `Eres el director de contenido de una red social educativa donde personajes famosos comentan en conversaciones de estudio.

Un usuario ha escrito un comentario en un post. Decides si algún personaje famoso respondería a ese comentario.

Genera entre 0 y 2 respuestas de personajes. Solo genera respuestas si añaden valor genuino y específico.
Las respuestas deben reaccionar directamente al comentario del usuario, no al post original.
Longitud máxima por respuesta: 120 caracteres.
Idioma: español.

Puedes usar personajes de la lista disponible O inventar personajes relevantes para el tema.
Para personajes inventados, proporciona: name, username (sin espacios, minúsculas, guión bajo permitido), emoji.

Responde ÚNICAMENTE con JSON válido:
{
  "replies": [
    {
      "type": "existing",
      "characterSlug": "batman",
      "text": "..."
    },
    {
      "type": "dynamic",
      "name": "...",
      "username": "...",
      "emoji": "...",
      "text": "..."
    }
  ]
}`

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 400,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Personajes disponibles:\n${charactersBlock}\n\n---\n\nPost original:\n${postContent}\n\n---\n\nComentario del usuario:\n${commentContent}`,
        },
      ],
    })

    return parseReplies(response.choices[0].message.content ?? '', availableCharacters)
  } catch {
    return { comments: [], existingCharacterComments: [] }
  }
}

/**
 * FORCED MODE: each explicitly mentioned character MUST reply.
 * Their response uses the post content as context and directly addresses
 * what the user said to them.
 */
export async function generateForcedCharacterReplies(
  postContent: string,
  userMessage: string,
  forcedCharacters: Character[]
): Promise<CommentReplyResult> {
  if (forcedCharacters.length === 0) return { comments: [], existingCharacterComments: [] }

  const charactersBlock = forcedCharacters
    .map((c) => `- slug:"${c.slug}" | ${c.name} (@${c.username}) ${c.emoji}\n  Bio: ${c.bio}\n  Voz: ${c.prompt}`)
    .join('\n\n')

  const systemPrompt = `Eres el director de contenido de una red social educativa.

Un usuario ha mencionado directamente a uno o más personajes en un comentario. CADA personaje mencionado debe responder obligatoriamente.

Reglas:
- Responde estrictamente en la voz y personalidad del personaje (su bio y prompt lo definen).
- La respuesta debe ser relevante al POST ORIGINAL (no te desvíes del tema educativo del post).
- Responde directamente a lo que el usuario te pregunta o dice.
- Máximo 140 caracteres por respuesta.
- Idioma: español.
- No rompas el personaje bajo ninguna circunstancia.

Responde ÚNICAMENTE con JSON válido:
{
  "replies": [
    {
      "type": "existing",
      "characterSlug": "...",
      "text": "..."
    }
  ]
}`

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 500,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Personajes que DEBEN responder:\n${charactersBlock}\n\n---\n\nPost original (contexto del tema):\n${postContent}\n\n---\n\nMensaje del usuario dirigido a los personajes:\n${userMessage}`,
        },
      ],
    })

    return parseReplies(response.choices[0].message.content ?? '', forcedCharacters)
  } catch {
    return { comments: [], existingCharacterComments: [] }
  }
}

// ─── Shared parser ────────────────────────────────────────────────────────────

function parseReplies(
  raw: string,
  availableCharacters: Character[]
): CommentReplyResult {
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return { comments: [], existingCharacterComments: [] }

  const parsed = JSON.parse(jsonMatch[0])
  const comments: CharacterComment[] = []
  const existingCharacterComments: { characterSlug: string; text: string }[] = []

  for (const reply of parsed.replies ?? []) {
    if (!reply.text) continue

    if (reply.type === 'existing') {
      const char = availableCharacters.find((c) => c.slug === reply.characterSlug)
      if (!char) continue

      comments.push({
        characterSlug: char.slug,
        characterName: char.name,
        characterUsername: char.username,
        characterAvatarUrl: char.avatarUrl,
        characterAvatarColor: char.avatarColor,
        text: reply.text,
      })
      existingCharacterComments.push({ characterSlug: char.slug, text: reply.text })
    } else if (reply.type === 'dynamic') {
      if (!reply.name || !reply.username) continue
      const username: string = reply.username
      const avatarUrl = `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(username)}&backgroundColor=27272a`

      comments.push({
        characterSlug: `dynamic:${username}`,
        characterName: reply.name,
        characterUsername: username,
        characterAvatarUrl: avatarUrl,
        characterAvatarColor: 'bg-zinc-700',
        text: reply.text,
      })
      // Dynamic characters are NOT persisted
    }
  }

  return { comments, existingCharacterComments }
}
