'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CHARACTERS } from '@/lib/data/characters'
import { BookOpen } from 'lucide-react'

interface TriggerInfo {
  type: '@' | '/'
  query: string
  node: Text
  nodeStart: number // index of the @ or / character inside the text node
}

interface DocOption {
  id: string
  title: string
  format: string
}

interface ComposerProfile {
  username: string
  display_name: string | null
  avatar_url: string | null
}

interface PostComposerProps {
  profile: ComposerProfile
}

// ---------------------------------------------------------------------------
// DOM serialization helpers
// ---------------------------------------------------------------------------

function serialize(el: HTMLElement): string {
  let text = ''
  el.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? ''
    } else if (node instanceof HTMLElement) {
      if (node.tagName === 'BR') {
        text += '\n'
      } else if (node.tagName === 'DIV') {
        text += '\n' + serialize(node)
      } else if (node.dataset.type === 'mention') {
        text += `@${node.dataset.username ?? ''}`
      } else if (node.dataset.type === 'doc') {
        text += `📚 ${node.dataset.title ?? ''}`
      } else {
        text += serialize(node)
      }
    }
  })
  return text
}

function extractMentions(el: HTMLElement): string[] {
  const slugs: string[] = []
  el.querySelectorAll<HTMLElement>('[data-type="mention"]').forEach((n) => {
    if (n.dataset.slug && !slugs.includes(n.dataset.slug)) slugs.push(n.dataset.slug)
  })
  return slugs
}

function extractDocIds(el: HTMLElement): string[] {
  const ids: string[] = []
  el.querySelectorAll<HTMLElement>('[data-type="doc"]').forEach((n) => {
    if (n.dataset.id && !ids.includes(n.dataset.id)) ids.push(n.dataset.id)
  })
  return ids
}

// ---------------------------------------------------------------------------
// Chip factories — creates the inline styled DOM elements
// ---------------------------------------------------------------------------

function makeMentionChip(char: (typeof CHARACTERS)[0]): HTMLSpanElement {
  const span = document.createElement('span')
  span.contentEditable = 'false'
  span.dataset.type = 'mention'
  span.dataset.slug = char.slug
  span.dataset.username = char.username
  span.style.cssText =
    'display:inline-flex;align-items:center;gap:3px;' +
    'background:rgba(14,165,233,0.15);color:#7dd3fc;' +
    'border:1px solid rgba(14,165,233,0.35);border-radius:999px;' +
    'padding:1px 8px 1px 5px;font-size:13px;font-weight:500;' +
    'line-height:1.6;margin:0 2px;cursor:default;user-select:none;vertical-align:middle;'
  span.innerHTML =
    `<span style="font-size:11px;line-height:1">${char.emoji}</span>` +
    `<span>@${char.username}</span>`
  return span
}

