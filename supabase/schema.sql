-- =============================================
-- EXTENSIONS
-- =============================================
create extension if not exists "uuid-ossp";
create extension if not exists "vector";

-- =============================================
-- PROFILES (extends Supabase Auth users)
-- =============================================
create table if not exists profiles (
  id           uuid references auth.users(id) on delete cascade primary key,
  username     text unique not null,
  display_name text,
  avatar_url   text,
  bio          text,
  prompt       text,   -- writing style prompt; when set, marks the user as a content creator
  created_at   timestamptz default now() not null,
  updated_at   timestamptz default now() not null
);

alter table profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on profiles;
create policy "Profiles are viewable by everyone"
  on profiles for select using (true);

drop policy if exists "Users can insert their own profile" on profiles;
create policy "Users can insert their own profile"
  on profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on profiles;
create policy "Users can update their own profile"
  on profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- =============================================
-- HELPER FUNCTION (updated_at)
-- =============================================
create or replace function update_updated_at()
returns trigger as $$
begin
  NEW.updated_at = now();
  return NEW;
end;
$$ language plpgsql;

drop trigger if exists update_profiles_updated_at on profiles;
create trigger update_profiles_updated_at
  before update on profiles
  for each row execute procedure update_updated_at();

-- =============================================
-- DOCUMENTS
-- =============================================
do $$ begin
  create type document_format as enum ('pdf', 'docx', 'markdown', 'text');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type processing_status as enum ('pending', 'processing', 'done', 'error');
exception when duplicate_object then null;
end $$;

create table if not exists documents (
  id                uuid default uuid_generate_v4() primary key,
  user_id           uuid references profiles(id) on delete cascade not null,
  title             text not null,
  format            document_format not null,
  raw_text          text,
  file_url          text,
  chunk_count       integer default 0,
  processing_status processing_status default 'pending' not null,
  processing_error  text,
  created_at        timestamptz default now() not null,
  updated_at        timestamptz default now() not null
);

alter table documents enable row level security;

drop policy if exists "Users can view their own documents" on documents;
create policy "Users can view their own documents"
  on documents for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own documents" on documents;
create policy "Users can insert their own documents"
  on documents for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own documents" on documents;
create policy "Users can update their own documents"
  on documents for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own documents" on documents;
create policy "Users can delete their own documents"
  on documents for delete using (auth.uid() = user_id);

drop trigger if exists update_documents_updated_at on documents;
create trigger update_documents_updated_at
  before update on documents
  for each row execute procedure update_updated_at();

-- =============================================
-- DOCUMENT CHUNKS
-- =============================================
create table if not exists document_chunks (
  id          uuid default uuid_generate_v4() primary key,
  document_id uuid references documents(id) on delete cascade not null,
  chunk_index integer not null,
  content     text not null,
  token_count integer,
  embedding   vector(1536),
  created_at  timestamptz default now() not null,
  unique(document_id, chunk_index)
);

alter table document_chunks enable row level security;

drop policy if exists "Users can view chunks of their own documents" on document_chunks;
create policy "Users can view chunks of their own documents"
  on document_chunks for select
  using (exists (
    select 1 from documents
    where documents.id = document_chunks.document_id
    and documents.user_id = auth.uid()
  ));

drop policy if exists "Users can insert chunks for their own documents" on document_chunks;
create policy "Users can insert chunks for their own documents"
  on document_chunks for insert
  with check (exists (
    select 1 from documents
    where documents.id = document_chunks.document_id
    and documents.user_id = auth.uid()
  ));

create index if not exists idx_document_chunks_embedding
  on document_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- =============================================
-- POSTS (generated from document chunks OR user notes)
-- =============================================
do $$ begin
  create type post_type as enum ('ai_generated', 'user_note');
exception when duplicate_object then null;
end $$;

create table if not exists posts (
  id                      uuid default uuid_generate_v4() primary key,
  user_id                 uuid references profiles(id) on delete cascade not null,
  document_id             uuid references documents(id) on delete cascade,
  chunk_id                uuid references document_chunks(id) on delete cascade,
  content                 text not null,
  style_tags              text[] default '{}',
  character_slug          text,
  post_type               post_type default 'ai_generated',
  mentioned_characters    text[] default '{}',
  referenced_document_ids uuid[] default '{}',
  is_public               boolean default false not null,
  like_count              integer default 0 not null,
  save_count              integer default 0 not null,
  view_count              integer default 0 not null,
  created_at              timestamptz default now() not null
);

