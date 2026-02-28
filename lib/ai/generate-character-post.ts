import OpenAI from 'openai'
import type { Character } from '@/lib/data/characters'

const client = new OpenAI()

export async function generateCharacterPost(
  character: Character,
  documentTitle: string,
  documentContent: string,
  userPrompt: string
): Promise<string> {
  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 300,
    messages: [
      {
        role: 'system',
        content: `Eres ${character.name}. Tu personalidad: "${character.bio}".

Escribe UN tweet (máximo 280 caracteres) respondiendo al usuario desde tu perspectiva y voz únicas sobre el contenido del documento que se te da.
Sé auténtico a tu personaje. No uses hashtags. Escribe en español.
Devuelve SOLO el texto del tweet, sin comillas ni explicaciones.`,
      },
      {
        role: 'user',
        content: `El usuario te dice: "${userPrompt}"

Documento: "${documentTitle}"
Contenido:
---
${documentContent.slice(0, 3000)}
---

Escribe tu tweet.`,
      },
    ],
  })

  return response.choices[0].message.content?.trim() ?? ''
}
