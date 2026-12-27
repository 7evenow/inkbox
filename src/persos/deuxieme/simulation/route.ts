import { type Corps, RAYON, RAYON_PIEDS } from '../../../simulation/corps'
import type { Terrain } from '../../../simulation/terrain'

/** Elle regarde sa route tous les tant, en mètres. Une marche de tant ne l'arrête pas, et elle est haute de tant. */
const [TOUS_LES, ENJAMBE, HAUTE] = [0.6, 0.3, 1.7]
/** Elle garde cette distance de tout, en plus de sa largeur, et passe à tant au-dessus. En mètres. */
const [AU_LARGE, AU_DESSUS] = [0.1, 0.6]
/** Ce qui est plus bas que ça s'enjambe, et elle retrouve le sol derrière. Plus haut, elle reste en l'air, au-dessus des toits, à tant au-dessus du dernier. Elle ne monte pas plus que ça. En mètres. */
const [S_ENJAMBE, AU_DESSUS_DU_TOIT, MONTE_AU_PLUS] = [3.5, 2, 90]
/** Partie du sol, elle le suit quand il descend, avec cette pente, tant qu'il est à moins de ça sous elle, en mètres. */
const [REDESCEND, PAS_PLUS_BAS] = [0.35, 6]
/** Quelque chose la couvre, un auvent ou un balcon : elle s'envole un peu plus loin, ou d'un peu plus en arrière. En mètres. */
const S_ENVOLE = [0, 1.2, 2.4, 3.6, 4.8, 7.2, 9.6, 12, 16, 22, 30, -1.2, -2.4, -3.6, -4.8, -7.2, -9.6, -12]
/** Ce qui la gêne encore se corrige au plus autant de fois. */
const RETOUCHES = 24

/** Un point de sa route : à quelle distance du départ, à plat et tout droit, et à quelle hauteur. */
export interface Etape {
  readonly loin: number
  readonly haut: number
}

/** `enLAir` : elle est passée par-dessus un bâtiment, et finit au-dessus des toits. */
export interface Route {
  readonly etapes: readonly Etape[]
  readonly enLAir: boolean
}

/** Où elle va : toujours tout droit vers `cap`, jamais à gauche ni à droite. `pente` : ce qu'elle monte ou descend par mètre. `auRas` : elle suit le sol. */
export interface Visee {
  readonly cap: number
  readonly pente: number
  readonly auRas: boolean
  readonly portee: number
}