-- Idempotent column additions (safe to re-run on existing DB)
alter table posts add column if not exists character_slug          text;
alter table posts add column if not exists post_type               post_type default 'ai_generated';
alter table posts add column if not exists mentioned_characters    text[] default '{}';
alter table posts add column if not exists referenced_document_ids uuid[] default '{}';
alter table posts alter column document_id drop not null;
alter table posts alter column chunk_id    drop not null;

alter table posts enable row level security;

drop policy if exists "Users can view their own posts" on posts;
create policy "Users can view their own posts"
  on posts for select
  using (auth.uid() = user_id or is_public = true);

drop policy if exists "Users can insert their own posts" on posts;
create policy "Users can insert their own posts"
  on posts for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own posts" on posts;
create policy "Users can update their own posts"
  on posts for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own posts" on posts;
create policy "Users can delete their own posts"
  on posts for delete using (auth.uid() = user_id);

create index if not exists idx_posts_user_created   on posts (user_id, created_at desc);
create index if not exists idx_posts_public_created on posts (is_public, created_at desc);

-- =============================================
-- POST INTERACTIONS
-- =============================================
do $$ begin
  create type interaction_type as enum ('like', 'save', 'skip');
exception when duplicate_object then null;
end $$;

create table if not exists post_interactions (
  id         uuid default uuid_generate_v4() primary key,
  user_id    uuid references profiles(id) on delete cascade not null,
  post_id    uuid references posts(id) on delete cascade not null,
  type       interaction_type not null,
  created_at timestamptz default now() not null,
  unique(user_id, post_id, type)
);

alter table post_interactions enable row level security;

drop policy if exists "Users can view their own interactions" on post_interactions;
create policy "Users can view their own interactions"
  on post_interactions for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own interactions" on post_interactions;
create policy "Users can insert their own interactions"
  on post_interactions for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own interactions" on post_interactions;
create policy "Users can delete their own interactions"
  on post_interactions for delete using (auth.uid() = user_id);

create index if not exists idx_post_interactions_user_type on post_interactions (user_id, type);
create index if not exists idx_post_interactions_post_type on post_interactions (post_id, type);

create or replace function update_post_counts()
returns trigger as $$
begin
  if TG_OP = 'INSERT' then
    if NEW.type = 'like' then
      update posts set like_count = like_count + 1 where id = NEW.post_id;
    elsif NEW.type = 'save' then
      update posts set save_count = save_count + 1 where id = NEW.post_id;
    end if;
  elsif TG_OP = 'DELETE' then
    if OLD.type = 'like' then
      update posts set like_count = greatest(0, like_count - 1) where id = OLD.post_id;
    elsif OLD.type = 'save' then
      update posts set save_count = greatest(0, save_count - 1) where id = OLD.post_id;
    end if;
  end if;
  return coalesce(NEW, OLD);
end;
$$ language plpgsql security definer;

drop trigger if exists on_interaction_change on post_interactions;
create trigger on_interaction_change
  after insert or delete on post_interactions
  for each row execute procedure update_post_counts();

-- =============================================
-- POST VIEWS
-- =============================================
create table if not exists post_views (
  id              uuid default uuid_generate_v4() primary key,
  user_id         uuid references profiles(id) on delete cascade not null,
  post_id         uuid references posts(id) on delete cascade not null,
  read_duration_ms integer default 0,
  created_at      timestamptz default now() not null,
  unique(user_id, post_id)
);

alter table post_views enable row level security;

drop policy if exists "Users can view their own views" on post_views;
create policy "Users can view their own views"
  on post_views for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own views" on post_views;
create policy "Users can insert their own views"
  on post_views for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own views" on post_views;
create policy "Users can update their own views"
  on post_views for update using (auth.uid() = user_id);

create index if not exists idx_post_views_user on post_views (user_id);

create or replace function update_view_count()
returns trigger as $$
begin
  update posts set view_count = view_count + 1 where id = NEW.post_id;
  return NEW;
end;
$$ language plpgsql security definer;

drop trigger if exists on_new_view on post_views;
create trigger on_new_view
  after insert on post_views
  for each row execute procedure update_view_count();

-- =============================================
-- USER STYLE PREFERENCES
-- =============================================
create table if not exists user_style_preferences (
  user_id    uuid references profiles(id) on delete cascade not null,
  style_tag  text not null,
  score      float default 0.5 not null,
  updated_at timestamptz default now() not null,
  primary key (user_id, style_tag)
);

alter table user_style_preferences enable row level security;

drop policy if exists "Users can manage their own preferences" on user_style_preferences;
create policy "Users can manage their own preferences"
  on user_style_preferences for all using (auth.uid() = user_id);

