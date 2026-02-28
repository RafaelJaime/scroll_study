export interface Character {
  slug: string
  name: string
  username: string
  bio: string
  emoji: string
  avatarUrl: string
  bannerColor: string
  avatarColor: string
}

export const CHARACTERS: Character[] = [
  {
    slug: 'batman',
    name: 'Batman',
    username: 'batman',
    bio: 'Detective. Vigilante. Estoy en guerra contra el crimen de Gotham. Preparado para cualquier cosa. No tengo poderes, solo voluntad y preparación.',
    emoji: '🦇',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=batman&backgroundColor=27272a&eyebrows=variant08&eyes=variant17',
    bannerColor: 'from-zinc-900 via-zinc-800 to-zinc-900',
    avatarColor: 'bg-zinc-700',
  },
  {
    slug: 'darth-vader',
    name: 'Darth Vader',
    username: 'darth_vader',
    bio: 'Señor Sith. Ex Jedi. Padre. La ignorancia es debilidad, y la debilidad no es una opción. Aprende o cae.',
    emoji: '⚫',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=darth-vader&backgroundColor=1c0505&eyebrows=variant06&eyes=variant21',
    bannerColor: 'from-red-950 via-zinc-900 to-black',
    avatarColor: 'bg-red-950',
  },
  {
    slug: 'yoda',
    name: 'Yoda',
    username: 'maestro_yoda',
    bio: '900 años tengo. Mucho he aprendido. Más queda por aprender aún. El camino del conocimiento, sin fin es.',
    emoji: '🟢',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=yoda-master&backgroundColor=14532d&eyebrows=variant10&eyes=variant12',
    bannerColor: 'from-green-950 via-zinc-900 to-green-950',
    avatarColor: 'bg-green-900',
  },
  {
    slug: 'sherlock-holmes',
    name: 'Sherlock Holmes',
    username: 'sherlock_holmes',
    bio: 'Detective consultor. 221B Baker Street. El mundo está lleno de cosas obvias que nadie por casualidad observa.',
    emoji: '🔍',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=sherlock-holmes&backgroundColor=451a03&eyebrows=variant04&eyes=variant09',
    bannerColor: 'from-amber-950 via-zinc-900 to-amber-950',
    avatarColor: 'bg-amber-900',
  },
  {
    slug: 'hermione-granger',
    name: 'Hermione Granger',
    username: 'hermione_granger',
    bio: 'Bruja. Graduada con honores en Hogwarts. Los libros y la inteligencia son las armas más poderosas que existen.',
    emoji: '✨',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=hermione-granger&backgroundColor=3b0764&hair=long16&eyebrows=variant01',
    bannerColor: 'from-purple-950 via-zinc-900 to-purple-950',
    avatarColor: 'bg-purple-900',
  },
  {
    slug: 'don-quijote',
    name: 'Don Quijote',
    username: 'don_quijote_lm',
    bio: 'Caballero andante de La Mancha. He leído todos los libros de caballería. ¡Sáncho, ensilla a Rocinante!',
    emoji: '⚔️',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=don-quijote&backgroundColor=422006&eyebrows=variant05&eyes=variant14',
    bannerColor: 'from-yellow-950 via-zinc-900 to-yellow-950',
    avatarColor: 'bg-yellow-900',
  },
  {
    slug: 'gandalf',
    name: 'Gandalf',
    username: 'gandalf_el_gris',
    bio: 'Mago. Viajero. Ni tarde ni temprano, llego exactamente cuando debo. Istari de la Orden. Portador de Narya.',
    emoji: '🧙',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=gandalf-grey&backgroundColor=334155&eyebrows=variant03&eyes=variant16',
    bannerColor: 'from-slate-800 via-zinc-900 to-slate-800',
    avatarColor: 'bg-slate-700',
  },
  {
    slug: 'homer-simpson',
    name: 'Homer Simpson',
    username: 'homer_j_simpson',
    bio: 'Operador de seguridad nuclear en Springfield. Padre de familia. Inspector de calidad de donuts.',
    emoji: '🍩',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=homer-simpson&backgroundColor=854d0e&eyebrows=variant02&eyes=variant11',
    bannerColor: 'from-yellow-900 via-zinc-900 to-yellow-900',
    avatarColor: 'bg-yellow-800',
  },
  {
    slug: 'rick-sanchez',
    name: 'Rick Sanchez',
    username: 'rick_c137',
    bio: 'Científico más inteligente del universo. C-137. Fundador del Consejo de Ricks. Wubba lubba dub dub.',
    emoji: '🧪',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=rick-sanchez&backgroundColor=164e63&eyebrows=variant07&eyes=variant20',
    bannerColor: 'from-cyan-950 via-zinc-900 to-cyan-950',
    avatarColor: 'bg-cyan-900',
  },
  {
    slug: 'loki',
    name: 'Loki',
    username: 'loki_odinson',
    bio: 'Dios del engaño. Príncipe de Asgard. He leído todos los libros de la biblioteca de Odin. El conocimiento es el arma más afilada.',
    emoji: '🐍',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=loki-asgard&backgroundColor=064e3b&eyebrows=variant09&eyes=variant18',
    bannerColor: 'from-emerald-950 via-zinc-900 to-emerald-950',
    avatarColor: 'bg-emerald-900',
  },
  {
    slug: 'jar-jar-binks',
    name: 'Jar Jar Binks',
    username: 'jar_jar_binks',
    bio: 'Representante Gungan del Senado Galáctico. Mesa bombad clumsy but always trying. Exnay on the negativity!',
    emoji: '👾',
    avatarUrl: 'https://api.dicebear.com/9.x/adventurer/svg?seed=jar-jar-binks&backgroundColor=7c2d12&eyebrows=variant11&eyes=variant15',
    bannerColor: 'from-orange-950 via-zinc-900 to-orange-950',
    avatarColor: 'bg-orange-900',
  },
]

export function getCharacter(slug: string): Character | undefined {
  return CHARACTERS.find((c) => c.slug === slug)
}

export function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}
