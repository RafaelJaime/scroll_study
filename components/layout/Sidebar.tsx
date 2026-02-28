'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { BookOpen, Home, Search, FileText, GraduationCap, User, LogOut, Plus, Bookmark } from 'lucide-react'
import { clsx } from 'clsx'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import type { Profile } from '@/lib/supabase/types'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const navItems = [
  { href: '/feed', icon: Home, label: 'Inicio' },
  { href: '/explore', icon: Search, label: 'Explorar' },
  { href: '/saved', icon: Bookmark, label: 'Guardados' },
  { href: '/documents', icon: FileText, label: 'Documentos' },
  { href: '/exams', icon: GraduationCap, label: 'Exámenes' },
]

interface SidebarProps {
  profile: Profile | null
}

export default function Sidebar({ profile }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="sticky top-0 h-screen w-20 xl:w-64 flex flex-col justify-between py-4 px-2 xl:px-4 border-r border-zinc-800">
      {/* Logo */}
      <div>
        <Link href="/feed" className="flex items-center gap-3 p-3 rounded-full hover:bg-zinc-800 transition-colors mb-2 xl:mb-4">
          <BookOpen className="h-7 w-7 text-sky-400 shrink-0" />
          <span className="hidden xl:block text-xl font-bold text-white">ScrollStudy</span>
        </Link>

        {/* Navigation */}
        <nav className="space-y-1">
          {navItems.map(({ href, icon: Icon, label }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                'flex items-center gap-4 p-3 rounded-full transition-colors text-lg font-medium',
                pathname.startsWith(href)
                  ? 'text-white bg-zinc-800'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              )}
            >
              <Icon className="h-6 w-6 shrink-0" />
              <span className="hidden xl:block">{label}</span>
            </Link>
          ))}

          <Link
            href={profile ? `/profile/${profile.username}` : '/login'}
            className={clsx(
              'flex items-center gap-4 p-3 rounded-full transition-colors text-lg font-medium',
              profile && pathname.startsWith(`/profile/${profile.username}`)
                ? 'text-white bg-zinc-800'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            )}
          >
            <User className="h-6 w-6 shrink-0" />
            <span className="hidden xl:block">Perfil</span>
          </Link>
        </nav>

        {/* New document button */}
        <div className="mt-4">
          <Link href="/documents/new">
            <Button className="hidden xl:flex w-full bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-full h-12 text-base">
              Subir documento
            </Button>
            <Button size="icon" className="xl:hidden bg-sky-500 hover:bg-sky-400 text-white rounded-full h-12 w-12">
              <Plus className="h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* User menu */}
      {profile && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-3 p-3 rounded-full hover:bg-zinc-800 transition-colors w-full text-left">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarImage src={profile.avatar_url ?? undefined} />
                <AvatarFallback className="bg-sky-500 text-white text-sm">
                  {(profile.display_name ?? profile.username).slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="hidden xl:block min-w-0">
                <p className="text-sm font-semibold text-white truncate">{profile.display_name ?? profile.username}</p>
                <p className="text-xs text-zinc-500 truncate">@{profile.username}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="bg-zinc-900 border-zinc-700 text-white">
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-red-400 hover:text-red-300 cursor-pointer focus:bg-zinc-800 focus:text-red-300"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </aside>
  )
}