-- =============================================
-- FOLLOWS (user ↔ user)
-- =============================================
create table if not exists follows (
  follower_id  uuid references profiles(id) on delete cascade not null,
  following_id uuid references profiles(id) on delete cascade not null,
  created_at   timestamptz default now() not null,
  primary key (follower_id, following_id),
  check (follower_id != following_id)
);

alter table follows enable row level security;

drop policy if exists "Follows are viewable by everyone" on follows;
create policy "Follows are viewable by everyone"
  on follows for select using (true);

drop policy if exists "Users can manage their own follows" on follows;
create policy "Users can manage their own follows"
  on follows for insert with check (auth.uid() = follower_id);

drop policy if exists "Users can delete their own follows" on follows;
create policy "Users can delete their own follows"
  on follows for delete using (auth.uid() = follower_id);

create index if not exists idx_follows_follower  on follows (follower_id);
create index if not exists idx_follows_following on follows (following_id);

-- =============================================
-- CHARACTER FOLLOWS (user ↔ fictional character)
-- Characters are identified by slug (not stored in DB),
-- so they use a separate table instead of the main follows table.
-- =============================================
create table if not exists character_follows (
  user_id        uuid references profiles(id) on delete cascade not null,
  character_slug text not null,
  created_at     timestamptz default now() not null,
  primary key (user_id, character_slug)
);

alter table character_follows enable row level security;

drop policy if exists "Character follows are viewable by everyone" on character_follows;
create policy "Character follows are viewable by everyone"
  on character_follows for select using (true);

drop policy if exists "Users can follow characters" on character_follows;
create policy "Users can follow characters"
  on character_follows for insert with check (auth.uid() = user_id);

drop policy if exists "Users can unfollow characters" on character_follows;
create policy "Users can unfollow characters"
  on character_follows for delete using (auth.uid() = user_id);

create index if not exists idx_character_follows_slug on character_follows (character_slug);
create index if not exists idx_character_follows_user on character_follows (user_id);

-- =============================================
-- CHARACTER USER FOLLOWS (fictional character → user profile)
-- Tracks which user profiles a character follows.
-- Maintained in sync con character_follows: cuando un usuario sigue
-- a un personaje, ese personaje lo sigue de vuelta automáticamente.
-- =============================================
create table if not exists character_user_follows (
  character_slug text not null,
  user_id        uuid references profiles(id) on delete cascade not null,
  created_at     timestamptz default now() not null,
  primary key (character_slug, user_id)
);

alter table character_user_follows enable row level security;

drop policy if exists "Character user follows are viewable by everyone" on character_user_follows;
create policy "Character user follows are viewable by everyone"
  on character_user_follows for select using (true);

drop policy if exists "Service role can manage character user follows" on character_user_follows;
create policy "Service role can manage character user follows"
  on character_user_follows for all using (true) with check (true);

create index if not exists idx_character_user_follows_slug on character_user_follows (character_slug);
create index if not exists idx_character_user_follows_user on character_user_follows (user_id);

-- =============================================
-- CUSTOM CHARACTERS (user-created fictional profiles)
-- =============================================
create table if not exists custom_characters (
  id           uuid default uuid_generate_v4() primary key,
  user_id      uuid references profiles(id) on delete cascade not null,
  name         text not null,
  username     text unique not null,
  bio          text not null,
  prompt       text not null,
  emoji        text default '🤖' not null,
  avatar_color text default 'bg-sky-700' not null,
  banner_color text default 'from-sky-950 via-zinc-900 to-sky-950' not null,
  created_at   timestamptz default now() not null,
  updated_at   timestamptz default now() not null
);

alter table custom_characters enable row level security;

drop policy if exists "Custom characters are viewable by everyone" on custom_characters;
create policy "Custom characters are viewable by everyone"
  on custom_characters for select using (true);

drop policy if exists "Users can create custom characters" on custom_characters;
create policy "Users can create custom characters"
  on custom_characters for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own custom characters" on custom_characters;
create policy "Users can update their own custom characters"
  on custom_characters for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own custom characters" on custom_characters;
create policy "Users can delete their own custom characters"
  on custom_characters for delete using (auth.uid() = user_id);

drop trigger if exists update_custom_characters_updated_at on custom_characters;
create trigger update_custom_characters_updated_at
  before update on custom_characters
  for each row execute procedure update_updated_at();

-- =============================================
-- CHARACTER COMMENTS (replies made by fictional characters on posts)
-- =============================================
create table if not exists character_comments (
  id             uuid default uuid_generate_v4() primary key,
  post_id        uuid references posts(id) on delete cascade not null,
  character_slug text not null,
  text           text not null,
  created_at     timestamptz default now() not null
);

