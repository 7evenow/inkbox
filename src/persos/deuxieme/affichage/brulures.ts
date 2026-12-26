import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import HASARD from '../../../affichage/nuanceurs/hasard.glsl?raw'
import { hasard } from '../../../commun/maths'
import type { Impact, Terrain } from '../../../simulation/terrain'
import COULEURS from './nuanceurs/brulure.frag.glsl?raw'
import SOMMETS from './nuanceurs/brulure.vert.glsl?raw'
import { Volee } from './volee'

/** Autant restent à la fois. */
const PLACES = 48
/** Pour chacune : son centre, la face où elle est posée, vers sa droite, ce qu'il y a de cette face autour d'elle, et sa vie. */
const CHAMPS = { centre: 3, face: 3, droite: 3, bornes: 4, vie: 4 } as const
/** Presque à plat, c'est un sol. En dessous de ça, c'est un mur. */
const [A_PLAT, DROIT] = [0.7, 0.1]
/** Une marque n'a pas de contour. */
const RIEN = 'out vec4 couleur; void main() { couleur = vec4(0.); discard; }'

/** Là où elle explose, la ville garde la marque : une étoile noire, des fissures qui rougeoient, puis plus rien. */
export class Brulures {
  private readonly volee: Volee
  private readonly tirage = hasard(53)

  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
  ) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [HASARD, COULEURS], encre: [RIEN] }, {}, { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `ou` : le point touché. `taille` : jusqu'où vont ses pointes, en mètres. Rien sur ce qui bouge, ou sur ce qui est trop mince pour ça. */
  marquer(ou: THREE.Vector3, { nx, ny, nz, solide }: Impact, taille: number, duree: number): void {
    const { forme, element, cos, sin, demiL, demiP, montee, bas, haut } = solide
    if (forme === 'cylindre' || element.fin || element.role || this.terrain.mobiles.includes(solide)) return
    const [dx, dz] = [ou.x - solide.x, ou.z - solide.z]
    // Où l'on est sur lui, vu de face, et ses deux axes dans la ville.
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos]
    let droite: [number, number, number]
    let bornes: [number, number, number, number]
    if (ny > A_PLAT) {
      const pente = Math.hypot(1, montee)
      droite = [cos, 0, -sin]
      bornes = [-demiL - lx, demiL - lx, (-demiP - lz) * pente, (demiP - lz) * pente]
    } else if (Math.abs(ny) < DROIT && forme === 'boite') {
      droite = [-nz, 0, nx]
      // Vers sa droite, on longe l'un des deux axes, dans un sens ou dans l'autre.
      const surX = droite[0] * cos - droite[2] * sin
      const surZ = droite[0] * sin + droite[2] * cos
      const [sens, demi, la] = Math.abs(surX) > Math.abs(surZ) ? [Math.sign(surX), demiL, lx] : [Math.sign(surZ), demiP, lz]
      bornes = [-demi - sens * la, demi - sens * la, bas - ou.y, haut - ou.y]
    } else return
    const debut = this.volee.temps
    this.volee.naitre(debut + duree, ou.toArray(), [nx, ny, nz], droite, bornes, [debut, duree, taille, this.tirage()])
  }
}
