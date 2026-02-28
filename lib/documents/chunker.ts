const CHUNK_TARGET_TOKENS = 500
const CHARS_PER_TOKEN = 4 // rough approximation

export interface Chunk {
  index: number
  content: string
  tokenCount: number
}

export function chunkText(text: string): Chunk[] {
  // Normalize whitespace
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  // Split on double newlines (paragraphs) first
  const paragraphs = normalized.split(/\n\n+/).filter((p) => p.trim().length > 10)

  const chunks: Chunk[] = []
  let currentChunk = ''
  let chunkIndex = 0

  for (const paragraph of paragraphs) {
    const estimatedTokens = (currentChunk + paragraph).length / CHARS_PER_TOKEN

    if (estimatedTokens > CHUNK_TARGET_TOKENS && currentChunk.length > 0) {
      // Save current chunk and start a new one
      chunks.push({
        index: chunkIndex++,
        content: currentChunk.trim(),
        tokenCount: Math.round(currentChunk.length / CHARS_PER_TOKEN),
      })
      currentChunk = paragraph + '\n\n'
    } else {
      currentChunk += paragraph + '\n\n'
    }
  }

  // Push the last chunk
  if (currentChunk.trim().length > 0) {
    chunks.push({
      index: chunkIndex,
      content: currentChunk.trim(),
      tokenCount: Math.round(currentChunk.length / CHARS_PER_TOKEN),
    })
  }

  return chunks
}
