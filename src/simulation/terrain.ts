import { enRadians } from '../commun/maths'
import type { Barre, Element } from '../ville/elements'

/** Les éléments auxquels on peut se cogner. Une barre ne gêne jamais. */
type Massif = Exclude<Element, Barre>

/** Un élément de la ville, préparé pour les calculs de collision. */
export interface Solide {
  readonly element: Massif
  readonly forme: Massif['forme']
  readonly x: number
  readonly z: number
  readonly bas: number
  readonly haut: number
  readonly cos: number
  readonly sin: number
  /** Demi-largeur et demi-profondeur. Pour un cylindre, son rayon. */
  readonly demiL: number
  readonly demiP: number
  /** Mètres gagnés par mètre parcouru, pour une pente. */
  readonly montee: number
  /** Une sphère qui contient tout le solide, centrée à mi-hauteur. */
  readonly portee: number
}

/** Le sol trouvé sous un point : sa hauteur, et sa pente dans chaque direction. */
export interface Sol {
  hauteur: number
  penteX: number
  penteZ: number
}

/** Un mur touché : de combien on est dedans, et la direction de la sortie. */
export interface Mur {
  profondeur: number
  x: number
  z: number
  solide: Solide
  /** Seule l'arête d'un coin est touchée : le mur ne va pas plus loin. */
  coin: boolean
}

export interface Impact {
  distance: number
  /** Direction vers laquelle la surface touchée est tournée. */
  nx: number
  ny: number
  nz: number
  solide: Solide
}

type FiltreDeMur = (solide: Solide, nx: number, nz: number) => boolean

const CASE = 4
const cleDeCase = (i: number, j: number): number => i * 65536 + j
/** Marge autour de chaque solide : un corps ne cherche que dans la case où il se trouve. */
const MARGE = 1
const AUCUN: readonly Solide[] = []
/** Un rayon va plus loin qu'un corps : il cherche dans de plus grandes cases. */
const GRANDE_CASE = 16

/** Un solide rangé pour les rayons : son rang dans la ville, et le dernier rayon qui l'a regardé. */
interface Vise {
  readonly solide: Solide
  readonly rang: number
  vu: number
}

/** Écart toléré entre deux surfaces qui se suivent, comme une rampe et sa plateforme. */
const RACCORD = 0.02

/** Répond aux questions sur le décor : où est le sol, où sont les murs, que touche ce rayon ? */
export class Terrain {
  readonly solides: readonly Solide[]
  /** Ceux qui se déplacent, comme les voitures. Leur place change à chaque pas. */
  mobiles: readonly Solide[] = []
  private readonly cases = new Map<number, Solide[]>()
  private readonly grandesCases = new Map<number, Vise[]>()
  private rayons = 0
  private readonly vises: Vise[] = []

  // Les réponses sont réutilisées d'un appel à l'autre, pour ne rien créer à chaque pas.
  private readonly reponseSol: Sol = { hauteur: 0, penteX: 0, penteZ: 0 }
  private readonly reponseMur = { profondeur: 0, x: 0, z: 0, coin: false } as Mur

  // Résultat du dernier `mesurer`.
  private ecart = 0
  private versX = 0
  private versZ = 0
  private dessus = 0
  private auBoutDeLaPente = false
  private auCoin = false

  constructor(elements: readonly Element[]) {
    this.solides = elements.filter(estMassif).map(preparer)
    this.solides.forEach((solide, rang) => {
      this.ranger(this.cases, CASE, MARGE, solide, solide)
      this.ranger(this.grandesCases, GRANDE_CASE, 0.01, solide, { solide, rang, vu: 0 })
    })
  }

  /** Enlève un solide du terrain, ou le remet : un mur qu'on a fait sauter. */
  oter(element: Element, ote: boolean): void {
    const rang = this.solides.findIndex((solide) => solide.element === element)
    const solide = this.solides[rang]
    if (!solide) return
    for (const cases of [this.cases, this.grandesCases]) {
      for (const liste of cases.values() as Iterable<(Solide | Vise)[]>) {
        const i = liste.findIndex((range) => ('solide' in range ? range.solide : range) === solide)
        if (i >= 0) liste.splice(i, 1)
      }
    }
    if (ote) return
    this.ranger(this.cases, CASE, MARGE, solide, solide)
    this.ranger(this.grandesCases, GRANDE_CASE, 0.01, solide, { solide, rang, vu: 0 })
  }

