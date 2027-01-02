import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import ENCRE_DE_DEBRIS from './nuanceurs/debris-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/debris.frag.glsl?raw'
import SOMMETS from './nuanceurs/debris.vert.glsl?raw'
import { type Suite, Volee } from './volee'

/** Autant vivent à la fois. */
const PLACES = 90
/** Pour chacun : d'où il part, à quelle vitesse, sa vie, et la hauteur du sol où il retombe. */
const CHAMPS = { depart: 3, lancee: 3, vie: 4, sol: 1 } as const
/** Ce qu'il pèse, en m/s² : le même nombre est dans son nuanceur. */
const POIDS = 24
/** Il cherche le sol où il retombera d'un peu plus haut que son départ, en mètres. */
const AU_DESSUS = 0.6

/** Les morceaux de toit et de mur que ses explosions arrachent : des cubes ébréchés, qui volent, rebondissent et s'arrêtent. */
export class Debris {
  private readonly volee: Volee
  private readonly tirage = hasard(37)

  /** `brulants` : une explosion vient de les arracher, et non un coup. */
  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
    brulants = true,
  ) {
    const cube = new THREE.BoxGeometry(1, 1, 1).toNonIndexed()
    cube.deleteAttribute('normal')
    cube.deleteAttribute('uv')
    this.volee = new Volee(loge, cube, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [ENCRE, ENCRE_DE_DEBRIS] }, { uSoleil: loge.soleil, uBrulants: { value: brulants } })
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `lancee` : sa vitesse en partant, en m/s. `taille` : son côté, en mètres. */
  naitre(ou: THREE.Vector3, lancee: THREE.Vector3, taille: number, duree: number, { retard = 0 }: Suite = {}): void {
    const debut = this.volee.temps + retard
    // Il retombe là où il aura volé : plus bas que le toit, s'il en sort.
    const enLAir = Math.min(duree, (2 * Math.max(0.5, lancee.y)) / POIDS)
    const sol = this.terrain.sol(ou.x + lancee.x * enLAir, ou.z + lancee.z * enLAir, 0, ou.y + AU_DESSUS)?.hauteur ?? ou.y - 50
    this.volee.naitre(debut + duree, ou.toArray(), lancee.toArray(), [debut, duree, taille, this.tirage()], [sol])
  }
}
