import { enRadians, hasard } from '../../commun/maths'
import type { Commerce, Element, Matiere } from '../elements'
import { boite, climatiseur, gouttiere, pente, reservoir } from '../formes'
import { distributeur, echafaudage, linge, panneau, passerelle, rebuts, terrasse } from '../pieces'
import { Plan } from '../reseau'
import { antenne, applique, batir, benne, boutique, cable, type Cote, devant, drapeau, enseigne, escalierDeSecours, type Facade, facade, type Morceau, morceau, porte, sommet } from '../rue'
import { type Bati, IMMEUBLES, type Vie } from './immeubles'
import { BORDS, enX, enZ, PORCHE, RESEAU, TROTTOIR } from './plan'

/**
 * Habille chaque immeuble selon ce qu'il a devant lui.
 * Sur la rue : des vitrines, des enseignes. Sur une ruelle : des escaliers de secours, des climatiseurs, des bennes. Sur le toit : de quoi courir et se cacher.
 */

const plan = new Plan(RESEAU)
const COTES = ['est', 'ouest', 'nord', 'sud'] as const satisfies readonly Cote[]
const NEONS: readonly Matiere[] = ['neonRose', 'neonCyan', 'neonJaune', 'neonVert', 'neonRouge']
const STORES: readonly Matiere[] = ['corail', 'jaune', 'violet', 'corail', 'verreAuto', 'bordeauxAuto']

/** Ce qu'on lit à la bombe sur les murs de derrière. */
const TAGS = ['INK', 'ZERO', 'NOVA', 'KO', 'RUN', 'OSKO', 'VLAM', 'FLY', '404', 'YOLK', 'RUSH', 'MIAOU', 'HAUT', 'PLIC'] as const
const COULEURS: readonly Matiere[] = ['corail', 'violet', 'jaune', 'mur', 'bleuAuto', 'vertAuto']

/** Ce qui est écrit en néon, selon le coin. */
const NOMS: Record<Vie, readonly string[]> = {
  restos: ['RAMEN', 'PIZZA', 'SUSHI', 'TACOS', 'WOK', 'BURGER', 'CURRY', 'DINER', 'GRILL', 'NOODLES', 'KEBAB', 'BAO', 'CAFE', 'TAPAS', 'BBQ', 'DIM SUM'],
  sorties: ['ARCADE', 'DISCO', 'JAZZ', 'CINEMA', 'KARAOKE', 'BAR', 'BOWLING', 'CLUB', 'LIVE', 'BILLARD', 'TATOO', 'COMEDY', 'VINYL', 'ROCK'],
  centre: ['HOTEL', 'BANK', 'OPTIC', 'MODE', 'RADIO', 'PRESSE', 'VOYAGE', 'STUDIO', 'GALERIE', 'MUSIC', 'CAFE', 'PHOTO', 'SPORT'],
  logements: ['24H', 'LAVERIE', 'MOTEL', 'CAFE', 'FLEURS', 'COIFFEUR', 'PAIN', 'PRESSING', 'LIVRES', 'MARKET', 'PHARMA', 'TEA', 'VELO'],
  ateliers: ['GARAGE', 'PNEUS', 'STOCK', 'BOXE', 'MOTOS', 'DEPOT', 'GYM', 'SKATE', 'USINE', 'PRINT'],
}
const prochains: Record<Vie, number> = { restos: 0, sorties: 0, centre: 0, logements: 0, ateliers: 0 }
const nommer = (vie: Vie): string => NOMS[vie][prochains[vie]++ % NOMS[vie].length]!

/** Est-on dans cet immeuble, vu d'en haut ? */
function dedans({ x, z, cap = 0 }: Bati, px: number, pz: number): boolean {
  const [dx, dz] = [px - (x[0] + x[1]) / 2, pz - (z[0] + z[1]) / 2]
  const angle = (cap * Math.PI) / 180
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return Math.abs(dx * c - dz * s) < (x[1] - x[0]) / 2 && Math.abs(dx * s + dz * c) < (z[1] - z[0]) / 2
}

