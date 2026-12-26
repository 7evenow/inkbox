import { borner } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'

export interface Point {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** L'explosion la jette bien plus vite que son allure, puis l'air la freine : sur un vol entier, sa vitesse est divisée par e puissance ce nombre. */
const FREIN = 1.7
/** Sa route s'écarte d'un coup, revient, et finit dans l'axe : à ce facteur près, elle s'en écarte juste d'autant qu'il faut. */
const BOSSE = 6.75
/** En passant le bord, elle ne monte plus que de cette part de son allure, et au plus à cette vitesse. */
const [MONTE_ENCORE, MONTE_AU_PLUS] = [0.4, 4]
/** Ce qui courbe son vol pour y arriver, au moins, en m/s². Elle décolle toujours au moins à cette vitesse. */
const [PESE_MIN, DECOLLE] = [6, 3.5]
/** La place qu'il lui faut en chemin : ses pieds, et sa tête. */
const DES_PIEDS_A_LA_TETE = [0.3, 1.8]

/** Une explosion la jette d'un point à un autre : elle part d'un coup, l'air la freine, son poids la courbe. */
export class Jet {
  private readonly frein: number
  private readonly perdu: number
  /** Sa gauche, quand elle regarde là où elle va. */
  private readonly gx: number
  private readonly gz: number

  /** `vers` : là où elle va, vu d'où elle part. `pese` : ce qui la fait retomber, en m/s². `ecart` : en route, elle s'écarte au plus d'autant de la ligne droite, positif vers sa gauche. `ralentit` : voir `FREIN`. */
  constructor(
    readonly vers: Point,
    readonly duree: number,
    private readonly pese: number,
    private readonly ecart = 0,
    private readonly ralentit = FREIN,
  ) {
    this.frein = ralentit / duree
    this.perdu = 1 - Math.exp(-ralentit)
    const loin = Math.hypot(vers.x, vers.z) || 1
    this.gx = vers.z / loin
    this.gz = -vers.x / loin
  }

  /** Sa vitesse au départ. */
  get elan(): Point {
    const { vers, frein, perdu, duree, pese, gx, gz } = this
    const cote = this.derive(0)
    return {
      x: (vers.x * frein) / perdu + gx * cote,
      y: ((vers.y + (pese * duree) / frein) * frein) / perdu - pese / frein,
      z: (vers.z * frein) / perdu + gz * cote,
    }
  }

  /** Où elle en est à cette part de son vol, vu d'où elle est partie. */
  a(part: number): Point {
    const { vers, frein, perdu, duree, pese, ecart, gx, gz } = this
    const deja = 1 - Math.exp(-this.ralentit * part)
    const cote = BOSSE * ecart * part * (1 - part) ** 2
    const y = ((this.elan.y + pese / frein) * deja) / frein - (pese * part * duree) / frein
    return { x: (vers.x * deja) / perdu + gx * cote, y, z: (vers.z * deja) / perdu + gz * cote }
  }

  /** Sa vitesse passe de celle d'un moment de son vol à celle d'un autre, en secondes depuis le départ. */
  porter(corps: { vx: number; vy: number; vz: number }, de: number, a: number): void {
    const { frein, pese, gx, gz } = this
    const reste = Math.exp(-frein * (a - de))
    const [avant, apres] = [this.derive(de), this.derive(a)]
    corps.vx = (corps.vx - gx * avant) * reste + gx * apres
    corps.vz = (corps.vz - gz * avant) * reste + gz * apres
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
      if (DES_PIEDS_A_LA_TETE.some((haut) => terrain.rayon(ici.x, ici.y + haut, ici.z, dx / loin, dy / loin, dz / loin, loin) !== null)) return false
      ici = la
    }
    return true
  }

  /** À quelle vitesse elle s'écarte vers sa gauche, à ce moment de son vol. */
  private derive(temps: number): number {
    const part = temps / this.duree
    return (BOSSE * this.ecart * (1 - part) * (1 - 3 * part)) / this.duree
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
