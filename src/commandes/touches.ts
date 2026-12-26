export type Appareil = 'clavier' | 'manette' | 'doigts'

/** 0 : clic gauche. 1 : clic de la molette. 2 : clic droit. `molette` : un cran, dans un sens ou dans l'autre. */
export type BoutonDeSouris = 0 | 1 | 2 | 'molette'

/** Une touche du jeu : ce qu'elle demande, où elle est sur chaque appareil, et ce que l'accueil en dit. */
export interface Touche {
  /** Ce qu'elle demande : le nom que reçoivent `Pouvoirs.presser` et `Pouvoirs.garder`. Sans action, c'est une ligne d'aide et rien d'autre. */
  readonly action?: string
  /** Par sa place, la même sur tous les claviers (`KeyE`, `ShiftLeft`), ou par sa lettre (`r`), qui change de place d'un clavier à l'autre. */
  readonly clavier?: readonly string[]
  readonly souris?: BoutonDeSouris
  /** Les numéros de ses boutons, sur une manette classique. */
  readonly manette?: readonly number[]
  /** Ou bien deux autres actions, pressées ensemble à la manette. */
  readonly ensemble?: readonly [string, string]
  /** Son bouton rond sur un téléphone. `regarde` : le pouce qui le garde tourne aussi le regard. */
  readonly doigts?: { readonly id: string; readonly texte: string; readonly regarde?: true }
  /** Sa ligne sur l'accueil : ce qu'on presse, entre crochets si c'est une touche, puis ce que ça fait. */
  readonly aide?: Readonly<Partial<Record<Appareil, readonly [presse: string, effet: string]>>>
}

/** Bouger : pareil pour tous les persos. */
const BOUGER: readonly Touche[] = [
  { aide: { clavier: ['[Z][Q][S][D]', 'Courir'], manette: ['Manches', 'Courir à gauche, regarder à droite'], doigts: ['Pouce gauche', 'Courir'] } },
  { aide: { clavier: ['Souris', 'Regarder'], doigts: ['Pouce droit', 'Regarder'] } },
  {
    action: 'saut',
    clavier: ['Space'],
    manette: [0],
    aide: {
      clavier: ['[Espace]', 'Sauter, puis encore une fois en l’air. Gardé à l’arrêt : super saut'],
      manette: ['[A][✕]', 'Sauter, puis encore une fois en l’air. Gardé à l’arrêt : super saut'],
      doigts: ['Bouton Saut', 'Une deuxième fois en l’air aussi. Gardé à l’arrêt : super saut'],
    },
  },
  {
    action: 'glisse',
    clavier: ['ControlLeft', 'ControlRight', 'KeyC'],
    manette: [1],
    aide: { clavier: ['[Ctrl] ou [C]', 'Glisser, ou lâcher prise'], manette: ['[B][○]', 'Glisser, ou lâcher prise'], doigts: ['Bouton Glisse', 'Glisser, ou lâcher prise'] },
  },
]
/** La page : pareil pour tous, aussi. */
const PAGE: readonly Touche[] = [
  { action: 'menu', clavier: ['Tab', 'Escape'], manette: [9], aide: { clavier: ['[Tab]', 'Réglages'], manette: ['[Start]', 'Réglages'] } },
  { action: 'carte', clavier: ['n'], manette: [17], aide: { clavier: ['[N]', 'La carte du quartier'], manette: ['Pavé tactile', 'La carte du quartier'] } },
  { action: 'retour', clavier: ['r'], manette: [8], aide: { clavier: ['[R]', 'Revenir au départ'], manette: ['[Select]', 'Revenir au départ'] } },
  { action: 'perso', clavier: ['p'], aide: { clavier: ['[P]', 'Changer de perso'] } },
  { action: 'son', clavier: ['m'], aide: { clavier: ['[M]', 'Son'] } },
]

const COMMUNES: ReadonlySet<string | undefined> = new Set([...BOUGER, ...PAGE].flatMap(({ action }) => action ?? []))
/** Vrai pour une action que tous les persos partagent. */
export const estCommune = (action: string): boolean => COMMUNES.has(action)

/**
 * Toutes les touches d'un perso : celles de tout le monde, avec les siennes au milieu.
 * S'il donne un autre sens à l'une des premières, il ne fait que récrire son aide : elle reste à la même place pour tous.
 * Deux actions sur la même touche sont une erreur du programme.
 */
export function reunir(siennes: readonly Touche[] = []): readonly Touche[] {
  const recrites = siennes.filter(({ action }) => action !== undefined && estCommune(action))
  const toutes = [
    ...BOUGER.map((touche) => ({ ...touche, aide: { ...touche.aide, ...recrites.find(({ action }) => action === touche.action)?.aide } })),
    ...siennes.filter((touche) => !recrites.includes(touche)),
    ...PAGE,
  ]
  const deplacee = recrites.find(({ clavier, souris, manette, doigts }) => clavier || souris !== undefined || manette || doigts)
  if (deplacee) throw new Error(`« ${deplacee.action} » est à tous les persos : un seul ne peut pas la changer de place`)
  const prises = new Map<string, string>()
  for (const { action, clavier = [], souris, manette = [] } of toutes) {
    if (action === undefined) continue
    for (const place of [...clavier, ...(souris === undefined ? [] : [`souris ${souris}`]), ...manette.map((numero) => `manette ${numero}`)]) {
      const autre = prises.get(place)
      if (autre !== undefined) throw new Error(`« ${autre} » et « ${action} » sont sur la même touche : ${place}`)
      prises.set(place, action)
    }
  }
  return toutes
}