const AU_SOL = IMMEUBLES.filter(({ bas = 0 }) => bas === 0)
/** L'immeuble qui est là, s'il y en a un. */
export const batiEn = (x: number, z: number, sauf?: Bati, parmi: readonly Bati[] = AU_SOL): Bati | undefined => parmi.find((un) => un !== sauf && dedans(un, x, z))

/** Une façade, et ce qu'elle a devant elle. */
interface Mur {
  readonly bati: Bati
  readonly cote: Cote
  readonly mur: Facade
  readonly sur: 'rue' | 'ruelle' | 'cour'
  /** L'espace devant, jusqu'au mur d'en face. */
  readonly ecart: number
  readonly face: Bati | undefined
  /** La largeur du trottoir de la rue la plus proche. */
  readonly trottoir: number
}

/** Jusqu'où regarde une façade. */
const REGARD = 14
function regarder(bati: Bati, cote: Cote): Mur | null {
  const mur = facade(bati, cote)
  // Au bord du quartier, elle ne regarde que le noir : personne ne la verra.
  const [bx, , bz] = devant(mur, 0, 0, 2)
  if (bx < enX(BORDS.ouest) || bz < enZ(BORDS.sud) || bz > enZ(BORDS.nord)) return null
  const proches = AU_SOL.filter((un) => un !== bati && Math.hypot((un.x[0] + un.x[1]) / 2 - mur.x, (un.z[0] + un.z[1]) / 2 - mur.z) < 40)
  let [ecart, face]: [number, Bati | undefined] = [REGARD, undefined]
  for (const part of [-0.42, -0.2, 0, 0.2, 0.42]) {
    for (let loin = 0.3; loin < ecart; loin += 0.3) {
      const [x, , z] = devant(mur, part * mur.largeur, 0, loin)
      const autre = batiEn(x, z, bati, proches)
      if (autre) [ecart, face] = [loin, autre]
    }
  }
  if (ecart < 2) return null
  const [x, , z] = devant(mur, 0, 0, 0.6)
  const { bord, trottoir } = plan.ecart(x, z)
  return { bati, cote, mur, ecart, face, trottoir, sur: bord < trottoir + 2.4 ? 'rue' : ecart < 9 ? 'ruelle' : 'cour' }
}

/** Ce qu'il reste de place le long d'une façade. */
class Place {
  private readonly pris: [number, number][] = []
  constructor(
    private readonly demi: number,
    private readonly tirage: () => number,
  ) {}

  /** Réserve cette largeur au hasard. Rien s'il n'y a plus de place. */
  prendre(large: number): number | null {
    const loin = this.demi - 0.5 - large / 2
    if (loin < 0) return null
    for (let essai = 0; essai < 7; essai++) {
      const ou = (this.tirage() * 2 - 1) * loin
      if (this.reserver(ou, large)) return ou
    }
    return null
  }

  /** Réserve cet endroit précis, s'il est libre. */
  reserver(ou: number, large: number): boolean {
    if (this.pris.some(([de, a]) => ou + large / 2 > de && ou - large / 2 < a)) return false
    this.pris.push([ou - large / 2, ou + large / 2])
    return true
  }
}

/** Au bord du quartier, un immeuble enjambe chaque rue. */
function sousUnPorche(x: number, _: number, z: number): boolean {
  const bord = Math.min(x - enX(BORDS.ouest), z - enZ(BORDS.sud), enZ(BORDS.nord) - z)
  const { bord: rue, trottoir } = plan.ecart(x, z)
  return bord < PORCHE + 1.5 && rue < trottoir + 0.6
}

/** Une gouttière qui monte au toit, et ce qu'il faut savoir pour l'essayer. */
export interface Gouttiere {
  bati: Bati
  cote: Cote
  u: number
}
export const GOUTTIERES: Gouttiere[] = []
/** Les vitrines devant lesquelles un trottoir assez large est dégagé. */
export const COMMERCES: Commerce[] = []

