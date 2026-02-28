'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import { clsx } from 'clsx'

const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]
const ACCEPTED_EXTENSIONS = '.pdf,.docx,.txt,.md'

export default function DocumentUploader() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [pastedText, setPastedText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)

  function handleFileSelect(selected: File | null) {
    if (!selected) return
    setFile(selected)
    if (!title) {
      setTitle(selected.name.replace(/\.[^/.]+$/, ''))
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) handleFileSelect(dropped)
  }

  async function handleSubmit(mode: 'file' | 'text') {
    if (!title.trim()) {
      toast.error('El título es obligatorio')
      return
    }

    if (mode === 'file' && !file) {
      toast.error('Selecciona un archivo')
      return
    }

    if (mode === 'text' && !pastedText.trim()) {
      toast.error('Pega el texto del documento')
      return
    }

    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('title', title)

      if (mode === 'file' && file) {
        formData.append('file', file)
      } else {
        formData.append('text', pastedText)
      }

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Error al subir')
      }

      const { document } = await res.json()
      toast.success('¡Documento subido! El contenido se generará al hacer scroll.')
      router.push(`/documents/${document.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al subir el documento')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Title */}
      <div className="space-y-2">
        <Label htmlFor="title" className="text-zinc-300">Título del documento</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej: Apuntes de Economía - Tema 3"
          className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500"
        />
      </div>

      {/* Content source */}
      <Tabs defaultValue="file" className="w-full">
        <TabsList className="bg-zinc-800 border border-zinc-700 w-full">
          <TabsTrigger value="file" className="flex-1 data-[state=active]:bg-zinc-700 text-zinc-400 data-[state=active]:text-white">
            Subir archivo
          </TabsTrigger>
          <TabsTrigger value="text" className="flex-1 data-[state=active]:bg-zinc-700 text-zinc-400 data-[state=active]:text-white">
            Pegar texto
          </TabsTrigger>
        </TabsList>

        {/* File upload */}
        <TabsContent value="file" className="mt-4">
          <div
            className={clsx(
              'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
              dragging
                ? 'border-sky-400 bg-sky-400/10'
                : 'border-zinc-700 hover:border-zinc-500'
            )}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            {file ? (
              <div className="flex items-center justify-center gap-3 text-white">
                <FileText className="h-8 w-8 text-sky-400" />
                <div className="text-left">
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-zinc-500">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null) }}
                  className="ml-2 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="text-zinc-500">
                <Upload className="h-10 w-10 mx-auto mb-3" />
                <p className="font-medium text-zinc-400">Arrastra o haz clic para subir</p>
                <p className="text-sm mt-1">PDF, DOCX, TXT, MD</p>
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
          />
          <Button
            onClick={() => handleSubmit('file')}
            disabled={uploading || !file}
            className="mt-4 w-full bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-full h-11"
          >
            {uploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Subiendo...</> : 'Subir documento'}
          </Button>
        </TabsContent>

        {/* Paste text */}
        <TabsContent value="text" className="mt-4 space-y-3">
          <Textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Pega aquí tus apuntes, temario o cualquier texto que quieras estudiar..."
            className="min-h-[240px] bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500 focus:border-sky-500 resize-none"
          />
          <p className="text-xs text-zinc-600">
            {pastedText.length} caracteres · ~{Math.round(pastedText.length / 4)} tokens
          </p>
          <Button
            onClick={() => handleSubmit('text')}
            disabled={uploading || !pastedText.trim()}
            className="w-full bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-full h-11"
          >
            {uploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Subiendo...</> : 'Subir documento'}
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  )
}
