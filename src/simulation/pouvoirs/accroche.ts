import { borner } from '../../commun/maths'
import { MAINS_LEVEES, RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import type { Solide } from '../terrain'

/** Il regarde droit devant, puis de plus en plus sur les côtés, et de plus en plus haut. En radians. */
const COTES = [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 0.95, -0.95, 1.2, -1.2]
const HAUTEURS = [0.35, 0.5, 0.65, 0.8, 0.95, 1.1]
/** Une accroche plus basse que ça au-dessus de ses mains ne le porterait pas. */
const HAUT_MIN = 4
/** L'endroit rêvé : à cette hauteur au-dessus de ses mains, et devant lui d'autant plus loin qu'il va vite. */
const HAUT_IDEAL = 11
const DEVANT_IDEAL = { depart: 6, avecLaVitesse: 0.35 }
/** Ce que coûte chaque mètre d'écart avec cet endroit : devant, en hauteur, et sur le côté. */
const [ECART_DEVANT, ECART_HAUT, ECART_COTE] = [0.05, 0.05, 0.02]
/** Un mur en travers de sa route l'arrêterait. */
const DROIT_DEVANT = 0.35
/** D'un balancier à l'autre, il change de côté s'il peut. */
const AUTRE_COTE = 0.5

/** Il se balance autour d'un point placé dans ces limites : devant lui, au-dessus de ses mains, et pas trop loin. */
const DEVANT = [3.5, 12] as const
const HAUT_MAX = 14
const LOIN = 16
/** En se balançant, ses pieds passent au moins à cette hauteur du sol. */
const AU_DESSUS_DU_SOL = 0.9
/** La corde la plus courte. */
const COURTE = 3.4

/** Un endroit où la mèche peut se coller, et le balancier que ça donne. */
export interface Accroche {
  readonly x: number
  readonly y: number
  readonly z: number
  /** Direction vers laquelle la surface est tournée. */
  readonly nx: number
  readonly ny: number
  readonly nz: number
  /** À sa gauche (1) ou à sa droite (-1). */
  readonly cote: number
  /** La direction où il part, en radians, et le point autour duquel il se balance : devant lui, et au-dessus de ses mains. */
  readonly cap: number
  readonly devant: number
  readonly haut: number
  /** La longueur que la corde atteint en le tirant. */
  readonly but: number
}

const tient = ({ element: { role } }: Solide): boolean => role !== 'limite' && role !== 'invisible'

/** La direction où il veut aller : là où il pousse, sinon là où il file, sinon là où regarde le joueur. */
function route({ corps, ordres }: Jeu): number {
  if (ordres.force > 0) return Math.atan2(ordres.x, ordres.z)
  return corps.vitesse > 3 ? corps.direction : (ordres.regard ?? corps.cap)
}

/** Le meilleur endroit où s'accrocher, ou null s'il n'y a rien d'assez haut devant lui. */
export function chercherUneAccroche(jeu: Jeu): Accroche | null {
  const { corps, terrain, reglages } = jeu
  const cap = route(jeu)
  const [ox, oy, oz] = [corps.x, corps.y + MAINS_LEVEES, corps.z]
  const [fx, fz] = [Math.sin(cap), Math.cos(cap)]
  const devantIdeal = DEVANT_IDEAL.depart + DEVANT_IDEAL.avecLaVitesse * corps.vitesse
  let choix: Accroche | null = null
  let meilleure = -Infinity
  for (const angle of COTES) {
    for (const pente of HAUTEURS) {
      const plat = Math.cos(pente)
      const [dx, dy, dz] = [Math.sin(cap + angle) * plat, Math.sin(pente), Math.cos(cap + angle) * plat]
      const impact = terrain.rayon(ox, oy, oz, dx, dy, dz, reglages.grappins.portee, tient)
      if (!impact) continue
      const { distance, nx, ny, nz } = impact
      const haut = dy * distance
      if (haut < HAUT_MIN) continue
      const [ex, ez] = [dx * distance, dz * distance]
      const devant = ex * fx + ez * fz
      const versLaGauche = ex * fz - ez * fx
      const cote = Math.sign(versLaGauche) || 1
      const note =
        -Math.abs(devant - devantIdeal) * ECART_DEVANT -
        Math.abs(haut - HAUT_IDEAL) * ECART_HAUT -
        Math.abs(versLaGauche) * ECART_COTE -
        (angle === 0 ? DROIT_DEVANT : 0) +
        (cote !== jeu.corde.cote ? AUTRE_COTE : 0)
      if (note <= meilleure) continue
      const balancier = preparer(jeu, cap, devant, haut)
      if (!balancier) continue
      meilleure = note
      choix = { x: ox + ex, y: oy + haut, z: oz + ez, nx, ny, nz, cote, cap, ...balancier }
    }
  }
  return choix
}

/** Ramène le point du balancier à bonne distance, et raccourcit la corde pour que ses pieds ne touchent pas le sol. */
function preparer({ corps, terrain }: Jeu, cap: number, loin: number, dessus: number): Pick<Accroche, 'devant' | 'haut' | 'but'> | null {
  let devant = borner(loin, ...DEVANT)
  let haut = Math.min(dessus, HAUT_MAX)
  const trop = Math.hypot(devant, haut) / LOIN
  if (trop > 1) {
    devant /= trop
    haut /= trop
  }
  let but = 0.93 * Math.hypot(devant, haut)
  const [fx, fz] = [Math.sin(cap), Math.cos(cap)]
  for (let avance = 0.5 * devant; avance <= 2 * devant; avance += devant / 4) {
    const sol = terrain.sol(corps.x + fx * avance, corps.z + fz * avance, RAYON_PIEDS, corps.y + haut)
    if (!sol) continue
    const place = corps.y + haut - sol.hauteur - AU_DESSUS_DU_SOL
    but = Math.min(but, place > 0 ? Math.hypot(place, avance - devant) : 0)
  }
  return but < COURTE ? null : { devant, haut, but }
}
