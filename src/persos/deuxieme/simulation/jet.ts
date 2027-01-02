import { borner } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Bord } from './bord'
import type { Jeu } from './jeu'

export interface Point {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** L'explosion la jette plus vite que son allure, puis l'air la freine un peu : sur un vol entier, sa vitesse est divisée par e puissance ce nombre. Plus haut, on la sentirait freiner au lieu de filer. */
const FREIN = 0.55
/** En passant le bord, elle ne monte plus que de cette part de son allure, et au plus à cette vitesse. */
const [MONTE_ENCORE, MONTE_AU_PLUS] = [0.4, 4]
/** Ce qui courbe son vol pour y arriver, au moins, en m/s². Elle décolle toujours au moins à cette vitesse. */
const [PESE_MIN, DECOLLE] = [6, 3.5]
/** La place qu'il lui faut en chemin : ses pieds, sa tête, et ses deux épaules. De côté, et en hauteur. */
const SON_CORPS = [[0, 0.3], [0, 1.8], [0.32, 1], [-0.32, 1]] as const

/** Elle passe un peu au-dessus du bord. */
const MARGE = 0.25
/** Une courbe plus serrée que ça, en m/s², serait trop cassée : elle prend un peu plus de temps, sans dépasser cette durée. Son vol le plus court, en secondes. */
const [PESE_MAX, VOL_MIN, VOL_MAX] = [40, 0.27, 1.4]
/** Quelque chose l'arrêterait en chemin : elle passe par-dessus, en cloche. Sous un plafond, elle file presque droit. */
const DETOURS = [26, 3]
/** Tout près du bord, c'est lui qu'elle trouverait sur sa route. */
const JUSQU_AU_BORD = 0.8

/** Une explosion la jette d'un point à un autre : elle part d'un coup, l'air la freine, son poids la courbe. */
export class Jet {
  private readonly frein: number
  private readonly perdu: number

  /** `vers` : là où elle va, vu d'où elle part. `pese` : ce qui la fait retomber, en m/s². `ralentit` : voir `FREIN`. */
  constructor(
    readonly vers: Point,
    readonly duree: number,
    private readonly pese: number,
    private readonly ralentit = FREIN,
  ) {
    this.frein = ralentit / duree
    this.perdu = 1 - Math.exp(-ralentit)
  }

  /** Sa vitesse au départ. */
  get elan(): Point {
    const { vers, frein, perdu, duree, pese } = this
    return { x: (vers.x * frein) / perdu, y: ((vers.y + (pese * duree) / frein) * frein) / perdu - pese / frein, z: (vers.z * frein) / perdu }
  }

  /** Sa vitesse moyenne. */
  get allure(): number {
    return Math.hypot(this.vers.x, this.vers.y, this.vers.z) / this.duree
  }

  /** Où elle en est à cette part de son vol, vu d'où elle est partie. */
  a(part: number): Point {
    const { vers, frein, perdu, duree, pese } = this
    const deja = 1 - Math.exp(-this.ralentit * part)
    const y = ((this.elan.y + pese / frein) * deja) / frein - (pese * part * duree) / frein
    return { x: (vers.x * deja) / perdu, y, z: (vers.z * deja) / perdu }
  }

  /** Sa vitesse passe de celle d'un moment de son vol à celle d'un autre, en secondes depuis le départ. */
  porter(corps: { vx: number; vy: number; vz: number }, de: number, a: number): void {
    const { frein, pese } = this
    const reste = Math.exp(-frein * (a - de))
    corps.vx *= reste
    corps.vz *= reste
    corps.vy = (corps.vy + pese / frein) * reste - pese / frein
  }

  /** Rien ne l'arrêterait, des pieds à la tête, si elle partait de là, jusqu'à cette part de son vol. */
  passe(terrain: Terrain, de: Point, jusqua: number): boolean {
    let ici = de
    for (const part of [0.25, 0.5, 0.75, 1]) {
      const { x, y, z } = this.a(part * jusqua)
      const la = { x: de.x + x, y: de.y + y, z: de.z + z }
      const [dx, dy, dz] = [la.x - ici.x, la.y - ici.y, la.z - ici.z]
      const loin = Math.hypot(dx, dy, dz) || 1
      const plat = Math.hypot(dx, dz) || 1
      if (SON_CORPS.some(([cote, haut]) => terrain.rayon(ici.x + (dz / plat) * cote, ici.y + haut, ici.z - (dx / plat) * cote, dx / loin, dy / loin, dz / loin, loin) !== null)) return false
      ici = la
    }
    return true
  }
}

/** Ce qu'elle doit peser pour être `haut` plus haut au bout de ce temps, et y passer déjà presque à plat. Vers un point plus bas, elle décolle quand même un peu. */
export function aPlat(haut: number, duree: number): number {
  const frein = FREIN / duree
  const parcouru = (1 - Math.exp(-FREIN)) / frein
  const ouvre = Math.exp(FREIN) - 1
  const encore = borner((MONTE_ENCORE * haut) / duree, 0, MONTE_AU_PLUS)
  const couche = (haut * frein - encore * ouvre) / (ouvre / frein - duree)
  const plonge = (frein * (DECOLLE * parcouru - haut)) / (duree - parcouru)
  return Math.max(PESE_MIN, couche, plonge)
}

/** Son vol jusqu'à ce bord, d'une seule explosion. `dans` : elle part dans ce temps-là, et avance encore d'ici là. */
export function versLeBord(jeu: Jeu, bord: Bord, dans = 0): Jet {
  return trajets(jeu, bord, dans).find((jet) => jet.passe(jeu.terrain, jeu.corps, JUSQU_AU_BORD)) ?? trajets(jeu, bord, dans)[0]!
}

/** La part de son élan qu'elle garde avant de partir vers ce bord. */
export const gardeVers = (jeu: Jeu, bord: Bord): number => jeu.pouvoirs.garde(jeu, bord.piedsX - jeu.corps.x, bord.piedsY - jeu.corps.y, bord.piedsZ - jeu.corps.z)

/** D'une seule explosion, rien ne l'arrêterait avant ce bord. */
export const cheminLibre = (jeu: Jeu, bord: Bord): boolean => trajets(jeu, bord, jeu.pouvoirs.reglages.propulsion.appui * gardeVers(jeu, bord)).some((jet) => jet.passe(jeu.terrain, jeu.corps, JUSQU_AU_BORD))

/** En l'air, vers un point plus bas d'au moins ça, en mètres : elle y plonge tout droit, sans remonter d'abord. Ce qui courbe alors son vol, en m/s². */
const [PLUS_BAS, PLONGE] = [1.5, 9]

/** Tout droit, puis en cloche, puis au plus bas. */
function trajets({ corps, pouvoirs }: Jeu, bord: Bord, dans: number): Jet[] {
  const vers = { x: bord.piedsX - corps.x - corps.vx * dans, y: bord.piedsY + MARGE - corps.y - corps.vy * dans, z: bord.piedsZ - corps.z - corps.vz * dans }
  let duree = Math.max(VOL_MIN, Math.hypot(vers.x, vers.y, vers.z) / pouvoirs.reglages.propulsion.allure)
  const direct = duree
  // Au pied d'un mur, ou bien au-dessus du bord, son vol serait trop cassé.
  while (duree < VOL_MAX && aPlat(vers.y, duree) > PESE_MAX) duree *= 1.08
  const jets = [aPlat(vers.y, duree), ...DETOURS].map((pese) => new Jet(vers, duree, pese))
  return corps.auSol || vers.y > -PLUS_BAS ? jets : [new Jet(vers, direct, PLONGE), ...jets]
}