  /** Les solides assez proches de ce point pour gêner un corps. */
  voisins(x: number, z: number): readonly Solide[] {
    const fixes = this.cases.get(cleDeCase(Math.floor(x / CASE), Math.floor(z / CASE))) ?? AUCUN
    const proche = (solide: Solide) => Math.hypot(solide.x - x, solide.z - z) < solide.portee + MARGE
    return this.mobiles.some(proche) ? [...fixes, ...this.mobiles.filter(proche)] : fixes
  }

  /**
   * Le sol le plus haut sous un point, sans dépasser `hauteurMax`.
   * `rayon` : largeur des pieds, pour tenir au bord d'une plateforme.
   */
  sol(x: number, z: number, rayon: number, hauteurMax: number): Sol | null {
    let sous: Solide | null = null
    let hauteurSous = -Infinity
    let bord = -Infinity
    for (const solide of this.voisins(x, z)) {
      this.mesurer(solide, x, z)
      if (this.dessus > hauteurMax) continue
      if (this.ecart <= 0) {
        if (this.dessus > hauteurSous) {
          sous = solide
          hauteurSous = this.dessus
        }
      } else if (this.ecart <= rayon && !this.auBoutDeLaPente && this.dessus > bord) {
        bord = this.dessus
      }
    }
    // Un bord voisin ne compte que s'il est vraiment plus haut que le sol sous ses pieds.
    // Sans ça, le haut d'une rampe ferait un petit cran avant la plateforme.
    const seuil = RACCORD + (sous?.montee ?? 0) * rayon
    if (bord > hauteurSous + seuil) return this.poserSol(bord, 0, 0)
    if (!sous) return null
    return this.poserSol(hauteurSous, sous.montee * sous.sin, sous.montee * sous.cos)
  }

  /** La hauteur du premier plafond au-dessus de `hauteurMin`, ou l'infini à ciel ouvert. */
  plafond(x: number, z: number, rayon: number, hauteurMin: number): number {
    let plafond = Infinity
    for (const solide of this.voisins(x, z)) {
      if (solide.bas < hauteurMin || solide.bas >= plafond) continue
      this.mesurer(solide, x, z)
      if (this.ecart < rayon) plafond = solide.bas
    }
    return plafond
  }

  /**
   * Le mur qu'un corps rond touche ou traverse le plus, entre deux hauteurs.
   * `seuil` : ce qui dépasse moins haut que ça se franchit, ce n'est pas un mur.
   * `garder` : pour ne retenir que certains murs, ou ceux tournés vers un certain côté.
   */
  mur(x: number, z: number, rayon: number, seuil: number, tete: number, garder: FiltreDeMur = () => true): Mur | null {
    const pire = this.reponseMur
    pire.profondeur = -1
    for (const solide of this.voisins(x, z)) {
      if (solide.haut <= seuil || solide.bas >= tete) continue
      this.mesurer(solide, x, z)
      const profondeur = rayon - this.ecart
      if (this.dessus <= seuil || profondeur < 0 || profondeur <= pire.profondeur) continue
      if (!garder(solide, this.versX, this.versZ)) continue
      pire.profondeur = profondeur
      pire.x = this.versX
      pire.z = this.versZ
      pire.solide = solide
      pire.coin = this.auCoin
    }
    return pire.profondeur < 0 ? null : pire
  }

  /** Le premier solide touché par un rayon. `dx, dy, dz` doit être de longueur 1. */
  rayon(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    longueur: number,
    garder: (solide: Solide) => boolean = () => true,
  ): Impact | null {
    let proche: Impact | null = null
    const sonder = (solide: Solide): void => {
      // Trop loin du rayon : inutile de calculer plus.
      const cx = solide.x - ox
      const cy = (solide.bas + solide.haut) / 2 - oy
      const cz = solide.z - oz
      const avance = Math.min(Math.max(cx * dx + cy * dy + cz * dz, 0), longueur)
      const ecart2 = (cx - dx * avance) ** 2 + (cy - dy * avance) ** 2 + (cz - dz * avance) ** 2
      if (ecart2 > solide.portee ** 2 || !garder(solide)) return
      const impact = percer(solide, ox, oy, oz, dx, dy, dz, proche?.distance ?? longueur)
      if (impact) proche = impact
    }
    for (const { solide } of this.leLongDe(ox, oz, dx * longueur, dz * longueur)) sonder(solide)
    for (const solide of this.mobiles) sonder(solide)
    return proche
  }

