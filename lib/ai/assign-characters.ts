import OpenAI from 'openai'
import type { Character } from '@/lib/data/characters'
import type { CharacterComment } from '@/lib/supabase/types'

const client = new OpenAI()

export interface PersistableComment {
  characterSlug: string
  text: string
  /** Populated only for dynamic (non-catalogue) characters */
  characterName?: string
  characterUsername?: string
  characterAvatarUrl?: string
  characterAvatarColor?: string
}

export interface PostAssignment {
  postId: string
  /** Slug of an existing followed character, or null (real user profile shown) */
  authorSlug: string | null
  /** All comments to display on the post (existing + dynamic) */
  comments: CharacterComment[]
  /** All comments to persist — includes both catalogue and dynamic characters */
  persistableComments: PersistableComment[]
}

/**
 * Given a set of posts and available characters, the AI decides:
 * 1. Which followed character would most naturally have written each post (or none).
 * 2. Which characters (from the pool or invented ad-hoc) would comment.
 *
 * Dynamic characters are now persisted to the DB with their metadata so they
 * survive across feed reloads.
 */
export async function assignCharactersToPosts(
  posts: { id: string; content: string }[],
  availableCharacters: Character[]
): Promise<PostAssignment[]> {
  if (!posts.length) return []

  const charactersBlock = availableCharacters.length > 0
    ? availableCharacters
        .map((c) => `- slug:"${c.slug}" | ${c.name} (@${c.username}) ${c.emoji} | ${c.bio}`)
        .join('\n')
    : '(ninguno disponible)'

  const postsBlock = posts
    .map((p, i) => `Post ${i + 1}:\n${p.content}`)
    .join('\n\n---\n\n')

  const systemPrompt = `Eres el director de contenido de una red social educativa donde personajes famosos publican y comentan posts de estudio.

Para cada post debes decidir:

1. AUTOR (authorSlug):
   - Elige el personaje de la lista disponible cuya personalidad, área de conocimiento o estilo encaje mejor con el contenido del post.
   - Si ninguno encaja de forma natural, devuelve null (el usuario real lo publica).
   - Solo puedes elegir slugs de la lista disponible, o null.

2. COMENTARIOS (comments) — entre 2 y 4 por post:
   - SIEMPRE genera al menos 2 comentarios por post, idealmente 3-4.
   - Los comentarios deben reaccionar a ideas concretas del post, no ser genéricos.
   - PRIORIZA inventar personajes directamente relacionados con el tema del post:
     * Si el post trata de Indiana Jones → crea George Lucas, Harrison Ford, Indiana Jones.
     * Si trata de Einstein → crea Niels Bohr, Marie Curie, Max Planck.
     * Si trata de la Revolución Francesa → crea Robespierre, Marie Antoinette, Napoleón.
     * Usa personajes históricos, científicos, artistas, directores, actores, etc. que sean CANÓNICAMENTE relevantes al tema.
   - Después de los personajes temáticos, puedes añadir uno de la lista disponible si encaja.
   - El comentarista NO puede ser el mismo que el autor del post.
   - Los comentarios deben mostrar perspectivas distintas y crear conversación: acuerdo, desacuerdo, matiz, anécdota personal del personaje.
   - Para personajes inventados, proporciona: name, username (sin espacios, en minúsculas, guión bajo permitido), emoji relevante.
   - Longitud máxima de cada comentario: 140 caracteres.

Responde ÚNICAMENTE con JSON válido en este formato:
{
  "assignments": [
    {
      "postIndex": 1,
      "authorSlug": "batman" | null,
      "comments": [
        {
          "type": "existing",
          "characterSlug": "sherlock_holmes",
          "text": "..."
        },
        {
          "type": "dynamic",
          "name": "George Lucas",
          "username": "george_lucas",
          "emoji": "🎬",
          "text": "..."
        }
      ]
    }
  ]
}`

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1200,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Personajes disponibles:\n${charactersBlock}\n\n---\n\nPosts:\n\n${postsBlock}`,
        },
      ],
    })

    const raw = response.choices[0].message.content ?? ''
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return posts.map((p) => emptyAssignment(p.id))

    const parsed = JSON.parse(jsonMatch[0])
    const assignments: PostAssignment[] = []

    for (const post of posts) {
      const postIndex = posts.indexOf(post) + 1
      const item = (parsed.assignments ?? []).find(
        (a: { postIndex: number }) => a.postIndex === postIndex
      )

      if (!item) {
        assignments.push(emptyAssignment(post.id))
        continue
      }

      // Validate authorSlug is from the available pool
      const authorSlug =
        item.authorSlug && availableCharacters.some((c) => c.slug === item.authorSlug)
          ? item.authorSlug
          : null

      const comments: CharacterComment[] = []
      const persistableComments: PersistableComment[] = []

      for (const comment of item.comments ?? []) {
        if (!comment.text) continue

        if (comment.type === 'existing') {
          const char = availableCharacters.find(
            (c) => c.slug === comment.characterSlug && c.slug !== authorSlug
          )
          if (!char) continue

          comments.push({
            characterSlug: char.slug,
            characterName: char.name,
            characterUsername: char.username,
            characterAvatarUrl: char.avatarUrl,
            characterAvatarColor: char.avatarColor,
            text: comment.text,
          })
          persistableComments.push({ characterSlug: char.slug, text: comment.text })

        } else if (comment.type === 'dynamic') {
          if (!comment.name || !comment.username) continue
          const username: string = comment.username
          const avatarUrl = `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(username)}&backgroundColor=27272a`

          comments.push({
            characterSlug: `dynamic:${username}`,
            characterName: comment.name,
            characterUsername: username,
            characterAvatarUrl: avatarUrl,
            characterAvatarColor: 'bg-zinc-700',
            text: comment.text,
          })
          // Dynamic characters are now persisted with their full metadata
          persistableComments.push({
            characterSlug: `dynamic:${username}`,
            text: comment.text,
            characterName: comment.name,
            characterUsername: username,
            characterAvatarUrl: avatarUrl,
            characterAvatarColor: 'bg-zinc-700',
          })
        }
      }

      assignments.push({ postId: post.id, authorSlug, comments, persistableComments })
    }

    return assignments
  } catch {
    return posts.map((p) => emptyAssignment(p.id))
  }
}

function emptyAssignment(postId: string): PostAssignment {
  return { postId, authorSlug: null, comments: [], persistableComments: [] }
}