alter table character_comments enable row level security;

drop policy if exists "Character comments are viewable" on character_comments;
create policy "Character comments are viewable"
  on character_comments for select
  using (exists (
    select 1 from posts
    where posts.id = character_comments.post_id
    and (posts.is_public = true or posts.user_id = auth.uid())
  ));

drop policy if exists "Users can insert character comments for their posts" on character_comments;
create policy "Users can insert character comments for their posts"
  on character_comments for insert
  with check (exists (
    select 1 from posts
    where posts.id = character_comments.post_id
    and posts.user_id = auth.uid()
  ));

create index if not exists idx_character_comments_slug    on character_comments (character_slug, created_at desc);
create index if not exists idx_character_comments_post_id on character_comments (post_id);

-- =============================================
-- USER COMMENTS ON POSTS
-- =============================================
create table if not exists post_comments (
  id         uuid default uuid_generate_v4() primary key,
  post_id    uuid references posts(id) on delete cascade not null,
  user_id    uuid references profiles(id) on delete cascade not null,
  content    text not null,
  created_at timestamptz default now() not null
);

alter table post_comments enable row level security;

drop policy if exists "Post comments viewable" on post_comments;
create policy "Post comments viewable"
  on post_comments for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from posts
      where posts.id = post_comments.post_id
      and (posts.is_public = true or posts.user_id = auth.uid())
    )
  );

drop policy if exists "Users can insert comments" on post_comments;
create policy "Users can insert comments"
  on post_comments for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own comments" on post_comments;
create policy "Users can delete their own comments"
  on post_comments for delete using (auth.uid() = user_id);

create index if not exists idx_post_comments_post_id on post_comments (post_id, created_at asc);

-- nullable column on character_comments: set when the reply is to a user comment (not the post itself)
-- Must be added after post_comments is created
alter table character_comments add column if not exists comment_id uuid references post_comments(id) on delete cascade;

-- Dynamic (AI-invented) character metadata — null for characters in the static CHARACTERS catalogue
alter table character_comments add column if not exists character_name        text;
alter table character_comments add column if not exists character_username     text;
alter table character_comments add column if not exists character_avatar_url   text;
alter table character_comments add column if not exists character_avatar_color text;

create index if not exists idx_character_comments_comment_id on character_comments (comment_id);

-- =============================================
-- EXAM QUESTIONS
-- =============================================
create table if not exists exam_questions (
  id             uuid default uuid_generate_v4() primary key,
  document_id    uuid references documents(id) on delete cascade not null,
  chunk_id       uuid references document_chunks(id) on delete set null,
  question       text not null,
  options        jsonb not null,
  correct_answer text not null,
  explanation    text,
  created_at     timestamptz default now() not null
);

alter table exam_questions enable row level security;

drop policy if exists "Users can view exam questions for their documents" on exam_questions;
create policy "Users can view exam questions for their documents"
  on exam_questions for select
  using (exists (
    select 1 from documents
    where documents.id = exam_questions.document_id
    and documents.user_id = auth.uid()
  ));

-- =============================================
-- EXAM SESSIONS
-- =============================================
create table if not exists exam_sessions (
  id           uuid default uuid_generate_v4() primary key,
  user_id      uuid references profiles(id) on delete cascade not null,
  document_id  uuid references documents(id) on delete cascade not null,
  score        integer default 0 not null,
  total        integer default 0 not null,
  completed_at timestamptz,
  created_at   timestamptz default now() not null
);

alter table exam_sessions enable row level security;

drop policy if exists "Users can manage their own exam sessions" on exam_sessions;
create policy "Users can manage their own exam sessions"
  on exam_sessions for all using (auth.uid() = user_id);

-- =============================================
-- EXAM ANSWERS
-- =============================================
create table if not exists exam_answers (
  id          uuid default uuid_generate_v4() primary key,
  session_id  uuid references exam_sessions(id) on delete cascade not null,
  question_id uuid references exam_questions(id) on delete cascade not null,
  answer      text not null,
  is_correct  boolean not null,
  created_at  timestamptz default now() not null
);

alter table exam_answers enable row level security;

drop policy if exists "Users can manage their own exam answers" on exam_answers;
create policy "Users can manage their own exam answers"
  on exam_answers for all
  using (exists (
    select 1 from exam_sessions
    where exam_sessions.id = exam_answers.session_id
    and exam_sessions.user_id = auth.uid()
  ));
