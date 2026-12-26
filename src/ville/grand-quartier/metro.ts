import type { Element, Lampe, Matiere, Metro } from '../elements'
import { boite, cylindre } from '../formes'
import { banc, escalier } from '../pieces'
import { enseigne, type Facade, type Morceau, morceau } from '../rue'
import { BORDS, BOUCHES, enX, enZ, METRO, TROTTOIR } from './plan'

/**
 * Le métro : deux voies toutes droites sous le quartier, deux stations, et trois escaliers pour y descendre.
 * Entre les stations, on marche sur les rails. Des passages relient les deux tunnels.
 */

const X = enX(METRO.u)
const { quai: DEMI_QUAI, mur: MUR, bas: BAS, demiStation: DEMI } = METRO
/** Le dessus du quai, au niveau du plancher des rames. */
const QUAI = BAS + 1.12
/** Le dessous du plafond, et la dalle du quartier juste au-dessus. */
const PLAFOND = -1.3
/** Là où le tunnel s'arrête, dans le noir. */
const [SUD, NORD] = [enZ(BORDS.sud + 8), enZ(BORDS.nord - 8)]
const STATIONS = METRO.stations.map(enZ) as [number, number]
/** Le mur du milieu, entre deux stations, et les passages qui le percent. */
const SEPARATION = 2.9
const PASSAGE = 2.6
/** Au bout du quai, les marches, et la place d’y venir depuis les rails. */
const DEGAGE = 4.6
const DECOR = { role: 'decor', fin: true } as const

export const LIGNE: Metro = {
  de: SUD,
  a: NORD,
  voies: [{ x: X - METRO.voie, sens: 1 }, { x: X + METRO.voie, sens: -1 }],
  stations: STATIONS,
  bas: BAS,
}

/** Une boîte qui va d'un z à l'autre. */
const long = (dx: number, bas: number, haut: number, large: number, de: number, a: number, matiere: Matiere, plus = {}): Element =>
  boite([X + dx, bas, (de + a) / 2], [large, haut - bas, a - de], matiere, plus)

/** Le gros œuvre : le sol des voies, les murs, le plafond, les rails. */
function tunnel(): Element[] {
  const elements: Element[] = [
    long(0, BAS - 1, BAS, 2 * MUR + 1, SUD - 60, NORD + 60, 'asphalte'),
    ...[-1, 1].map((cote) => long(cote * (MUR + 0.25), BAS, PLAFOND + 0.3, 0.5, SUD - 60, NORD + 60, 'beton')),
    // Autour du tunnel, la terre : sans elle, un dash à travers le mur tomberait dans le vide.
    ...([[enX(BORDS.ouest) - X, -MUR - 0.5], [MUR + 0.5, enX(BORDS.est) - X]] as const).map(([de, a]) => long((de + a) / 2, BAS, -1.02, a - de, SUD - 4, NORD + 4, 'beton', { role: 'invisible' })),
    ...[-1, 1].flatMap((cote) => [-0.72, 0.72].map((d) => long(cote * METRO.voie + d, BAS, BAS + 0.14, 0.1, SUD - 60, NORD + 60, 'metal', DECOR))),
    // Au bout, le noir.
    ...[SUD, NORD].flatMap((z) => [boite([X, BAS, z], [2 * MUR, PLAFOND - BAS, 0.3], 'encre', DECOR), boite([X, BAS, z + (z === SUD ? 2 : -2)], [2 * MUR, PLAFOND - BAS, 0.4], 'mur', { role: 'limite' })]),
  ]
  for (let z = SUD + 1; z < NORD; z += 3) for (const cote of [-1, 1]) elements.push(boite([X + cote * METRO.voie, BAS, z], [2.5, 0.07, 0.5], 'briqueSombre', DECOR))
  // Le plafond s'ouvre au-dessus de chaque escalier.
  const trous = BOUCHES.map(({ haut, bas }) => [enZ(Math.min(haut, bas)), enZ(Math.max(haut, bas))] as const).sort((un, autre) => un[0] - autre[0])
  let de = SUD - 60
  for (const [debut, fin] of [...trous, [NORD + 60, NORD + 60] as const]) {
    elements.push(long(0, PLAFOND, -1, 2 * MUR + 1, de, debut, 'beton'))
    if (fin > debut) for (const cote of [-1, 1]) elements.push(long((cote * (MUR + 0.5 + 1.6)) / 2, PLAFOND, -1, MUR + 0.5 - 1.6, debut, fin, 'beton'))
    de = fin
  }
  return elements
}

