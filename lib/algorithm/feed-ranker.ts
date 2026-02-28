import type { Post, UserStylePreference } from '@/lib/supabase/types'

/**
 * Feed ranking algorithm v2 — Educational engagement model
 *
 * Goal: present content in the style the user finds most engaging,
 * while guaranteeing FULL document coverage and occasionally nudging
 * the user toward unfamiliar styles to expand their comfort zone.
 *
 * Final score = 0.45 × style_match
 *             + 0.30 × coverage_boost   (unseen chunks get priority)
 *             + 0.15 × engagement        (global likes/saves, time-decayed)
 *             + 0.10 × diversity_nudge   (small random factor to avoid filter bubble)
 */

export interface RankingContext {
  /** chunk_ids the user has already seen at least one post from */
  seenChunkIds: Set<string>
}

export function scorePost(
  post: Post,
  stylePreferences: UserStylePreference[],
  context: RankingContext = { seenChunkIds: new Set() }
): number {
  const styleScore    = computeStyleScore(post.style_tags, stylePreferences)
  const coverageBoost = computeCoverageBoost(post.chunk_id, context.seenChunkIds)
  const engagement    = computeEngagementScore(post)
  const nudge         = Math.random() * 0.15  // 0–0.15 random diversity nudge

  return (
    0.45 * styleScore +
    0.30 * coverageBoost +
    0.15 * engagement +
    0.10 * nudge
  )
}

/**
 * Style match: weighted average of per-tag preference scores.
 *
 * Tags are namespaced "dim:value" (e.g. "estilo:analogia", "tono:empatico"),
 * so we learn preferences per dimension independently.
 * Unknown tags → neutral 0.5 to avoid punishing unexplored styles.
 */
function computeStyleScore(
  styleTags: string[],
  preferences: UserStylePreference[]
): number {
  if (styleTags.length === 0 || preferences.length === 0) return 0.5

  const prefMap = new Map(preferences.map((p) => [p.style_tag, p.score]))

  let total = 0
  let count = 0

  for (const tag of styleTags) {
    total += prefMap.get(tag) ?? 0.5
    count++
  }

  return count > 0 ? total / count : 0.5
}

/**
 * Coverage boost: posts from unseen chunks score 1.0, seen chunks score 0.0.
 * User notes (chunk_id = null) get 0 — they're not covering document content.
 */
function computeCoverageBoost(chunkId: string | null, seenChunkIds: Set<string>): number {
  if (!chunkId) return 0.0
  return seenChunkIds.has(chunkId) ? 0.0 : 1.0
}

/**
 * Engagement score: time-decayed global popularity (Hacker News–style).
 * Provides some discovery of content other users find valuable.
 */
function computeEngagementScore(post: Post): number {
  const hoursOld =
    (Date.now() - new Date(post.created_at).getTime()) / (1000 * 60 * 60)
  const interactions = post.like_count + post.save_count * 2
  return interactions / Math.pow(hoursOld + 2, 1.5)
}

/**
 * Rank posts by personalized score.
 * Pass seenChunkIds to enable the coverage boost.
 */
export function rankPosts(
  posts: Post[],
  stylePreferences: UserStylePreference[],
  seenChunkIds: Set<string> = new Set()
): Post[] {
  const context: RankingContext = { seenChunkIds }
  return [...posts].sort(
    (a, b) =>
      scorePost(b, stylePreferences, context) -
      scorePost(a, stylePreferences, context)
  )
}

/**
 * Preference update from explicit interactions.
 *
 * Asymmetric deltas — saves signal stronger commitment than likes,
 * and skips decay gently (the topic may be hard, not the style).
 *
 *   save  → +0.15
 *   like  → +0.10
 *   skip  → −0.04
 */
export function computePreferenceUpdate(
  styleTags: string[],
  interaction: 'like' | 'save' | 'skip',
  currentPreferences: UserStylePreference[]
): UserStylePreference[] {
  const delta =
    interaction === 'save' ? 0.15 :
    interaction === 'like' ? 0.10 :
    -0.04

  const prefMap = new Map(currentPreferences.map((p) => [p.style_tag, p]))
  const updated: UserStylePreference[] = []

  for (const tag of styleTags) {
    const existing = prefMap.get(tag)
    const newScore = Math.min(1, Math.max(0, (existing?.score ?? 0.5) + delta))
    updated.push({
      user_id: existing?.user_id ?? '',
      style_tag: tag,
      score: newScore,
      updated_at: new Date().toISOString(),
    })
  }

  return updated
}

/**
 * Preference update from passive read time — the most honest signal,
 * because the user didn't have to click anything.
 *
 *  < 2 000ms  → ignore (scroll-past)
 *  2–8 000ms  → +0.03 (glanced)
 *  8–20 000ms → +0.07 (read properly)
 *  > 20 000ms → +0.12 (studied deeply — equivalent to a like)
 */
export function computeReadTimePreferenceUpdate(
  styleTags: string[],
  readDurationMs: number,
  currentPreferences: UserStylePreference[]
): UserStylePreference[] {
  if (readDurationMs < 2000) return []

  const delta =
    readDurationMs > 20000 ? 0.12 :
    readDurationMs > 8000  ? 0.07 :
    0.03

  const prefMap = new Map(currentPreferences.map((p) => [p.style_tag, p]))
  const updated: UserStylePreference[] = []

  for (const tag of styleTags) {
    const existing = prefMap.get(tag)
    const newScore = Math.min(1, Math.max(0, (existing?.score ?? 0.5) + delta))
    updated.push({
      user_id: existing?.user_id ?? '',
      style_tag: tag,
      score: newScore,
      updated_at: new Date().toISOString(),
    })
  }

  return updated
}
