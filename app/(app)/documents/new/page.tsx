import DocumentUploader from '@/components/documents/DocumentUploader'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function NewDocumentPage() {
  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/documents" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold text-white">Subir documento</h1>
      </div>

      <div className="p-6">
        <p className="text-zinc-500 text-sm mb-6">
          Sube tu material de estudio y la IA generará posts educativos que aparecerán en tu feed.
          Soportamos PDF, Word, Markdown y texto plano.
        </p>
        <DocumentUploader />
      </div>
    </div>
  )
}