/** Entre les stations : deux tunnels, des arceaux, et un passage de temps en temps. */
function interieur(de: number, a: number): { elements: Element[]; lampes: Lampe[] } {
  const elements: Element[] = []
  const lampes: Lampe[] = []
  const nombre = Math.max(1, Math.floor((a - de) / 32))
  let debut = de
  for (let i = 0; i <= nombre; i++) {
    const milieu = i < nombre ? de + ((i + 0.5) / nombre) * (a - de) : a + PASSAGE
    elements.push(long(0, BAS, PLAFOND, 2 * SEPARATION, debut, Math.min(a, milieu - PASSAGE / 2), 'beton'))
    debut = milieu + PASSAGE / 2
    if (i < nombre) lampes.push({ x: X, y: PLAFOND - 0.5, z: milieu, matiere: 'neonRouge', force: 0.8, portee: 13, cap: 0, penche: 88 })
    if (i < nombre) elements.push(boite([X, PLAFOND - 0.3, milieu], [1.2, 0.12, 0.2], 'neonRouge', DECOR))
  }
  for (let z = de + 5; z < a - 3; z += 11) {
    for (const cote of [-1, 1]) {
      elements.push(boite([X + cote * (MUR - 0.12), BAS, z], [0.24, PLAFOND - BAS, 0.4], 'briqueSombre', DECOR))
      elements.push(boite([X + cote * METRO.voie, PLAFOND - 0.24, z], [2 * (MUR - METRO.voie), 0.24, 0.4], 'briqueSombre', DECOR))
      elements.push(boite([X + cote * (MUR - 0.16), BAS + 2.5, z + 5.5], [0.16, 0.14, 1.3], 'neonJaune', DECOR))
      lampes.push({ x: X + cote * (MUR - 0.5), y: BAS + 2.6, z: z + 5.5, matiere: 'neonJaune', force: 0.75, portee: 14, cap: -cote * 90, penche: 20 })
    }
  }
  return { elements, lampes }
}

/** Une station : son quai au milieu, ses colonnes, ses néons, et son nom sur les murs. */
function station(z: number, nom: string, couleur: Matiere, bouches: readonly (readonly [number, number])[]): Morceau[] {
  const [de, a] = [z - DEMI, z + DEMI]
  const elements: Element[] = [
    long(0, BAS, QUAI - 0.12, 2 * DEMI_QUAI - 0.3, de, a, 'beton'),
    long(0, QUAI - 0.12, QUAI, 2 * DEMI_QUAI, de, a, 'trottoir'),
    ...[-1, 1].flatMap((cote) => [
      long(cote * (DEMI_QUAI - 0.35), QUAI, QUAI + 0.012, 0.28, de, a, 'jaune', DECOR),
      // Les murs d'en face sont carrelés jusqu'à une bande de néon.
      long(cote * (MUR - 0.06), BAS + 1.1, PLAFOND - 1.5, 0.12, de, a, 'mur', DECOR),
      long(cote * (MUR - 0.1), PLAFOND - 1.5, PLAFOND - 1.34, 0.2, de, a, couleur, DECOR),
      long(cote * (MUR - 0.1), BAS + 0.9, BAS + 1.1, 0.2, de, a, 'corail', DECOR),
      long(cote * 2.5, PLAFOND - 0.16, PLAFOND - 0.04, 0.22, de + 2, a - 2, 'neonBlanc', DECOR),
    ]),
  ]
  // De quoi remonter depuis les voies, à chaque bout du quai.
  for (const [bout, cap] of [[de, 0], [a, 180]] as const) {
    for (const cote of [-1, 1]) elements.push(...escalier(X + cote * 2.2, bout + (cap ? 2 : -2), cap, BAS, QUAI, 2, 1.4))
  }
  const morceaux: Morceau[] = []
  const lampes: Lampe[] = []
  const dansUnEscalier = (la: number) => bouches.some(([b1, b2]) => la > Math.min(b1, b2) - 4 && la < Math.max(b1, b2) + 4)
  for (let i = 0; i < 8; i++) {
    const la = de + 3 + (i * (2 * DEMI - 6)) / 7
    for (const cote of [-1, 1]) {
      elements.push(cylindre([X + cote * 2.1, QUAI, la], 0.24, PLAFOND - QUAI, 'mur', { fin: true }), cylindre([X + cote * 2.1, QUAI, la], 0.28, 0.5, 'corail', DECOR))
    }
    if (i % 2 === 0 && !dansUnEscalier(la + 2)) elements.push(...banc(X, la + 2, 90, QUAI))
    if (i % 2) for (const cote of [-1, 1]) lampes.push({ x: X + cote * 2.6, y: PLAFOND - 0.35, z: la, matiere: 'neonBlanc', force: 1.1, portee: 15, cap: cote * 90, penche: 62 })
  }
  morceaux.push(morceau({ elements, lampes }))
  for (const cote of [-1, 1]) {
    for (const d of [-12, 12]) {
      const mur: Facade = { x: X + cote * (MUR - 0.12), z: z + d, cap: -cote * 90, largeur: 20 }
      morceaux.push(enseigne(mur, 0, BAS + 3.05, nom, 0.9, couleur, 0.8))
    }
  }
  return morceaux
}

