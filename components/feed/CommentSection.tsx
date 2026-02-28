'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { Loader2, SendHorizonal, BookOpen, AtSign } from 'lucide-react'
import { toast } from 'sonner'
import { CHARACTERS } from '@/lib/data/characters'
import type { UserComment, CharacterComment } from '@/lib/supabase/types'

// ─── Types ───────────────────────────────────────────────────────────────────

interface TriggerInfo {
  type: '@' | '/'
  query: string
  node: Text
  nodeStart: number
}

interface DocOption {
  id: string
  title: string
  format: string
}

interface CommentSectionProps {
  postId: string
  initialComments: UserComment[]
  userAvatarUrl?: string | null
  userAvatarColor?: string
  /** When true (detail page), removes the top border and shows a section label */
  alwaysOpen?: boolean
}

// ─── Serialization ───────────────────────────────────────────────────────────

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

// ─── Chip factories ───────────────────────────────────────────────────────────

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
  span.innerHTML =
    `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">` +
    `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>` +
    `</svg><span>${doc.title}</span>`
  return span
}

// ─── Sub-components ───────────────────────────────────────────────────────────

// Detects if a comment content has @mentions targeting known characters
function detectMentionPrompt(content: string): boolean {
  const usernames = (content.match(/@(\w+)/g) ?? []).map((m) => m.slice(1))
  return CHARACTERS.some((c) => usernames.includes(c.username))
}