/** Sa route, choisie d'un coup avant de partir. Si un bâtiment la gêne, elle monte en ligne droite, dès le départ, jusqu'au-dessus de lui. */
export function tracer(terrain: Terrain, corps: Corps, visee: Visee): Route {
  const { portee } = visee
  const [dx, dz] = [Math.sin(visee.cap), Math.cos(visee.cap)]
  const libre = (loin: number, haut: number): boolean => terrain.mur(corps.x + dx * loin, corps.z + dz * loin, RAYON + AU_LARGE, haut + ENJAMBE, haut + HAUTE) === null
  /** La première hauteur où rien ne la gêne, à partir de celle-ci. Null au bord de la ville : ses murs-là montent trop haut. */
  const auDessus = (loin: number, haut: number): number | null => {
    for (let y = haut; y < corps.y + MONTE_AU_PLUS; y += 0.5) if (libre(loin, y)) return y
    return null
  }

  // Ce qu'elle suivrait si rien ne la gênait, et ce qui la gêne.
  const base: number[] = [corps.y]
  const genes: Etape[] = []
  let enLAir = false
  for (let loin = TOUS_LES; loin <= portee; loin += TOUS_LES) {
    const haut = suivante(terrain, visee, base.at(-1)!, corps.x + dx * loin, corps.z + dz * loin)
    const passe = auDessus(loin, haut)
    if (passe === null) break
    // Un trottoir, un muret : sa route continue dessus. Un bâtiment : elle continuerait en bas, derrière lui.
    base.push(passe - haut <= S_ENJAMBE ? passe : haut)
    if (passe > haut) genes.push({ loin, haut: passe + AU_DESSUS })
    if (passe - haut > S_ENJAMBE) enLAir = true
  }
  const fin = (base.length - 1) * TOUS_LES
  const deBase = (loin: number): number => base[Math.min(base.length - 1, Math.max(0, Math.round(loin / TOUS_LES)))]!
  if (genes.length === 0) return { etapes: base.map((haut, n) => ({ loin: n * TOUS_LES, haut })), enLAir: false }

  const voulue = enLAir ? Math.max(deBase(fin), genes.at(-1)!.haut + AU_DESSUS_DU_TOIT) : deBase(fin)
  const arrivee = auDessus(fin, voulue) ?? voulue
  /** Jusque-là, elle peut y aller sans décoller. */
  const aPlat = (jusque: number): boolean => {
    for (let loin = 0; loin < Math.abs(jusque); loin += TOUS_LES) {
      const ici = Math.sign(jusque) * (loin + TOUS_LES)
      if (!libre(ici, deBase(ici))) return false
    }
    return true
  }
  for (const envol of S_ENVOLE) {
    if (envol >= fin || !aPlat(envol)) continue
    const debut = { loin: envol, haut: deBase(envol) }
    // Autour de ce qui la gêne aussi, il faut déjà être en haut.
    const points = genes.flatMap(({ loin, haut }) => [-TOUS_LES, 0, TOUS_LES].map((a) => ({ loin: loin + a, haut }))).filter(({ loin }) => loin > envol && loin < fin)
    let etapes: Etape[] | null = null
    for (let essai = 0; essai < RETOUCHES; essai++) {
      const essayees: Etape[] = tendre(debut, points, { loin: fin, haut: arrivee })
      const gene = premiereGene(essayees, libre)
      if (!gene) {
        etapes = essayees
        break
      }
      const haut = auDessus(gene.loin, gene.haut)
      // Trop près du départ, ce serait passer à travers ce qui la couvre.
      if (haut === null || gene.loin <= envol + 0.05) break
      points.push({ loin: gene.loin, haut: haut + AU_DESSUS })
    }
    if (etapes) return { etapes: envol === 0 ? etapes : [{ loin: 0, haut: corps.y }, ...etapes], enLAir }
  }
  // Rien ne passe : elle va tout droit jusqu'à ce qui la gêne.
  const jusque = Math.max(0, Math.floor(genes[0]!.loin / TOUS_LES) - 1)
  return { etapes: base.slice(0, jusque + 1).map((haut, n) => ({ loin: n * TOUS_LES, haut })), enLAir: false }
}

/** Sa hauteur au point suivant, sans rien pour la gêner. Elle ne passe jamais sous le sol. */
function suivante(terrain: Terrain, { pente, auRas }: Visee, avant: number, x: number, z: number): number {
  const sol = terrain.sol(x, z, RAYON_PIEDS, avant + ENJAMBE)
  const voulue = avant + (auRas ? (sol && avant - sol.hauteur < PAS_PLUS_BAS ? -REDESCEND * TOUS_LES : 0) : pente * TOUS_LES)
  return Math.max(voulue, sol?.hauteur ?? -Infinity)
}

/** Un fil tendu d'un bout à l'autre, par-dessus tous ces points. */
function tendre(debut: Etape, points: readonly Etape[], fin: Etape): Etape[] {
  const fil: Etape[] = []
  for (const point of [debut, ...[...points].sort((a, b) => a.loin - b.loin || a.haut - b.haut), fin]) {
    while (fil.length > 1 && dessous(fil.at(-2)!, fil.at(-1)!, point)) fil.pop()
    fil.push(point)
  }
  return fil
}

/** `b` est sous la ligne qui va de `a` à `c`. */
const dessous = (a: Etape, b: Etape, c: Etape): boolean => (b.haut - a.haut) * (c.loin - a.loin) <= (c.haut - a.haut) * (b.loin - a.loin)

function premiereGene(etapes: readonly Etape[], libre: (loin: number, haut: number) => boolean): Etape | null {
  for (let n = 1; n < etapes.length; n++) {
    const [a, b] = [etapes[n - 1]!, etapes[n]!]
    const pas = Math.ceil(Math.hypot(b.loin - a.loin, b.haut - a.haut) / TOUS_LES)
    for (let i = 1; i <= pas; i++) {
      const point = { loin: a.loin + ((b.loin - a.loin) * i) / pas, haut: a.haut + ((b.haut - a.haut) * i) / pas }
      if (!libre(point.loin, point.haut)) return point
    }
  }
  return null
}
