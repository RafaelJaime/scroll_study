import { redirect } from 'next/navigation'

// /profiles ahora es para perfiles reales de usuario.
// Los personajes de IA están en /characters.
export default function ProfilesPage() {
  redirect('/characters')
}