function makeDocChip(doc: DocOption): HTMLSpanElement {
  const span = document.createElement('span')
  span.contentEditable = 'false'
  span.dataset.type = 'doc'
  span.dataset.id = doc.id
  span.dataset.title = doc.title
  span.style.cssText =
    'display:inline-flex;align-items:center;gap:4px;' +
    'background:rgba(139,92,246,0.15);color:#c4b5fd;' +
    'border:1px solid rgba(139,92,246,0.35);border-radius:6px;' +
    'padding:1px 8px 1px 6px;font-size:13px;font-weight:500;' +
    'line-height:1.6;margin:0 2px;cursor:default;user-select:none;vertical-align:middle;'
  // Inline SVG book icon
  span.innerHTML =
    `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">` +
    `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>` +
    `</svg><span>${doc.title}</span>`
  return span
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PostComposer({ profile }: PostComposerProps) {
  const router = useRouter()
  const editorRef = useRef<HTMLDivElement>(null)
  const [trigger, setTrigger] = useState<TriggerInfo | null>(null)
  const [isEmpty, setIsEmpty] = useState(true)
  const [charCount, setCharCount] = useState(0)
  const [activeIndex, setActiveIndex] = useState(0)
  const [documents, setDocuments] = useState<DocOption[]>([])
  const [docsLoaded, setDocsLoaded] = useState(false)
  const [isPosting, setIsPosting] = useState(false)

  const displayName = profile.display_name ?? profile.username
  const CHAR_LIMIT = 500

  // -------------------------------------------------------------------------
  // Document loading (lazy, triggered by first "/" press)
  // -------------------------------------------------------------------------
  const loadDocuments = useCallback(async () => {
    if (docsLoaded) return
    setDocsLoaded(true)
    try {
      const res = await fetch('/api/documents/list')
      if (res.ok) {
        const data = await res.json()
        setDocuments(data.documents ?? [])
      }
    } catch { /* silent */ }
  }, [docsLoaded])

  // -------------------------------------------------------------------------
  // Trigger detection — looks backwards from caret for @ or /
  // -------------------------------------------------------------------------
  const detectTrigger = useCallback((): TriggerInfo | null => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !sel.getRangeAt(0).collapsed) return null

    const range = sel.getRangeAt(0)
    const node = range.startContainer
    if (node.nodeType !== Node.TEXT_NODE) return null

    const textBefore = (node.textContent ?? '').slice(0, range.startOffset)
    // Match @ or / optionally preceded by start-of-string or whitespace
    const match = textBefore.match(/(^|[\s\n])([@/])(\S*)$/)
    if (!match) return null

    const triggerChar = match[2] as '@' | '/'
    const query = match[3]
    const leadingLen = match[1].length
    const nodeStart = range.startOffset - match[0].length + leadingLen

    return { type: triggerChar, query, node: node as Text, nodeStart }
  }, [])

  // -------------------------------------------------------------------------
  // onInput — update state & dropdown
  // -------------------------------------------------------------------------
  const handleInput = useCallback(() => {
    const editor = editorRef.current
    if (!editor) return
    const text = serialize(editor)
    setCharCount(text.length)
    setIsEmpty(text.trim().length === 0)

    const info = detectTrigger()
    setTrigger(info)
    setActiveIndex(0)
    if (info?.type === '/') loadDocuments()
  }, [detectTrigger, loadDocuments])

  // -------------------------------------------------------------------------
  // Chip insertion — replaces trigger+query text with a chip span
  // -------------------------------------------------------------------------
  const insertChip = useCallback((chip: HTMLElement) => {
    if (!trigger) return
    const sel = window.getSelection()
    if (!sel) return

    const range = document.createRange()
    // Select from start of trigger (@/query) to end of query
    range.setStart(trigger.node, trigger.nodeStart)
    range.setEnd(trigger.node, trigger.nodeStart + 1 + trigger.query.length)
    range.deleteContents()
    range.insertNode(chip)

    // Place a regular space after the chip for the cursor to sit on
    const spacer = document.createTextNode('\u00A0')
    chip.after(spacer)

    const newRange = document.createRange()
    newRange.setStartAfter(spacer)
    newRange.collapse(true)
    sel.removeAllRanges()
    sel.addRange(newRange)

    setTrigger(null)

    const editor = editorRef.current
    if (editor) {
      const text = serialize(editor)
      setCharCount(text.length)
      setIsEmpty(text.trim().length === 0)
    }
  }, [trigger])

  const selectCharacter = useCallback((char: (typeof CHARACTERS)[0]) => {
    insertChip(makeMentionChip(char))
  }, [insertChip])

  const selectDocument = useCallback((doc: DocOption) => {
    insertChip(makeDocChip(doc))
  }, [insertChip])

  // -------------------------------------------------------------------------
  // Filtered option lists
  // -------------------------------------------------------------------------
  const q = trigger?.query.toLowerCase() ?? ''

  const characterOptions = trigger?.type === '@'
    ? CHARACTERS.filter((c) =>
        c.name.toLowerCase().includes(q) || c.username.toLowerCase().includes(q)
      ).slice(0, 7)
    : []

  const documentOptions = trigger?.type === '/'
    ? documents.filter((d) => d.title.toLowerCase().includes(q)).slice(0, 5)
    : []

  const options: Array<(typeof CHARACTERS)[0] | DocOption> =
    trigger?.type === '@' ? characterOptions : documentOptions
  const hasOptions = options.length > 0

  // Reset dropdown index when query or type changes
  useEffect(() => { setActiveIndex(0) }, [trigger?.query, trigger?.type])

  // -------------------------------------------------------------------------
  // Keyboard navigation in dropdown
  // -------------------------------------------------------------------------
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!trigger || !hasOptions) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      if (trigger.type === '@') selectCharacter(characterOptions[activeIndex] as (typeof CHARACTERS)[0])
      else selectDocument(documentOptions[activeIndex] as DocOption)
    } else if (e.key === 'Escape') {
      setTrigger(null)
    }
  }

  // Prevent pasting rich HTML
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain')
    document.execCommand('insertText', false, text)
  }

  // -------------------------------------------------------------------------
  // Post submission
  // -------------------------------------------------------------------------
  const handlePost = async () => {
    const editor = editorRef.current
    if (!editor || isPosting) return
    const content = serialize(editor).trim()
    if (!content || content.length > CHAR_LIMIT) return

    const mentionedCharacters = extractMentions(editor)
    const referencedDocumentIds = extractDocIds(editor)

    setIsPosting(true)
    try {
      const res = await fetch('/api/posts/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, mentionedCharacters, referencedDocumentIds }),
      })
      if (res.ok) {
        const data = await res.json()
        router.push(`/posts/${data.post.id}`)
      }
    } finally {
      setIsPosting(false)
    }
  }

  // -------------------------------------------------------------------------
  // Insert @ or / at end of editor to trigger the dropdown
  // -------------------------------------------------------------------------
  const insertTriggerChar = useCallback((char: '@' | '/') => {
    const editor = editorRef.current
    if (!editor) return
    editor.focus()

    // Move cursor to end of content if it's not already inside the editor
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !editor.contains(sel.getRangeAt(0).startContainer)) {
      const range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
      sel?.removeAllRanges()
      sel?.addRange(range)
    }

    // Add a space before the trigger if the editor has content and doesn't end in whitespace
    const currentText = serialize(editor)
    const needsSpace = currentText.length > 0 && !/\s$/.test(currentText)
    document.execCommand('insertText', false, needsSpace ? ` ${char}` : char)

    if (char === '/') loadDocuments()
  }, [loadDocuments])

  const remaining = CHAR_LIMIT - charCount
  const overLimit = remaining < 0
  const nearLimit = remaining <= 50

  // SVG ring progress values
  const ringRadius = 10
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringProgress = Math.min(charCount / CHAR_LIMIT, 1.05)
  const ringOffset = ringCircumference * (1 - ringProgress)
  const ringColor = overLimit ? '#f87171' : nearLimit ? '#fbbf24' : '#38bdf8'

  return (
    <div className="border-b border-zinc-800/60 px-4 py-4">
      <div className="flex gap-3">
        {/* Avatar */}
        <Avatar className="h-10 w-10 shrink-0 mt-1 ring-2 ring-offset-2 ring-offset-black ring-sky-500/25">
          <AvatarImage src={profile.avatar_url ?? undefined} />
          <AvatarFallback className="bg-gradient-to-br from-sky-500 to-sky-700 text-white text-sm font-bold">
            {displayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          {/* Editor card — unified compose area */}
          <div
            className="relative rounded-2xl border border-zinc-700/60 bg-zinc-900/70 transition-all duration-200 focus-within:border-sky-500/40"
            style={{
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
            }}
          >
            {/* Textarea */}
            <div className="px-4 pt-3 pb-2 relative">
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={handleInput}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                data-placeholder="¿Qué estás pensando?"
                className="composer-editor w-full min-h-[52px] max-h-52 overflow-y-auto text-white text-[15px] leading-relaxed outline-none"
              />

              {/* Mention / Document dropdown */}
              {trigger && hasOptions && (
                <div className="absolute z-50 left-0 top-full mt-2 w-80 bg-zinc-950 border border-zinc-700/80 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
                  {/* Header */}
                  <div className="px-3 py-2 border-b border-zinc-800/80 flex items-center gap-2 bg-zinc-900/60">
                    {trigger.type === '@' ? (
                      <>
                        <span className="text-sky-400 text-xs font-bold">@</span>
                        <span className="text-xs text-zinc-400">Mencionar personaje</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="h-3 w-3 text-violet-400" />
                        <span className="text-xs text-zinc-400">Referenciar documento</span>
                      </>
                    )}
                  </div>

                  <ul className="max-h-56 overflow-y-auto py-1">
                    {trigger.type === '@'
                      ? characterOptions.map((char, i) => (
                          <li key={char.slug}>
                            <button
                              type="button"
                              onMouseDown={(e) => { e.preventDefault(); selectCharacter(char) }}
                              className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                                i === activeIndex ? 'bg-zinc-800/80' : 'hover:bg-zinc-800/50'
                              }`}
                            >
                              <span className="text-xl w-8 h-8 flex items-center justify-center bg-zinc-800 rounded-full shrink-0 border border-zinc-700/60">
                                {char.emoji}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-white">{char.name}</p>
                                <p className="text-xs text-zinc-500">@{char.username}</p>
                              </div>
                              <span
                                className="shrink-0 text-[11px] px-2 py-0.5 rounded-full border"
                                style={{
                                  background: 'rgba(14,165,233,0.12)',
                                  color: '#7dd3fc',
                                  borderColor: 'rgba(14,165,233,0.3)',
                                }}
                              >
                                @{char.username}
                              </span>
                            </button>
                          </li>
                        ))
                      : documentOptions.map((doc, i) => (
                          <li key={doc.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => { e.preventDefault(); selectDocument(doc) }}
                              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                                i === activeIndex ? 'bg-zinc-800/80' : 'hover:bg-zinc-800/50'
                              }`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                                <BookOpen className="h-4 w-4 text-violet-400" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-white truncate">{doc.title}</p>
                                <p className="text-xs text-zinc-500 uppercase tracking-wider">{doc.format}</p>
                              </div>
                            </button>
                          </li>
                        ))
                    }

                    {trigger.type === '/' && docsLoaded && documentOptions.length === 0 && (
                      <li className="px-4 py-4 text-center">
                        <p className="text-sm text-zinc-500">Sin documentos procesados</p>
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Bottom toolbar — hints + actions */}
            <div className="flex items-center justify-between px-3 py-2 border-t border-zinc-800/60 bg-zinc-900/40">
              {/* Hint chips */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); insertTriggerChar('@') }}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 px-2.5 py-1 rounded-full border border-zinc-700/50 bg-zinc-800/40 hover:bg-zinc-800/70 transition-colors"
                >
                  <span className="text-sky-400 font-bold leading-none">@</span>
                  personaje
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); insertTriggerChar('/') }}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 px-2.5 py-1 rounded-full border border-zinc-700/50 bg-zinc-800/40 hover:bg-zinc-800/70 transition-colors"
                >
                  <span className="text-violet-400 font-bold leading-none">/</span>
                  documento
                </button>
              </div>

              {/* Right side: ring counter + button */}
              <div className="flex items-center gap-3">
                {/* SVG ring counter — visible when typing */}
                {charCount > 0 && (
                  <div className="relative w-6 h-6 shrink-0">
                    <svg className="w-6 h-6 -rotate-90" viewBox="0 0 24 24">
                      {/* Track */}
                      <circle
                        cx="12" cy="12" r={ringRadius}
                        fill="none"
                        stroke="rgb(63,63,70)"
                        strokeWidth="2.5"
                      />
                      {/* Progress */}
                      <circle
                        cx="12" cy="12" r={ringRadius}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        style={{ transition: 'stroke-dashoffset 0.15s ease, stroke 0.2s ease' }}
                      />
                    </svg>
                    {nearLimit && (
                      <span
                        className="absolute inset-0 flex items-center justify-center text-[8px] font-bold tabular-nums"
                        style={{ color: ringColor }}
                      >
                        {remaining}
                      </span>
                    )}
                  </div>
                )}

                <button
                  onClick={handlePost}
                  disabled={isEmpty || overLimit || isPosting}
                  className="px-4 py-1.5 rounded-full text-sm font-semibold text-white transition-all duration-150 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    background: isEmpty || overLimit || isPosting
                      ? 'rgb(14,165,233)'
                      : 'linear-gradient(135deg, #0ea5e9 0%, #38bdf8 100%)',
                    boxShadow: isEmpty || overLimit || isPosting
                      ? 'none'
                      : '0 2px 12px rgba(14,165,233,0.35)',
                  }}
                >
                  {isPosting ? 'Publicando…' : 'Publicar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
