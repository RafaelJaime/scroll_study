import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/layout/Sidebar'
import RightPanel from '@/components/layout/RightPanel'
import { Toaster } from '@/components/ui/sonner'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto flex">
        <Sidebar profile={profile} />

        <main className="flex-1 min-h-screen border-r border-zinc-800 max-w-2xl">
          {children}
        </main>

        <RightPanel userId={user.id} />
      </div>
      <Toaster theme="dark" position="bottom-right" />
    </div>
  )
}
