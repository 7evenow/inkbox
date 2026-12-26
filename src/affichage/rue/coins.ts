import type * as THREE from 'three'
import { palier } from '../../commun/maths'
import type { Coin } from '../../simulation/rue/coins'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import { carrosser } from './voitures'

const NUMERO = 32_800
/** On voit le mât de plus loin que ceux qui le gardent. En mètres. */
const LOIN = 130
/** Il est derrière eux, à cette distance du milieu. En mètres. */
const DERRIERE = 2.15
/** Le drapeau flotte à cette hauteur. Il tombe en ce temps, puis l'autre monte en celui-ci. En mètres et en secondes. */
const [HAUT, TOMBE, MONTE] = [3.5, 0.7, 1.4]

type Objets = readonly THREE.Object3D[]
interface Mat {
  readonly mat: Objets
  readonly tenu: { drapeau: Objets; feu: Objets }
  readonly libre: { drapeau: Objets; feu: Objets }
}

/** Le drapeau de la bande au-dessus de chaque coin qu'elle tient. Libéré, il tombe, et un fanion clair prend sa place. */
export class Mats {
  private readonly mats: readonly Mat[]
  private temps = 0

  constructor(loge: Loge, { tous }: Rue['coins']) {
    this.mats = tous.map((_, n) => {
      const numero = NUMERO + n * 60
      const feu = (matiere: 'neonRouge' | 'neonCyan', premier: number) => loge.porter(carrosser(({ boule }) => boule(matiere, [0, 5.08, 0], [0.15, 0.17, 0.15]), premier))
      return {
        mat: loge.porter(carrosser(({ bloc }) => {
          bloc('encre', [0, 0.14, 0], [0.56, 0.28, 0.56])
          bloc('metal', [0, 2.55, 0], [0.09, 4.8, 0.09])
        }, numero)),
        tenu: {
          drapeau: loge.porter(carrosser(({ bloc, boule }) => {
            // Un crâne au pochoir, sur les deux faces.
            bloc('corail', [0.98, 0.65, 0], [1.86, 1.24, 0.035])
            for (const cote of [-1, 1]) {
              boule('mur', [0.98, 0.76, cote * 0.02], [0.38, 0.35, 0.012])
              bloc('mur', [0.98, 0.39, cote * 0.024], [0.4, 0.28, 0.02])
              for (const oeil of [-0.14, 0.14]) boule('encre', [0.98 + oeil, 0.72, cote * 0.034], [0.095, 0.11, 0.01])
              for (const dent of [-0.08, 0.02, 0.12]) bloc('encre', [0.96 + dent, 0.33, cote * 0.036], [0.025, 0.13, 0.01])
            }
          }, numero + 6)),
          feu: feu('neonRouge', numero + 36),
        },
        libre: {
          drapeau: loge.porter(carrosser(({ bloc }) => {
            bloc('mur', [0.7, 0.86, 0], [1.3, 0.34, 0.035])
            bloc('verreAuto', [0.7, 0.52, 0], [1.3, 0.34, 0.035])
          }, numero + 40)),
          feu: feu('neonCyan', numero + 50),
        },
      }
    })
  }

  placer({ coins, passants, eveillee }: Rue, oeil: THREE.Vector3, dt: number): void {
    this.temps += dt
    coins.tous.forEach((coin, n) => this.poser(this.mats[n]!, coin, passants, eveillee && Math.hypot(coin.x - oeil.x, coin.z - oeil.z) < LOIN, n))
  }

  private poser({ mat, tenu, libre }: Mat, { x, z, cap, libre: depuis }: Coin, passants: Rue['passants'], visible: boolean, n: number): void {
    const [px, pz] = [x - Math.sin(cap) * DERRIERE, z - Math.cos(cap) * DERRIERE]
    const y = visible ? passants.hauteur(px, pz) : 0
    const chute = depuis === null ? 0 : palier(0, TOMBE, depuis)
    const monte = depuis === null ? 0 : palier(TOMBE, TOMBE + MONTE, depuis)
    // Le vent le fait tourner un peu autour du mât.
    const vent = cap + 0.22 * Math.sin(this.temps * 1.7 + n) + 0.08 * Math.sin(this.temps * 4.3 + n)
    mettre(mat, visible, px, y, pz, cap)
    mettre(tenu.drapeau, visible && chute < 1, px, y + HAUT * (1 - chute * chute), pz, vent, chute * 0.9)
    mettre(tenu.feu, visible && depuis === null, px, y, pz, cap)
    mettre(libre.drapeau, visible && monte > 0, px, y + 0.4 + (HAUT - 0.1) * monte, pz, vent)
    mettre(libre.feu, visible && monte === 1, px, y, pz, cap)
  }
}

function mettre(objets: Objets, visible: boolean, x: number, y: number, z: number, cap: number, penche = 0): void {
  for (const objet of objets) {
    objet.visible = visible
    if (!visible) continue
    objet.position.set(x, y, z)
    objet.rotation.set(0, cap, -penche, 'YXZ')
    objet.updateMatrixWorld()
  }
}