/** Une bouche de métro : l'escalier, son garde-corps, et son enseigne. */
function bouche({ haut, bas }: { haut: number; bas: number }): Morceau[] {
  const sens = Math.sign(haut - bas)
  const [z1, z2] = [enZ(haut), enZ(bas)]
  const cap = sens > 0 ? 0 : 180
  const [milieu, longueur] = [(z1 + z2) / 2, Math.abs(z1 - z2)]
  const elements: Element[] = [
    ...escalier(X, z2, cap, QUAI, TROTTOIR, longueur, 3.2, 'beton', false),
    // Les murs de la fosse, jusque sous le plafond, puis le garde-corps.
    ...[-1, 1].flatMap((cote) => [
      boite([X + cote * 1.75, PLAFOND, milieu], [0.3, TROTTOIR + 0.95 - PLAFOND, longueur], 'mur'),
      boite([X + cote * 1.75, TROTTOIR + 0.95, milieu], [0.42, 0.12, longueur + 0.1], 'corail'),
    ]),
    boite([X, PLAFOND, z2 - sens * 0.15], [3.8, TROTTOIR + 0.95 - PLAFOND, 0.3], 'mur'),
    boite([X, TROTTOIR + 0.95, z2 - sens * 0.15], [3.92, 0.12, 0.42], 'corail'),
    ...[-1, 1].map((cote) => boite([X + cote * 1.75, TROTTOIR, z1 + sens * 0.2], [0.36, 3.4, 0.36], 'metal')),
    boite([X, TROTTOIR + 3.4, z1 + sens * 0.2], [4.2, 0.24, 0.5], 'metal'),
  ]
  const entree: Facade = { x: X, z: z1 + sens * 0.3, cap, largeur: 4 }
  return [
    morceau({ elements, lampes: [{ x: X, y: PLAFOND - 0.6, z: milieu, matiere: 'neonBlanc', force: 0.9, portee: 13, cap: cap + 180, penche: 40 }] }),
    enseigne(entree, 0, TROTTOIR + 4.45, 'METRO', 0.85, 'neonCyan', 1.1),
    enseigne({ ...entree, z: z1 + sens * 0.1, cap: cap + 180 }, 0, TROTTOIR + 4.45, 'METRO', 0.85, 'neonCyan', 0.3),
  ]
}

export function metro(): Morceau[] {
  const [sud, nord] = STATIONS
  const troncons = [interieur(SUD, sud - DEMI - DEGAGE), interieur(sud + DEMI + DEGAGE, nord - DEMI - DEGAGE), interieur(nord + DEMI + DEGAGE, NORD)]
  const cages = BOUCHES.map(({ haut, bas }) => [enZ(haut), enZ(bas)] as const)
  return [
    morceau({ elements: tunnel() }),
    ...troncons.map(morceau),
    ...station(sud, 'PLACE', 'neonCyan', cages),
    ...station(nord, 'HAUTE VILLE', 'neonRose', cages),
    ...BOUCHES.flatMap(bouche),
  ]
}
