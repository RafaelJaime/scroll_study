import type { DocumentFormat } from '@/lib/supabase/types'

export async function parseDocument(
  buffer: Buffer,
  format: DocumentFormat
): Promise<string> {
  switch (format) {
    case 'pdf':
      return parsePdf(buffer)
    case 'docx':
      return parseDocx(buffer)
    case 'markdown':
    case 'text':
      return buffer.toString('utf-8')
    default:
      throw new Error(`Unsupported format: ${format}`)
  }
}

async function parsePdf(buffer: Buffer): Promise<string> {
  // Dynamic import to avoid edge runtime issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require('pdf-parse')
  const fn = pdfParse.default ?? pdfParse
  const data = await fn(buffer)
  return data.text
}

async function parseDocx(buffer: Buffer): Promise<string> {
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ buffer })
  return result.value
}

export function detectFormat(filename: string, mimeType?: string): DocumentFormat {
  const ext = filename.split('.').pop()?.toLowerCase()

  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf'
  if (
    ext === 'docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) return 'docx'
  if (ext === 'md' || ext === 'markdown') return 'markdown'
  return 'text'
}