// Nested reply under a normal user comment
function CharacterReply({ reply }: { reply: CharacterComment }) {
  return (
    <div className="flex gap-2 mt-1.5 ml-8 bg-zinc-950 border border-zinc-800/60 rounded-xl px-3 py-2">
      <Avatar className="h-5 w-5 shrink-0 mt-0.5">
        <AvatarImage src={reply.characterAvatarUrl} />
        <AvatarFallback className={`${reply.characterAvatarColor} text-white text-[9px]`}>
          {reply.characterName.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <span className="text-[11px] font-medium text-zinc-500">@{reply.characterUsername}</span>
        <p className="text-xs text-zinc-400 leading-snug">{reply.text}</p>
      </div>
    </div>
  )
}

// Top-level character reply triggered by a direct @mention — hides the user bubble,
// shows the character's response. Hovering reveals the original user message.
function MentionDirectReply({
  reply,
  prompt,
  relativeTime,
}: {
  reply: CharacterComment
  prompt: string
  relativeTime: string
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <div className="py-2">
      <div
        className="flex gap-2 relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <Avatar className="h-7 w-7 shrink-0 mt-0.5">
          <AvatarImage src={reply.characterAvatarUrl} />
          <AvatarFallback className={`${reply.characterAvatarColor} text-white text-xs`}>
            {reply.characterName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-white">{reply.characterName}</span>
            <span className="text-zinc-600 text-xs">@{reply.characterUsername}</span>
            <span className="text-zinc-700 text-xs">·</span>
            <span className="text-zinc-600 text-xs">{relativeTime}</span>
            <span className="flex items-center gap-0.5 text-[10px] text-zinc-600">
              <AtSign className="h-2.5 w-2.5" />
              respuesta directa
            </span>
          </div>
          <p className="text-sm text-zinc-300 leading-snug mt-0.5">{reply.text}</p>

          {/* Hover tooltip: shows the user's original prompt */}
          {hovered && (
            <div className="mt-1.5 flex items-start gap-1.5 bg-zinc-900 border border-zinc-700/50 rounded-lg px-2.5 py-1.5 max-w-xs">
              <AtSign className="h-3 w-3 text-zinc-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-zinc-500 leading-snug italic">"{prompt}"</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function CommentItem({ comment }: { comment: UserComment }) {
  const isMentionPrompt =
    comment.is_mention_prompt ?? detectMentionPrompt(comment.content)

  const relativeTime = formatDistanceToNow(new Date(comment.created_at), {
    addSuffix: true,
    locale: es,
  })

  // Mention-prompt: hide user bubble, promote character replies to top level
  if (isMentionPrompt && comment.character_replies && comment.character_replies.length > 0) {
    return (
      <div className="space-y-0">
        {comment.character_replies.map((reply) => (
          <MentionDirectReply
            key={reply.characterSlug}
            reply={reply}
            prompt={comment.content}
            relativeTime={relativeTime}
          />
        ))}
      </div>
    )
  }

  // Normal comment: show user bubble + nested character replies
  const profile = comment.profiles
  const displayName = profile?.display_name ?? profile?.username ?? 'Usuario'
  const username = profile?.username ?? 'usuario'
  const avatarUrl = (profile as { avatar_url?: string | null } | undefined)?.avatar_url ?? undefined

  return (
    <div className="py-2">
      <div className="flex gap-2">
        <Avatar className="h-7 w-7 shrink-0 mt-0.5">
          <AvatarImage src={avatarUrl} />
          <AvatarFallback className="bg-sky-700 text-white text-xs">
            {displayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-white">{displayName}</span>
            <span className="text-zinc-600 text-xs">@{username}</span>
            <span className="text-zinc-700 text-xs">·</span>
            <span className="text-zinc-600 text-xs">{relativeTime}</span>
          </div>
          <p className="text-sm text-zinc-300 leading-snug mt-0.5">{comment.content}</p>
        </div>
      </div>

      {comment.character_replies && comment.character_replies.length > 0 && (
        <div className="space-y-1">
          {comment.character_replies.map((reply) => (
            <CharacterReply key={reply.characterSlug} reply={reply} />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function CommentSection({
  postId,
  initialComments,
  userAvatarUrl,
  userAvatarColor = 'bg-sky-700',
  alwaysOpen = false,
}: CommentSectionProps) {
  const [comments, setComments] = useState<UserComment[]>(initialComments)
  const [submitting, setSubmitting] = useState(false)
  const [isEmpty, setIsEmpty] = useState(true)
  const [charCount, setCharCount] = useState(0)
  const [trigger, setTrigger] = useState<TriggerInfo | null>(null)
  const triggerRef = useRef<TriggerInfo | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [documents, setDocuments] = useState<DocOption[]>([])
  const [docsLoaded, setDocsLoaded] = useState(false)
  const editorRef = useRef<HTMLDivElement>(null)

  function updateTrigger(info: TriggerInfo | null) {
    triggerRef.current = info
    setTrigger(info)
  }

  const MAX_LEN = 280
  const remaining = MAX_LEN - charCount
  const canSubmit = !isEmpty && remaining >= 0 && !submitting

  // ── Document loading ────────────────────────────────────────────────────────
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

  // ── Trigger detection ───────────────────────────────────────────────────────
  const detectTrigger = useCallback((): TriggerInfo | null => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !sel.getRangeAt(0).collapsed) return null
    const range = sel.getRangeAt(0)
    const node = range.startContainer
    if (node.nodeType !== Node.TEXT_NODE) return null
    const textBefore = (node.textContent ?? '').slice(0, range.startOffset)
    const match = textBefore.match(/(^|[\s\n])([@/])(\S*)$/)
    if (!match) return null
    const triggerChar = match[2] as '@' | '/'
    const query = match[3]
    const leadingLen = match[1].length
    const nodeStart = range.startOffset - match[0].length + leadingLen
    return { type: triggerChar, query, node: node as Text, nodeStart }
  }, [])

  // ── Input handler ───────────────────────────────────────────────────────────
  const handleInput = useCallback(() => {
    const editor = editorRef.current
    if (!editor) return
    const text = serialize(editor)
    setCharCount(text.length)
    setIsEmpty(text.trim().length === 0)
    const info = detectTrigger()
    updateTrigger(info)
    setActiveIndex(0)
    if (info?.type === '/') loadDocuments()
  }, [detectTrigger, loadDocuments])

  // ── Chip insertion ──────────────────────────────────────────────────────────
  const insertChip = useCallback((chip: HTMLElement) => {
    const t = triggerRef.current
    if (!t) return
    const sel = window.getSelection()
    if (!sel) return
    const range = document.createRange()
    range.setStart(t.node, t.nodeStart)
    range.setEnd(t.node, t.nodeStart + 1 + t.query.length)
    range.deleteContents()
    range.insertNode(chip)
    const spacer = document.createTextNode('\u00A0')
    chip.after(spacer)
    const newRange = document.createRange()
    newRange.setStartAfter(spacer)
    newRange.collapse(true)
    sel.removeAllRanges()
    sel.addRange(newRange)
    updateTrigger(null)
    const editor = editorRef.current
    if (editor) {
      const text = serialize(editor)
      setCharCount(text.length)
      setIsEmpty(text.trim().length === 0)
    }
  }, [])

  const selectCharacter = useCallback((char: (typeof CHARACTERS)[0]) => {
    insertChip(makeMentionChip(char))
  }, [insertChip])

  const selectDocument = useCallback((doc: DocOption) => {
    insertChip(makeDocChip(doc))
  }, [insertChip])

  // ── Filtered options ────────────────────────────────────────────────────────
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

  useEffect(() => { setActiveIndex(0) }, [trigger?.query, trigger?.type])

  // ── Keyboard navigation ─────────────────────────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (trigger && hasOptions) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, options.length - 1))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        if (trigger.type === '@') selectCharacter(characterOptions[activeIndex] as (typeof CHARACTERS)[0])
        else selectDocument(documentOptions[activeIndex] as DocOption)
        return
      }
      if (e.key === 'Escape') {
        updateTrigger(null)
        return
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain')
    document.execCommand('insertText', false, text)
  }

  // ── Insert trigger char ─────────────────────────────────────────────────────
  const insertTriggerChar = useCallback((char: '@' | '/') => {
    const editor = editorRef.current
    if (!editor) return
    editor.focus()
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !editor.contains(sel.getRangeAt(0).startContainer)) {
      const range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
    const currentText = serialize(editor)
    const needsSpace = currentText.length > 0 && !/\s$/.test(currentText)
    document.execCommand('insertText', false, needsSpace ? ` ${char}` : char)
    if (char === '/') loadDocuments()
  }, [loadDocuments])

  // ── Submit ──────────────────────────────────────────────────────────────────
  async function handleSubmit() {
    if (!canSubmit) return
    const editor = editorRef.current
    if (!editor) return
    const content = serialize(editor).trim()
    if (!content) return

    setSubmitting(true)
    try {
      const res = await fetch(`/api/posts/${postId}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error ?? 'Error al publicar el comentario')
        return
      }

      const data = await res.json()
      if (data.comment) {
        setComments((prev) => [...prev, data.comment])
        editor.innerHTML = ''
        setIsEmpty(true)
        setCharCount(0)
        editor.focus()
      }
    } catch {
      toast.error('Error de red al publicar el comentario')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={alwaysOpen ? 'pt-1' : 'mt-3 border-t border-zinc-800/60 pt-3'}>
      {alwaysOpen && (
        <p className="text-sm font-semibold text-zinc-400 py-3 border-b border-zinc-800">
          {comments.length > 0 ? `${comments.length} comentario${comments.length !== 1 ? 's' : ''}` : 'Comentarios'}
        </p>
      )}

      {/* Existing comments */}
      {comments.length > 0 && (
        <div className="divide-y divide-zinc-800/40 mb-3">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </div>
      )}

      {/* Comment input */}
      <div className="flex gap-3 items-start mt-4">
        <Avatar className="h-9 w-9 shrink-0 mt-1 ring-2 ring-offset-2 ring-offset-black ring-sky-500/20">
          <AvatarImage src={userAvatarUrl ?? undefined} />
          <AvatarFallback className={`${userAvatarColor} text-white text-xs font-bold`}>
            Tú
          </AvatarFallback>
        </Avatar>

        <div
          className="flex-1 min-w-0 rounded-2xl border border-zinc-700/60 bg-zinc-900/70 transition-all duration-200 focus-within:border-sky-500/40"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)' }}
        >
          {/* Editor */}
          <div className="px-4 pt-3 pb-2 relative">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              data-placeholder="Añade un comentario..."
              className="composer-editor w-full max-h-36 overflow-y-auto text-sm text-white leading-relaxed outline-none"
            />

            {/* Dropdown */}
            {trigger && hasOptions && (
              <div className="absolute z-50 left-0 top-full mt-2 w-72 bg-zinc-950 border border-zinc-700/80 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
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
                <ul className="max-h-48 overflow-y-auto py-1">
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
                            <span className="text-lg w-7 h-7 flex items-center justify-center bg-zinc-800 rounded-full shrink-0 border border-zinc-700/60">
                              {char.emoji}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-white">{char.name}</p>
                              <p className="text-xs text-zinc-500">@{char.username}</p>
                            </div>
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
                            <div className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                              <BookOpen className="h-3.5 w-3.5 text-violet-400" />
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

          {/* Toolbar */}
          <div className="flex items-center justify-between px-3 py-2 border-t border-zinc-800/60 bg-zinc-900/40 rounded-b-2xl">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); insertTriggerChar('@') }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 px-2 py-0.5 rounded-full border border-zinc-700/50 bg-zinc-800/40 hover:bg-zinc-800/70 transition-colors"
              >
                <span className="text-sky-400 font-bold leading-none">@</span>
                personaje
              </button>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); insertTriggerChar('/') }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 px-2 py-0.5 rounded-full border border-zinc-700/50 bg-zinc-800/40 hover:bg-zinc-800/70 transition-colors"
              >
                <span className="text-violet-400 font-bold leading-none">/</span>
                documento
              </button>
            </div>

            <div className="flex items-center gap-2">
              {charCount > 0 && (
                <span
                  className={`text-xs tabular-nums ${remaining <= 20 ? (remaining <= 0 ? 'text-red-500' : 'text-amber-500') : 'text-zinc-600'}`}
                >
                  {remaining}
                </span>
              )}
              <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-white transition-all duration-150 disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  background: canSubmit
                    ? 'linear-gradient(135deg, #0ea5e9 0%, #38bdf8 100%)'
                    : 'rgb(14,165,233)',
                  boxShadow: canSubmit ? '0 2px 10px rgba(14,165,233,0.3)' : 'none',
                }}
              >
                {submitting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <SendHorizonal className="h-3 w-3" />
                )}
                Comentar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
