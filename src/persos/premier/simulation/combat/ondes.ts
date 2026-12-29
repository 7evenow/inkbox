import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'
import type { Lance } from './coups'

/** Elle part à cette distance devant lui. Le croissant vole à cette hauteur au-dessus du sol. En mètres. */
const [DEVANT, POITRINE] = [0.9, 1]
/** Elle emporte ceux qui ont les pieds à cette hauteur d'elle, au plus. Et leur largeur. En mètres. */
const [A_SA_HAUTEUR, LARGEUR] = [1.3, 0.3]
/** Un objet ne part pas plus vite que ça devant elle, en m/s. */
const EMPORTE = 12
/** Celui qu'elle touche se fige un instant, en secondes. */
const ARRET = 0.08

/** Une onde en route. */
export interface Onde extends Lance {
  /** D'où elle part, et sa direction. */
  readonly x: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  /** Chargée à fond : aucune garde ne l'arrête. */
  readonly pleine: boolean
  /** Ceux qu'elle a déjà touchés. */
  readonly touches: Set<Mannequin>
  /** La hauteur du sol sous elle. Le croissant, lui, file à plat, à celle d'où il est parti. */
  y: number
  /** Ce qu'elle a parcouru, et ce qu'elle avait parcouru au pas d'avant, en mètres. */
  fait: number
  avant: number
}

/** Ce que ses coups lourds envoient devant lui : ça file tout seul, droit devant, jusqu'à un mur ou jusqu'au bout. */
export class Ondes {
  readonly enRoute: Onde[] = []

  /** Son coup vient de toucher : l'onde continue derrière. */
  lancer({ corps: { x, y, z }, pouvoirs: { combat: { frappe } } }: Jeu): void {
    const { coup: { onde, perce }, cible, dx, dz } = frappe
    if (onde) this.enRoute.push({ ...onde, ...{ x, y, z, dx, dz, pleine: perce === true, fait: DEVANT, avant: DEVANT }, touches: new Set(cible ? [cible] : []) })
  }

  avancer(jeu: Jeu, dt: number): void {
    for (let i = this.enRoute.length - 1; i >= 0; i--) if (!filer(jeu, this.enRoute[i]!, dt)) this.enRoute.splice(i, 1)
  }

  revenir(): void {
    this.enRoute.length = 0
  }
}

/** Faux si elle s'arrête là. */
function filer(jeu: Jeu, onde: Onde, dt: number): boolean {
  const { terrain } = jeu
  const { x, z, dx, dz, vite, loin, genre } = onde
  const pas = Math.min(vite * dt, loin - onde.fait)
  const mur = terrain.rayon(x + dx * onde.fait, onde.y + POITRINE, z + dz * onde.fait, dx, 0, dz, pas)
  onde.avant = onde.fait
  onde.fait += mur ? mur.distance : pas
  const ici = { x: x + dx * onde.fait, z: z + dz * onde.fait }
  if (genre === 'geyser') {
    // Elle suit le sol. Au bord d'un toit, il n'y a plus rien à ouvrir.
    const sol = terrain.sol(ici.x, ici.z, 0.2, onde.y + MARCHE)
    if (!sol || sol.hauteur < onde.y - MARCHE) return false
    onde.y = sol.hauteur
  }
  emporter(jeu, onde)
  jeu.souffler({ ...ici, y: onde.y + POITRINE * 0.8, rayon: onde.large + LARGEUR, vitesse: Math.min(EMPORTE, vite), vers: [dx, 0, dz] })
  if (mur) jeu.signaler({ nom: 'onde arrêtée', x: ici.x, y: onde.y, z: ici.z, nx: mur.nx, nz: mur.nz })
  return !mur && onde.fait < loin
}

/** Tous ceux qu'elle vient de dépasser. */
function emporter(jeu: Jeu, { x, y, z, dx, dz, fait, avant, large, effet, pleine, touches }: Onde): void {
  const { adversaires } = jeu
  const { reglages } = jeu.pouvoirs
  for (const mannequin of adversaires.mannequins) {
    const [ex, ez] = [mannequin.x - x, mannequin.z - z]
    const leLong = ex * dx + ez * dz
    if (touches.has(mannequin) || !mannequin.surSesPieds || leLong > fait + LARGEUR || leLong < avant - LARGEUR) continue
    if (Math.abs(ex * dz - ez * dx) > large + LARGEUR || Math.abs(mannequin.y - y) > A_SA_HAUTEUR) continue
    touches.add(mannequin)
    if (mannequin.etat === 'couvert' && !pleine) mannequin.parer(dx, dz, ARRET, true)
    else mannequin.recevoir(effet, dx, dz, ARRET, reglages.combat.suspension)
    adversaires.menace.reveiller(jeu)
    jeu.signaler({ nom: 'mannequin heurté', x: mannequin.x, y: mannequin.y + POITRINE, z: mannequin.z, dx, dz })
  }
}