  /**
   * Compare un point à l'emprise au sol d'un solide.
   * `ecart` : distance au bord, négative à l'intérieur. `versX, versZ` : direction de la sortie.
   * `dessus` : hauteur du solide à l'endroit le plus proche. `auCoin` : cet endroit est une arête.
   */
  private mesurer(solide: Solide, x: number, z: number): void {
    const dx = x - solide.x
    const dz = z - solide.z
    this.dessus = solide.haut
    this.auBoutDeLaPente = false
    this.auCoin = false

    if (solide.forme === 'cylindre') {
      const distance = Math.hypot(dx, dz)
      this.ecart = distance - solide.demiL
      this.versX = distance > 0 ? dx / distance : 1
      this.versZ = distance > 0 ? dz / distance : 0
      return
    }

    const lx = dx * solide.cos - dz * solide.sin
    const lz = dx * solide.sin + dz * solide.cos
    const horsX = Math.abs(lx) - solide.demiL
    const horsZ = Math.abs(lz) - solide.demiP
    let nx = 0
    let nz = 0
    if (horsX <= 0 && horsZ <= 0) {
      // À l'intérieur : on sort par le côté le plus proche.
      this.ecart = Math.max(horsX, horsZ)
      if (horsX > horsZ) nx = Math.sign(lx) || 1
      else nz = Math.sign(lz) || 1
    } else {
      const ex = Math.max(horsX, 0) * Math.sign(lx)
      const ez = Math.max(horsZ, 0) * Math.sign(lz)
      this.ecart = Math.hypot(ex, ez)
      nx = ex / this.ecart
      nz = ez / this.ecart
      this.auCoin = horsX > 0 && horsZ > 0
    }
    this.versX = nx * solide.cos + nz * solide.sin
    this.versZ = -nx * solide.sin + nz * solide.cos

    if (solide.forme === 'pente') {
      const avance = Math.min(Math.max(lz, -solide.demiP), solide.demiP)
      this.dessus = solide.bas + (avance + solide.demiP) * solide.montee
      this.auBoutDeLaPente = lz > solide.demiP
    }
  }

  private poserSol(hauteur: number, penteX: number, penteZ: number): Sol {
    this.reponseSol.hauteur = hauteur
    this.reponseSol.penteX = penteX
    this.reponseSol.penteZ = penteZ
    return this.reponseSol
  }

  /** Les solides des cases que ce trajet traverse, vu d'en haut, dans l'ordre de la ville. */
  private leLongDe(x: number, z: number, versX: number, versZ: number): readonly Vise[] {
    const { vises } = this
    vises.length = 0
    this.rayons++
    let [i, j] = [Math.floor(x / GRANDE_CASE), Math.floor(z / GRANDE_CASE)]
    const [finI, finJ] = [Math.floor((x + versX) / GRANDE_CASE), Math.floor((z + versZ) / GRANDE_CASE)]
    const [sensI, sensJ] = [Math.sign(versX), Math.sign(versZ)]
    // La part du trajet à laquelle il passe à la case suivante, dans chaque sens, et ce qu'il faut pour traverser une case.
    let partI = sensI === 0 ? Infinity : ((i + (sensI > 0 ? 1 : 0)) * GRANDE_CASE - x) / versX
    let partJ = sensJ === 0 ? Infinity : ((j + (sensJ > 0 ? 1 : 0)) * GRANDE_CASE - z) / versZ
    const [pasI, pasJ] = [Math.abs(GRANDE_CASE / versX), Math.abs(GRANDE_CASE / versZ)]
    for (let reste = Math.abs(finI - i) + Math.abs(finJ - j); reste >= 0; reste--) {
      for (const vise of this.grandesCases.get(cleDeCase(i, j)) ?? []) {
        if (vise.vu === this.rayons) continue
        vise.vu = this.rayons
        vises.push(vise)
      }
      if (partI < partJ) {
        i += sensI
        partI += pasI
      } else {
        j += sensJ
        partJ += pasJ
      }
    }
    return vises.sort((a, b) => a.rang - b.rang)
  }

  private ranger<R>(cases: Map<number, R[]>, cote: number, marge: number, solide: Solide, range: R): void {
    const c = Math.abs(solide.cos)
    const s = Math.abs(solide.sin)
    const demiX = solide.demiL * c + solide.demiP * s + marge
    const demiZ = solide.demiL * s + solide.demiP * c + marge
    for (let i = Math.floor((solide.x - demiX) / cote); i <= Math.floor((solide.x + demiX) / cote); i++) {
      for (let j = Math.floor((solide.z - demiZ) / cote); j <= Math.floor((solide.z + demiZ) / cote); j++) {
        const cle = cleDeCase(i, j)
        const contenu = cases.get(cle)
        if (contenu) contenu.push(range)
        else cases.set(cle, [range])
      }
    }
  }
}