/** Un rideau de fer, avec ses lames. */
const rideau = (mur: Facade, cote: number, large: number): Element[] => [
  boite(devant(mur, cote, 0, 0.03), [large, 3.1, 0.14], 'metal', { cap: mur.cap, role: 'decor', fin: true }),
  ...[0.5, 1, 1.5, 2, 2.5].map((y) => boite(devant(mur, cote, y, 0.09), [large, 0.05, 0.1], 'encre', { cap: mur.cap, role: 'decor', fin: true })),
  boite(devant(mur, cote, 3.1, 0.14), [large + 0.4, 0.34, 0.36], 'encre', { cap: mur.cap, role: 'decor', fin: true }),
]

function habiller({ bati, cote, mur, sur, ecart, face, trottoir }: Mur): Morceau[] {
  const tirage = hasard(7000 + bati.graine * 4 + COTES.indexOf(cote))
  const { vie, haut } = bati
  const pris = <T,>(liste: readonly T[]): T => liste[Math.floor(tirage() * liste.length)]!
  const [sol, etages] = [new Place(mur.largeur / 2, tirage), new Place(mur.largeur / 2, tirage)]
  const morceaux: Morceau[] = []
  const poser = (elements: Element[]) => morceaux.push(morceau({ elements }))
  const base = sur === 'rue' ? TROTTOIR : 0
  let monte = false

  const secours = (chance: number) => {
    if (haut < 10 || ecart < 2.9 || tirage() > chance) return
    const ou = etages.prendre(5.4)
    if (ou !== null) poser(escalierDeSecours(mur, ou, haut))
  }
  const descente = (chance: number) => {
    if (tirage() > chance) return
    const ou = etages.prendre(1.2)
    // Rien ne doit gêner celui qui monte, ni celui qui arrive : pas même le flanc d'un porche.
    if (ou === null || sousUnPorche(...devant(mur, ou, 0, 1)) || !sol.reserver(ou, 1.9)) return
    const [x, , z] = devant(mur, ou, 0, 0)
    monte = true
    GOUTTIERES.push({ bati, cote, u: ou })
    poser(gouttiere(x, z, sommet(bati) - 0.1, mur.cap))
  }

  if (sur === 'rue') {
    secours(vie === 'centre' ? 0.1 : 0.3)
    descente(0.42)
    // Le nom de l'immeuble, en grand au-dessus de la rue.
    const bavard = { restos: 0.75, sorties: 0.95, centre: 0.32, logements: 0.24, ateliers: 0.22 }[vie]
    if (haut > 11 && tirage() < bavard) {
      const texte = nommer(vie)
      const taille = Math.min(1.1 + tirage() * 0.5, (haut - 7) / (texte.length * 1.22 + 0.5))
      const long = texte.length * taille * 1.22 + taille * 0.5
      const ou = etages.prendre(2.4)
      if (ou !== null && taille > 0.8) morceaux.push(drapeau(mur, ou, 5.6 + long + tirage() * Math.max(0, Math.min(10, haut - 7 - long)), texte, taille, pris(NEONS), 1.1 + taille * 0.15))
    }
    if (vie === 'ateliers') {
      const large = 3.4 + tirage() * 1.6
      const ou = sol.prendre(large + 0.6)
      if (ou !== null) {
        poser(rideau(mur, ou, large))
        if (tirage() < 0.6) morceaux.push(enseigne(mur, ou, 4.9, nommer(vie), 0.85, pris(NEONS), 0.9))
        else morceaux.push(applique(mur, ou, 4.2, 'neonJaune'))
      }
      const entree = sol.prendre(2.2)
      if (entree !== null) poser(porte(mur, entree))
    } else {
      const entree = tirage() < 0.75 ? sol.prendre(2.2) : null
      if (entree !== null) poser(porte(mur, entree))
      const commerces = { restos: 3, sorties: 2, centre: 2, logements: tirage() < 0.45 ? 1 : 0 }[vie]
      for (let i = 0; i < commerces; i++) {
        const large = 4.2 + tirage() * (vie === 'centre' ? 4.5 : 3)
        const ou = sol.prendre(large + 0.8)
        if (ou === null) continue
        poser(boutique(mur, ou, large, pris(STORES)))
        const texte = nommer(vie)
        const taille = Math.min(1.15, large / (texte.length * 0.98 + 0.8))
        if (tirage() < (vie === 'centre' ? 0.5 : 0.85)) morceaux.push(enseigne(mur, ou, 4.6 + taille * 0.85, texte, taille, pris(NEONS)))
        if (vie === 'restos' && tirage() < 0.6) poser(terrasse(mur, ou, 2, base, pris(['jaune', 'mur', 'violet'] as const)))
        else if (trottoir > 2.8 && !sousUnPorche(...devant(mur, ou, 0, 1))) {
          const [x, , z] = devant(mur, ou, 0, 0)
          COMMERCES.push({ x, z, cap: enRadians(mur.cap), large })
        }
      }
    }
    // Sur un trottoir étroit, il gênerait le passage.
    if (tirage() < 0.22 && trottoir > 3) {
      const ou = sol.prendre(1.3)
      if (ou !== null) poser(distributeur(mur, ou, base, pris(['neonCyan', 'neonRose'] as const)))
    }
    if (!monte && haut > 11 && haut < 26 && mur.largeur > 9 && vie !== 'restos' && tirage() < 0.05) poser(echafaudage(mur, 0, mur.largeur - 1.4, haut))
    return morceaux
  }

  // Derrière : là où on livre, où l'on fume, et par où l'on monte.
  secours(sur === 'ruelle' ? 0.5 : 0.45)
  descente(0.4)
  for (let i = 0; i < 2; i++) {
    if (tirage() > 0.6) continue
    const ou = etages.prendre(4.2)
    if (ou === null) continue
    // Des climatiseurs accrochés en zigzag : des marches de plus pour monter.
    const elements: Element[] = []
    let sens = tirage() < 0.5 ? 1 : -1
    for (let y = 5 + tirage() * 2; y < Math.min(haut - 2, 16); y += 3.4 + tirage()) {
      elements.push(boite(devant(mur, ou + sens * 1.3, y, 0.45), [1.4, 0.9, 0.9], 'beton', { cap: mur.cap }))
      sens = -sens
    }
    poser(elements)
  }
  if (tirage() < 0.85) morceaux.push(applique(mur, (tirage() - 0.5) * (mur.largeur - 2), 4.4 + tirage(), pris(['neonJaune', 'neonRouge', 'neonBlanc', 'neonCyan'] as const)))
  if (tirage() < 0.55) {
    const ou = sol.prendre(2)
    if (ou !== null) poser(porte(mur, ou))
  }
  // Ceux du quartier ont peint les murs que personne ne regarde.
  if (tirage() < 0.2) {
    const ou = sol.prendre(8.4)
    if (ou !== null) {
      const [x, y, z] = devant(mur, ou, 2.05, 0.01)
      morceaux.push(morceau({ peintures: [{ motif: 'fresque', x, y, z, taille: 2.6, cap: mur.cap, matiere: pris(COULEURS) }] }))
    }
  }
  for (let i = 0; i < 2; i++) {
    const [taille, texte] = [0.5 + tirage() * 0.7, pris(TAGS)]
    const ou = tirage() < 0.4 ? sol.prendre(texte.length * taille) : null
    if (ou === null) continue
    const [x, y, z] = devant(mur, ou, 1.3 + tirage() * 0.9, 0.01)
    morceaux.push(morceau({ peintures: [{ motif: 'texte', texte, x, y, z, taille, cap: mur.cap, penche: tirage() * 16 - 5, matiere: pris(COULEURS) }] }))
  }
  if (tirage() < 0.42 && ecart > 2.9) {
    const ou = sol.prendre(2.8)
    if (ou !== null) {
      const [x, , z] = devant(mur, ou, 0, 0.75)
      poser(benne(x, z, mur.cap, 0))
    }
  }
  if (tirage() < 0.6) {
    const ou = sol.prendre(2)
    if (ou !== null) {
      const [x, , z] = devant(mur, ou, 0, 0.7)
      poser(rebuts(x, z, 0, bati.graine + 11))
    }
  }
  // D'un mur à l'autre, au-dessus de la ruelle. Un seul des deux murs s'en charge.
  if (sur === 'ruelle' && face && face.graine > bati.graine && !face.cap && !bati.cap) {
    const large = ecart
    const milieu = (ou: number, y: number) => devant(mur, ou, y, large / 2)
    if (vie === 'logements' || vie === 'restos') {
      for (let i = 0; i < 3; i++) {
        const ou = (tirage() - 0.5) * (mur.largeur - 2)
        const [x, y, z] = milieu(ou, 5.4 + tirage() * Math.max(0, Math.min(haut, face.haut) - 8))
        const [bx, , bz] = devant(mur, ou, 0, large + 0.4)
        if (batiEn(bx, bz) === face) poser(linge(x, y, z, large, mur.cap + 90, bati.graine * 3 + i))
      }
    }
    if (Math.abs(face.haut - haut) < 1 && large < 7) {
      const ou = (tirage() - 0.5) * (mur.largeur - 5)
      const [bx, , bz] = devant(mur, ou, 0, large + 0.4)
      const [x, , z] = milieu(ou, 0)
      if (batiEn(bx, bz) === face) poser(passerelle(x, Math.max(sommet(bati), sommet(face)), z, large + 1.6, mur.cap + 90))
    }
  }
  return morceaux
}

