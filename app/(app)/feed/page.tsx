import { createClient } from '@/lib/supabase/server'
import InfiniteFeed from '@/components/feed/InfiniteFeed'

export default async function FeedPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = user
    ? await supabase
        .from('profiles')
        .select('username, display_name, avatar_url')
        .eq('id', user.id)
        .single()
    : { data: null }

  return (
    <div>
      {/* Header */}
      <div className="sticky top-0 z-10 backdrop-blur-md bg-black/80 border-b border-zinc-800 px-4 py-3">
        <h1 className="text-xl font-bold text-white">Para ti</h1>
      </div>

      <InfiniteFeed profile={profile} />
    </div>
  )
}
