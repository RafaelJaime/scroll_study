export type DocumentFormat = 'pdf' | 'docx' | 'markdown' | 'text'
export type ProcessingStatus = 'pending' | 'processing' | 'done' | 'error'
export type InteractionType = 'like' | 'save' | 'skip'
export type PostType = 'ai_generated' | 'user_note'

export interface Profile {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  prompt: string | null   // writing style prompt; non-null = content creator
  created_at: string
  updated_at: string
}

export interface Document {
  id: string
  user_id: string
  title: string
  format: DocumentFormat
  raw_text: string | null
  file_url: string | null
  chunk_count: number
  processing_status: ProcessingStatus
  processing_error: string | null
  created_at: string
  updated_at: string
}

export interface DocumentChunk {
  id: string
  document_id: string
  chunk_index: number
  content: string
  token_count: number | null
  created_at: string
}

export interface CharacterComment {
  characterSlug: string
  characterName: string
  characterUsername: string
  characterAvatarUrl: string
  characterAvatarColor: string
  text: string
}

export interface UserComment {
  id: string
  post_id: string
  user_id: string
  content: string
  created_at: string
  profiles?: Profile
  character_replies?: CharacterComment[]
  /** True when this comment was a direct @mention to a character (shown as their reply, not as user bubble) */
  is_mention_prompt?: boolean
}

export interface Post {
  id: string
  user_id: string
  document_id: string | null
  chunk_id: string | null
  content: string
  style_tags: string[]
  post_type: PostType
  mentioned_characters: string[]
  referenced_document_ids: string[]
  character_slug?: string | null   // optional: fictional character who authored this post
  is_public: boolean
  like_count: number
  save_count: number
  view_count: number
  created_at: string
  // joined fields
  profiles?: Profile
  documents?: Pick<Document, 'id' | 'title'>
  user_interaction?: InteractionType | null
  is_liked?: boolean
  is_saved?: boolean
  is_viewed?: boolean
  is_owner?: boolean
  // ephemeral: generated at creation time, not persisted
  character_comments?: CharacterComment[]
  user_comments?: UserComment[]
  comment_count?: number
}

export interface PostInteraction {
  id: string
  user_id: string
  post_id: string
  type: InteractionType
  created_at: string
}

export interface UserStylePreference {
  user_id: string
  style_tag: string
  score: number
  updated_at: string
}

export interface Follow {
  follower_id: string
  following_id: string
  created_at: string
}

export interface ExamQuestion {
  id: string
  document_id: string
  chunk_id: string | null
  question: string
  options: { label: string; text: string }[]
  correct_answer: string
  explanation: string | null
  created_at: string
}

export interface ExamSession {
  id: string
  user_id: string
  document_id: string
  score: number
  total: number
  completed_at: string | null
  created_at: string
  documents?: Pick<Document, 'id' | 'title'>
}

export interface ExamAnswer {
  id: string
  session_id: string
  question_id: string
  answer: string
  is_correct: boolean
  created_at: string
}

// Enriched profile with follow data
export interface ProfileWithStats extends Profile {
  follower_count?: number
  following_count?: number
  is_following?: boolean
}
