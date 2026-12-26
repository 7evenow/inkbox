import { borner, hasard } from '../commun/maths'
import type { Metro as Ligne } from '../ville/elements'
import { boite } from '../ville/formes'
import type { Corps } from './corps'
import { preparer, type Solide } from './terrain'

/** Une rame : ses voitures, leur longueur, l'écart entre elles, et leur largeur. En mètres. */
export const RAME = { voitures: 3, long: 14, ecart: 0.5, large: 2.7 }
/** Depuis les rails : le dessous et le dessus de son plancher, et de son toit. */
export const HAUTEURS = { dessous: 0.75, plancher: 1.12, plafond: 3.45, toit: 3.62 }
/** Les portes de chaque voiture : leur place depuis son milieu, et leur largeur. */
export const PORTES = { places: [-3.6, 3.6], large: 2.2 }
const MUR = 0.14
export const DEMI_RAME = (RAME.voitures * (RAME.long + RAME.ecart) - RAME.ecart) / 2

/** Vitesse entre deux stations, ce qu'elle gagne par seconde, ce qu'elle perd en freinant, et au plus pour ne pas le percuter. */
const [CROISIERE, ELAN, FREIN, URGENCE] = [17, 2.6, 2.4, 11]
/** Le temps à quai, et celui passé dans le noir avant de revenir. En secondes. */
const [A_QUAI, NOIR, HASARD] = [9, 5, 9]
/** Les portes mettent ce temps à s'ouvrir. En secondes. */
const OUVRIR = 0.8
/** Elle s'arrête à cette distance de lui. */
const MARGE = 1.6
/** On ne touche une rame que de près. */
const PRES = 45

/** Le milieu de chaque voiture d'une rame, depuis le sien. */
export const VOITURES = Array.from({ length: RAME.voitures }, (_, n) => (n - (RAME.voitures - 1) / 2) * (RAME.long + RAME.ecart))

type Mobile = { -readonly [N in keyof Solide]: Solide[N] }

export class Rame {
  z = 0
  avant = 0
  vitesse = 0
  /** Elle est dans le noir, encore ce temps. */
  attente = 0
  /** À quai, encore ce temps. */
  arret = 0
  /** De 0, fermées, à 1, ouvertes. */
  portes = 0
  /** La prochaine station : son rang, dans son sens. */
  suivante = 0
  private readonly pieces: { solide: Mobile; decalage: number; porte: boolean }[]

  /** `quai` : de quel côté est le quai, en x. */
  constructor(
    readonly x: number,
    readonly sens: 1 | -1,
    readonly quai: 1 | -1,
    bas: number,
    attente: number,
  ) {
    this.attente = attente
    this.pieces = VOITURES.flatMap((decalage) =>
      caisse(quai).map(({ dx, y, dz, taille, porte }) => ({ solide: preparer(boite([x + dx, bas + y, 0], taille, 'metal')), decalage: decalage + dz, porte })),
    )
  }

  get presente(): boolean {
    return this.attente <= 0
  }

  get solides(): Solide[] {
    return this.pieces.flatMap(({ solide, decalage, porte }) => {
      if (porte && this.portes > 0.5) return []
      solide.z = this.z + decalage
      return [solide]
    })
  }

  /** Est-il dedans, ou debout dessus ? */
  porte({ x, y, z, auSol }: Corps, bas: number): boolean {
    if (Math.abs(x - this.x) > RAME.large / 2 || Math.abs(z - this.z) > DEMI_RAME) return false
    const haut = y - bas
    return (haut > HAUTEURS.plancher - 0.1 && haut < HAUTEURS.plafond) || (auSol && Math.abs(haut - HAUTEURS.toit) < 0.1)
  }
}