/** Des dents de scie, en verre et en tôle : on y court, et on s'y cache. */
function dents({ x, z, haut }: Bati): Element[] {
  const [l, p] = [x[1] - x[0] - 1.6, z[1] - z[0] - 1.6]
  const nombre = Math.max(2, Math.round(p / 4.6))
  const pas = p / nombre
  return Array.from({ length: nombre }, (_, i) => pente([(x[0] + x[1]) / 2, haut, z[0] + 0.8 + (i + 0.5) * pas], [l, 1.9, pas - 0.1], i % 2 ? 'trottoir' : 'metal'))
}

/** Ce qui traîne sur un toit : chacun le sien, selon la place. */
function garnir(bati: Bati): Element[] {
  const { x, z, haut, graine, cap = 0, vie } = bati
  if (bati.sheds) return dents(bati)
  const tirage = hasard(3000 + graine * 7)
  const [l, p] = [x[1] - x[0], z[1] - z[0]]
  const milieu: Facade = { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, cap, largeur: l }
  const [nl, np] = [Math.max(1, Math.floor((l - 2) / 5.2)), Math.max(1, Math.floor((p - 2) / 5.2))]
  const cases = Array.from({ length: nl * np }, (_, n) => n).sort(() => tirage() - 0.5)
  const place = (): [number, number, number] | null => {
    const n = cases.pop()
    if (n === undefined) return null
    return devant(milieu, (((n % nl) + 0.5) / nl - 0.5) * (l - 2), haut, ((Math.floor(n / nl) + 0.5) / np - 0.5) * (p - 2))
  }
  const elements: Element[] = []
  const essayer = (chance: number, faire: (ou: [number, number, number]) => Element[]) => {
    const ou = tirage() < chance ? place() : null
    if (ou) elements.push(...faire(ou))
  }
  essayer(0.8, ([px, y, pz]) => [boite([px, y, pz], [3, 2.7, 3.4], 'beton', { cap }), boite([px, y + 2.7, pz], [3.4, 0.2, 3.8], 'trottoir', { cap })])
  if (vie !== 'centre' && haut > 11) essayer(0.42, (ou) => reservoir(...ou))
  for (let i = 0; i < 3; i++) essayer(0.55, (ou) => climatiseur(...ou, cap + Math.floor(tirage() * 2) * 90))
  if (haut > 30) essayer(0.7, (ou) => antenne(...ou, 6 + tirage() * 6))
  // Une verrière, basse et large : un tremplin.
  if (vie === 'sorties' || vie === 'logements') essayer(0.3, ([px, y, pz]) => [pente([px, y, pz], [3.4, 1.3, 3.2], 'verre', { cap: cap + Math.floor(tirage() * 4) * 90 })])
  return elements
}