/** Une gouttière est trop mince pour gêner, et le mur est juste derrière. */
function estMassif(element: Element): element is Massif {
  if (element.role === 'decor' || element.forme === 'barre') return false
  return element.forme !== 'cylindre' || element.prise !== 'gouttiere'
}

export function preparer(element: Massif): Solide {
  const cap = enRadians(element.cap ?? 0)
  const rond = element.forme === 'cylindre'
  const demiL = rond ? element.rayon : element.largeur / 2
  const demiP = rond ? element.rayon : element.profondeur / 2
  return {
    element,
    forme: element.forme,
    x: element.x,
    z: element.z,
    bas: element.y,
    haut: element.y + element.hauteur,
    cos: Math.cos(cap),
    sin: Math.sin(cap),
    demiL,
    demiP,
    montee: element.forme === 'pente' ? element.hauteur / element.profondeur : 0,
    portee: Math.hypot(demiL, demiP, element.hauteur / 2),
  }
}

/** Un rayon contre un solide. Renvoie l'entrée la plus proche, avant `longueur`. */
function percer(
  solide: Solide,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  longueur: number,
): Impact | null {
  // Dans le repère du solide, posé sur sa base et tourné comme lui.
  const px = ox - solide.x
  const pz = oz - solide.z
  const o = [px * solide.cos - pz * solide.sin, oy - solide.bas, px * solide.sin + pz * solide.cos]
  const d = [dx * solide.cos - dz * solide.sin, dy, dx * solide.sin + dz * solide.cos]
  let entree = 0
  let sortie = longueur
  let normale: [number, number, number] | null = null

  /** Garde la partie du rayon du bon côté d'un plan `n · p <= c`. */
  const couper = (n: [number, number, number], c: number): boolean => {
    const vitesse = n[0] * d[0]! + n[1] * d[1]! + n[2] * d[2]!
    const reste = c - (n[0] * o[0]! + n[1] * o[1]! + n[2] * o[2]!)
    if (Math.abs(vitesse) < 1e-9) return reste >= 0
    const t = reste / vitesse
    if (vitesse < 0) {
      if (t > entree) {
        entree = t
        normale = n
      }
    } else if (t < sortie) {
      sortie = t
    }
    return entree <= sortie
  }

  const hauteur = solide.haut - solide.bas
  if (!couper([0, 1, 0], hauteur) || !couper([0, -1, 0], 0)) return null
  if (solide.forme === 'cylindre') {
    const a = d[0]! ** 2 + d[2]! ** 2
    const b = o[0]! * d[0]! + o[2]! * d[2]!
    const c = o[0]! ** 2 + o[2]! ** 2 - solide.demiL ** 2
    const delta = b * b - a * c
    if (delta < 0 || (a < 1e-9 && c > 0)) return null
    if (a >= 1e-9) {
      const racine = Math.sqrt(delta)
      const t = (-b - racine) / a
      if (t > entree) {
        entree = t
        normale = [(o[0]! + d[0]! * t) / solide.demiL, 0, (o[2]! + d[2]! * t) / solide.demiL]
      }
      sortie = Math.min(sortie, (-b + racine) / a)
      if (entree > sortie) return null
    }
  } else {
    if (!couper([1, 0, 0], solide.demiL) || !couper([-1, 0, 0], solide.demiL)) return null
    if (!couper([0, 0, 1], solide.demiP) || !couper([0, 0, -1], solide.demiP)) return null
    if (solide.forme === 'pente') {
      const longueurNormale = Math.hypot(1, solide.montee)
      const n: [number, number, number] = [0, 1 / longueurNormale, -solide.montee / longueurNormale]
      if (!couper(n, (solide.demiP * solide.montee) / longueurNormale)) return null
    }
  }
  // Un rayon qui part de l'intérieur ne touche rien : il en sort.
  if (!normale) return null
  const [nx, ny, nz] = normale as [number, number, number]
  return {
    distance: entree,
    nx: nx * solide.cos + nz * solide.sin,
    ny,
    nz: -nx * solide.sin + nz * solide.cos,
    solide,
  }
}
