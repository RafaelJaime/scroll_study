import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, MapPin, Calendar, Lock } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getCharacter, formatFollowers } from '@/lib/data/characters'
import CharacterProfileActions from '@/components/profiles/CharacterProfileActions'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

type Tab = 'posts' | 'replies' | 'personal'

type CommentRow = {
  id: string
  text: string
  created_at: string
  posts: {
    id: string
    content: string
    is_public: boolean
    profiles: { username: string; display_name: string | null; avatar_url: string | null } | null
    documents: { id: string; title: string } | null
  } | null
}

const COMMENT_SELECT = `
  id, text, created_at,
  posts (
    id, content, is_public,
    profiles!posts_user_id_fkey ( username, display_name, avatar_url ),
    documents!posts_document_id_fkey ( id, title )
  )
`

export default async function CharacterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { slug } = await params
  const { tab } = await searchParams
  const activeTab: Tab =
    tab === 'replies' ? 'replies' : tab === 'personal' ? 'personal' : 'posts'

  const character = getCharacter(slug)
  if (!character) notFound()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Follower count, following count & isFollowing
  const [{ count: followerCount }, { count: followingCount }] = await Promise.all([
    supabase
      .from('character_follows')
      .select('*', { count: 'exact', head: true })
      .eq('character_slug', slug),
    supabase
      .from('character_user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('character_slug', slug),
  ])

  let isFollowing = false
  if (user) {
    const { data } = await supabase
      .from('character_follows')
      .select('user_id')
      .eq('user_id', user.id)
      .eq('character_slug', slug)
      .single()
    isFollowing = !!data
  }

  let commentRows: CommentRow[] = []

  // ── Posts tab: character comments on public posts (clean view) ────────────
  // ── Replies tab: same data, shown with context ────────────────────────────
  if (activeTab === 'posts' || activeTab === 'replies') {
    const { data } = await supabase
      .from('character_comments')
      .select(COMMENT_SELECT)
      .eq('character_slug', slug)
      .order('created_at', { ascending: false })
      .limit(30)

    commentRows = ((data ?? []) as unknown as CommentRow[]).filter(
      (r) => r.posts?.is_public,
    )
  }

  // ── Personal tab: character comments on the current user's posts ──────────
  if (activeTab === 'personal' && user) {
    const { data: userPosts } = await supabase
      .from('posts')
      .select('id')
      .eq('user_id', user.id)

    const userPostIds = (userPosts ?? []).map((p) => p.id)

    if (userPostIds.length > 0) {
      const { data } = await supabase
        .from('character_comments')
        .select(COMMENT_SELECT)
        .eq('character_slug', slug)
        .in('post_id', userPostIds)
        .order('created_at', { ascending: false })
        .limit(50)

      commentRows = (data ?? []) as unknown as CommentRow[]
    }
  }

  const realCount = followerCount ?? 0
  const realFollowing = followingCount ?? 0

  const headerLabel =
    activeTab === 'posts'
      ? `${commentRows.length} posts`
      : activeTab === 'replies'
        ? `${commentRows.length} respuestas`
        : `${commentRows.length} para ti`

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3 flex items-center gap-4">
        <Link href="/characters" className="text-zinc-400 hover:text-white transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[17px] font-bold text-white leading-tight">{character.name}</h1>
          <p className="text-xs text-zinc-500">{headerLabel}</p>
        </div>
      </div>

      {/* Banner */}
      <div className={`h-32 bg-gradient-to-br ${character.bannerColor}`} />

      {/* Avatar row + follow button */}
      <div className="px-4 flex items-start justify-between -mt-10 mb-3">
        <Avatar className="h-[82px] w-[82px] border-[3px] border-black ring-0">
          <AvatarImage src={character.avatarUrl} alt={character.name} />
          <AvatarFallback className={`${character.avatarColor} text-3xl`}>{character.emoji}</AvatarFallback>
        </Avatar>
        <div className="mt-12">
          <CharacterProfileActions slug={slug} initialFollowing={isFollowing} />
        </div>
      </div>

      {/* Profile text */}
      <div className="px-4 pb-3">
        <h2 className="text-xl font-bold text-white leading-tight">{character.name}</h2>
        <p className="text-[15px] text-zinc-500 mb-3">@{character.username}</p>
        <p className="text-[15px] text-white leading-relaxed mb-3">{character.bio}</p>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-zinc-500 mb-3">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" />
            Personaje de ficción
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 shrink-0" />
            Se unió en Noviembre 2024
          </span>
        </div>

        {/* Stats */}
        <div className="flex gap-5 text-[14px]">
          <span className="flex gap-1">
            <span className="font-bold text-white">{formatFollowers(realFollowing)}</span>
            <span className="text-zinc-500">Siguiendo</span>
          </span>
          <span className="flex gap-1">
            <span className="font-bold text-white">{formatFollowers(realCount)}</span>
            <span className="text-zinc-500">Seguidores</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-zinc-800 mt-1">
        <div className="flex">
          {(
            [
              { key: 'posts', label: 'Posts', href: `/characters/${slug}` },
              { key: 'replies', label: 'Respuestas', href: `/characters/${slug}?tab=replies` },
              { key: 'personal', label: 'Para ti', href: `/characters/${slug}?tab=personal` },
            ] as const
          ).map(({ key, label, href }) => (
            <Link
              key={key}
              href={href}
              className={`relative flex-1 py-4 text-center text-[15px] font-semibold transition-colors ${
                activeTab === key
                  ? 'text-white'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'
              }`}
            >
              {label}
              {activeTab === key && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 rounded-full bg-sky-500" />
              )}
            </Link>
          ))}
        </div>
      </div>

      {/* ── Posts tab: clean view, just the character's text ── */}
      {activeTab === 'posts' && (
        <div>
          {commentRows.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-zinc-500">
              <p className="text-4xl mb-4">📭</p>
              <p className="text-sm">Aún no hay posts públicos</p>
              <p className="text-xs text-zinc-600 mt-1">
                Sigue a este personaje y sube un documento para generar contenido
              </p>
            </div>
          ) : (
            commentRows.map((row) => (
              <article
                key={row.id}
                className="border-b border-zinc-800 px-4 py-4 hover:bg-zinc-900/50 transition-colors"
              >
                <div className="flex gap-3">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={character.avatarUrl} alt={character.name} />
                    <AvatarFallback className={`${character.avatarColor} text-lg`}>
                      {character.emoji}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white text-sm">{character.name}</span>
                      <span className="text-zinc-500 text-sm">@{character.username}</span>
                    </div>
                    <p className="text-white text-[15px] leading-relaxed mt-1">{row.text}</p>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* ── Replies tab: character's text + original post context ── */}
      {activeTab === 'replies' && (
        <div>
          {commentRows.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-zinc-500">
              <p className="text-4xl mb-4">💬</p>
              <p className="text-sm">Aún no hay respuestas públicas</p>
              <p className="text-xs text-zinc-600 mt-1">
                Las respuestas aparecen cuando sigues a este personaje y generas contenido
              </p>
            </div>
          ) : (
            commentRows.map((row) => (
              <article
                key={row.id}
                className="border-b border-zinc-800 px-4 py-4 hover:bg-zinc-900/50 transition-colors"
              >
                <div className="flex gap-3">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={character.avatarUrl} alt={character.name} />
                    <AvatarFallback className={`${character.avatarColor} text-lg`}>
                      {character.emoji}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white text-sm">{character.name}</span>
                      <span className="text-zinc-500 text-sm">@{character.username}</span>
                    </div>
                    <p className="text-white text-[15px] leading-relaxed mt-1">{row.text}</p>

                    {/* Original post context */}
                    {row.posts && (
                      <div className="mt-3 rounded-xl border border-zinc-700 px-3 py-2.5 bg-zinc-900/60">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <Avatar className="h-4 w-4 shrink-0">
                            <AvatarImage src={row.posts.profiles?.avatar_url ?? undefined} />
                            <AvatarFallback className="bg-sky-500 text-white text-[8px]">
                              {(
                                row.posts.profiles?.display_name ??
                                row.posts.profiles?.username ??
                                '?'
                              )
                                .slice(0, 2)
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-zinc-400 font-medium">
                            @{row.posts.profiles?.username ?? 'usuario'}
                          </span>
                          {row.posts.documents && (
                            <>
                              <span className="text-zinc-600 text-xs">·</span>
                              <span className="text-xs text-sky-500/70 truncate">
                                📚 {row.posts.documents.title}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-zinc-300 text-sm leading-snug line-clamp-3">
                          {row.posts.content}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* ── Personal tab: character's comments on the current user's posts ── */}
      {activeTab === 'personal' && (
        <div>
          {!user ? (
            <div className="flex flex-col items-center py-16 text-zinc-500">
              <p className="text-4xl mb-4">🔒</p>
              <p className="text-sm">Inicia sesión para ver tu contenido personal</p>
            </div>
          ) : commentRows.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-zinc-500">
              <p className="text-4xl mb-4">✨</p>
              <p className="text-sm">Aún no hay contenido personal</p>
              <p className="text-xs text-zinc-600 mt-1">
                Sigue a este personaje y genera posts para que te responda aquí
              </p>
            </div>
          ) : (
            commentRows.map((row) => (
              <article
                key={row.id}
                className="border-b border-zinc-800 px-4 py-4 hover:bg-zinc-900/50 transition-colors"
              >
                <div className="flex gap-3">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={character.avatarUrl} alt={character.name} />
                    <AvatarFallback className={`${character.avatarColor} text-lg`}>
                      {character.emoji}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white text-sm">{character.name}</span>
                      <span className="text-zinc-500 text-sm">@{character.username}</span>
                      {row.posts && !row.posts.is_public && (
                        <span className="flex items-center gap-1 text-xs text-zinc-600">
                          <Lock className="h-3 w-3" />
                          privado
                        </span>
                      )}
                    </div>
                    <p className="text-white text-[15px] leading-relaxed mt-1">{row.text}</p>

                    {/* Original post context */}
                    {row.posts && (
                      <div className="mt-3 rounded-xl border border-zinc-700 px-3 py-2.5 bg-zinc-900/60">
                        {row.posts.documents && (
                          <p className="text-xs text-sky-500/70 mb-1 truncate">
                            📚 {row.posts.documents.title}
                          </p>
                        )}
                        <p className="text-zinc-300 text-sm leading-snug line-clamp-3">
                          {row.posts.content}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  )
}
