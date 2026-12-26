import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { cache } from '../rue/cachette'

/** Il cherche son chemin tous les tant de secondes, parmi tant de directions, et regarde jusqu'à cette distance, en mètres. */
const [REFLECHIT, DIRECTIONS, REGARDE] = [0.3, 16, 12]
/** Ce qui compte : s'éloigner du perso, avoir la voie libre, ne pas revenir sur ses pas. */
const [ELOIGNE, LIBRE, SUITE] = [1, 1.7, 0.9]
/** Il a disparu quand un immeuble le cache à cette distance, ou de toute façon à celle-là. En mètres. */
const [CACHE, DE_TOUTE_FACON] = [24, 60]
/** Il court à cette vitesse, à peu près, en m/s : le perso peut le rattraper. */
const [VITESSE, VARIE] = [5.8, 0.8]

/** Quelqu'un qui s'enfuit : il prend la rue la plus dégagée qui l'éloigne du perso, et s'engouffre dans les ruelles. */
export class Fuite {
  readonly vitesse: number
  private sens: { x: number; z: number } | null = null
  private reste = 0

  constructor(tirage: () => number) {
    this.vitesse = VITESSE + tirage() * VARIE
  }

  /** Par où il court. Rien, s'il n'y a pas d'issue. */
  choisir({ corps, terrain }: Jeu, { x, y, z }: Mannequin, dt: number): { x: number; z: number } | null {
    this.reste -= dt
    if (this.reste > 0) return this.sens
    this.reste = REFLECHIT
    const [ex, ez] = [x - corps.x, z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    let [choix, mieux]: [{ x: number; z: number } | null, number] = [null, 0]
    for (let n = 0; n < DIRECTIONS; n++) {
      const angle = (n / DIRECTIONS) * 2 * Math.PI
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
      const voie = terrain.rayon(x, y + 1, z, dx, 0, dz, REGARDE)?.distance ?? REGARDE
      const sol = terrain.sol(x + dx * 1.4, z + dz * 1.4, 0.2, y + 0.6)
      if (voie < 1.2 || !sol || y - sol.hauteur > 1) continue
      const note = (ELOIGNE * (dx * ex + dz * ez)) / loin + (LIBRE * voie) / REGARDE + (this.sens ? SUITE * (dx * this.sens.x + dz * this.sens.z) : 0)
      if (!choix || note > mieux) [choix, mieux] = [{ x: dx, z: dz }, note]
    }
    this.sens = choix
    return choix
  }

  /** On ne le voit plus : il s'en est tiré. */
  loin({ corps, terrain }: Jeu, lui: Mannequin): boolean {
    const loin = Math.hypot(lui.x - corps.x, lui.z - corps.z)
    return loin > DE_TOUTE_FACON || (loin > CACHE && cache(terrain, corps, lui))
  }
}