/** Les morceaux d'une voiture : son plancher, son toit, ses deux bouts, et ses côtés, percés de portes vers le quai. */
function caisse(quai: 1 | -1): { dx: number; y: number; dz: number; taille: [number, number, number]; porte: boolean }[] {
  const { large, long } = RAME
  const { dessous, plancher, plafond, toit } = HAUTEURS
  const haut = plafond - plancher
  const bord = (large - MUR) / 2
  const plein = (dx: number, dz: number, taille: [number, number, number], y = plancher, porte = false) => ({ dx, y, dz, taille, porte })
  const [p1, p2] = PORTES.places as [number, number]
  const demi = PORTES.large / 2
  const murs = [[-long / 2, p1 - demi], [p1 + demi, p2 - demi], [p2 + demi, long / 2]] as const
  return [
    plein(0, 0, [large, plancher - dessous, long], dessous),
    plein(0, 0, [large, toit - plafond, long], plafond),
    plein(-quai * bord, 0, [MUR, haut, long]),
    ...murs.map(([de, a]) => plein(quai * bord, (de + a) / 2, [MUR, haut, a - de])),
    ...PORTES.places.map((place) => plein(quai * bord, place, [MUR, haut, PORTES.large], plancher, true)),
    // Aux deux bouts, une paroi : seule la cabine de tête est fermée, on passe d'une voiture à l'autre par les côtés.
    ...[-1, 1].flatMap((bout) => [-1, 1].map((cote) => plein((cote * (large - 0.7)) / 2, bout * (long / 2 - MUR / 2), [0.7, haut, MUR]))),
  ]
}

/** Le métro : une rame par voie, qui sort du noir, s'arrête à chaque station, et y retourne. */
export class Metro {
  readonly rames: readonly Rame[]
  private readonly tirage = hasard(43)
  /** Il est assez près d'elles pour les toucher : c'est aussi là qu'on les dessine. */
  readonly touchables: Solide[] = []

  constructor(readonly ligne: Ligne) {
    const milieu = ligne.voies.reduce((somme, { x }) => somme + x, 0) / ligne.voies.length
    this.rames = ligne.voies.map(({ x, sens }, n) => new Rame(x, sens, x < milieu ? 1 : -1, ligne.bas, 0.5 + n * 11))
  }

  avancer(corps: Corps, dt: number): void {
    const { bas } = this.ligne
    this.touchables.length = 0
    for (const rame of this.rames) {
      const porte = rame.presente && rame.porte(corps, bas)
      this.rouler(rame, corps, porte, dt)
      if (!rame.presente) continue
      if (porte) corps.z += rame.z - rame.avant
      if (corps.y < bas + 9 && Math.abs(corps.z - rame.z) < DEMI_RAME + PRES && Math.abs(corps.x - rame.x) < PRES) this.touchables.push(...rame.solides)
    }
  }

  private rouler(rame: Rame, corps: Corps, porte: boolean, dt: number): void {
    const { ligne } = this
    const { sens } = rame
    rame.avant = rame.z
    if (rame.attente > 0) {
      rame.attente -= dt
      if (rame.attente > 0) return
      rame.z = rame.avant = sens > 0 ? ligne.de - DEMI_RAME : ligne.a + DEMI_RAME
      rame.vitesse = CROISIERE
      rame.suivante = 0
    }
    if (rame.arret > 0) {
      rame.arret -= dt
      const ouvre = rame.arret > OUVRIR * 1.5
      rame.portes = borner(rame.portes + ((ouvre ? 1 : -1) * dt) / OUVRIR, 0, 1)
      if (rame.arret <= 0) {
        rame.portes = 0
        rame.suivante++
      }
      return
    }
    const stations = sens > 0 ? ligne.stations : [...ligne.stations].reverse()
    const station = stations[rame.suivante]
    const reste = station === undefined ? Infinity : (station - rame.z) * sens
    let voulue = Math.min(CROISIERE, Math.sqrt(2 * FREIN * Math.max(0, reste)) + 0.12)
    // Il est sur la voie, devant elle : elle freine de toutes ses forces, et attend qu'il s'en aille.
    const devant = (corps.z - rame.z) * sens - DEMI_RAME
    const surLaVoie = !porte && Math.abs(corps.x - rame.x) < RAME.large / 2 + 0.35 && corps.y < ligne.bas + HAUTEURS.toit - 0.1 && devant > -1
    let frein = FREIN * 1.6
    if (surLaVoie) {
      const possible = Math.sqrt(2 * URGENCE * 0.8 * Math.max(0, devant - MARGE))
      if (possible < voulue) [voulue, frein] = [possible, URGENCE * 1.5]
    }
    rame.vitesse += borner(voulue - rame.vitesse, -frein * dt, ELAN * dt)
    rame.z += rame.vitesse * sens * dt
    if (station !== undefined && reste < 0.06) {
      rame.vitesse = 0
      rame.arret = A_QUAI
    }
    const dehors = sens > 0 ? rame.z > ligne.a + DEMI_RAME : rame.z < ligne.de - DEMI_RAME
    if (dehors) rame.attente = NOIR + this.tirage() * HASARD
  }
}