/** Les façades sur rue, avec leur toit : c'est là qu'un chat reste coincé. */
export const BORDS_DE_TOIT: { x: number; y: number; z: number }[] = []

/** Tous les immeubles, avec ce qui est accroché dessus et posé en haut. */
export function immeubles(): Morceau[] {
  const morceaux: Morceau[] = []
  for (const bati of IMMEUBLES) {
    const couvert = IMMEUBLES.some((autre) => autre !== bati && autre.bas === bati.haut && dedans(bati, (autre.x[0] + autre.x[1]) / 2, (autre.z[0] + autre.z[1]) / 2))
    morceaux.push(morceau({ elements: [...batir(bati), ...(couvert || bati.nu ? [] : garnir(bati))] }))
    if (bati.nu || bati.bas !== undefined) continue
    for (const cote of COTES) {
      const mur = regarder(bati, cote)
      if (!mur) continue
      morceaux.push(...habiller(mur))
      if (mur.sur !== 'rue') continue
      if (bati.haut > 7 && bati.haut < 21 && !couvert && !bati.sheds && bati.graine % 3 === 0) {
        const [x, , z] = devant(mur.mur, mur.mur.largeur * 0.3, 0, -0.25)
        BORDS_DE_TOIT.push({ x, y: sommet(bati), z })
      }
      // Au bord des toits de taille moyenne, un panneau se voit de toute la rue.
      const tirage = hasard(9100 + bati.graine)
      if (!bati.sheds && !couvert && bati.haut > 14 && bati.haut < 31 && mur.mur.largeur > 11 && tirage() < 0.2) {
        const [x, , z] = devant(mur.mur, 0, 0, -1.6)
        const [large, haut] = [Math.min(10, mur.mur.largeur - 3), 3.6]
        const texte = nommer(bati.vie)
        const neon = NEONS[bati.graine % NEONS.length]!
        morceaux.push(morceau({ elements: panneau(x, bati.haut, z, mur.mur.cap, large, haut, 'encre') }))
        const affiche: Facade = { x, z, cap: mur.mur.cap, largeur: large }
        morceaux.push(morceau({
          peintures: [{ motif: 'texte', texte, x: devant(affiche, 0, 0, 0.17)[0], y: bati.haut + 1.5 + haut / 2, z: devant(affiche, 0, 0, 0.17)[2], taille: Math.min(2, large / (texte.length + 0.6)), cap: mur.mur.cap, matiere: neon }],
          lampes: [{ x: devant(affiche, 0, 0, 1)[0], y: bati.haut + 1.5 + haut / 2, z: devant(affiche, 0, 0, 1)[2], matiere: neon, force: 1.2, portee: 20, cap: mur.mur.cap, penche: 35 }],
        }))
      }
    }
  }
  return morceaux
}

/** Un fil de lanternes en travers d'une rue, s'il y a bien une façade de chaque côté pour le tenir. */
export function guirlande(x: number, z: number, cap: number, longueur: number, y: number, graine: number): Element[] {
  const ligne: Facade = { x, z, cap, largeur: longueur }
  const tenu = [-1, 1].every((bout) => {
    const [px, , pz] = devant(ligne, bout * (longueur / 2 + 0.3), 0, 0)
    const mur = batiEn(px, pz)
    return mur !== undefined && mur.haut > y + 1
  })
  if (!tenu) return []
  const [un, autre] = [NEONS[graine % NEONS.length]!, NEONS[(graine + 2) % NEONS.length]!]
  return cable(x, y, z, longueur, cap, longueur > 14 ? [un, autre, un, autre] : [un, autre, un])
}
