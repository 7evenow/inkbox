import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { borner, melanger } from '../../../commun/maths'

/** Sa veste au repos, en haut puis à l'ourlet : à quelle hauteur, sa demi-largeur, son milieu et sa demi-profondeur. En mètres. */
const [HAUT, BAS] = [
  { y: 1.218, large: 0.129, milieu: -0.029, profond: 0.127 },
  { y: 1.01, large: 0.18, milieu: -0.007, profond: 0.166 },
]
/** Entre un ovale (2) et un rectangle, comme sur le modèle. */
const CARRE = 2.6
/** L'épaisseur de son bras. Sous l'ourlet, plus rien ne le gêne : ça s'efface sur cette hauteur. */
const [BRAS, EFFACE] = [0.038, 0.05]
/** Un coude ne tourne pas plus que ça, en radians. Quand tourner n'écarte presque plus, il renonce. */
const [AU_PLUS, PEINE] = [0.9, 0.03]

/**
 * Les gestes sont faits pour un corps mince ; sa veste, elle, est large. Un coude qui y entrerait
 * s'écarte en tournant autour de la ligne qui va de l'épaule au poignet : la main reste où elle est.
 */
export class Coudes {
  private readonly torse: THREE.Object3D
  private readonly repos: THREE.Matrix4
  private readonly bras: readonly { epaule: THREE.Object3D; coude: THREE.Object3D; poignet: THREE.Object3D }[]

  /** À créer tant qu'il est au repos. */
  constructor(perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    this.torse = perso.os('torse')
    this.repos = perso.modele.matrixWorld.clone().invert().multiply(this.torse.matrixWorld)
    this.bras = (['G', 'D'] as const).map((cote) => ({ epaule: perso.os(`bras${cote}`), coude: perso.os(`avantbras${cote}`), poignet: perso.os(`main${cote}`) }))
  }

  /** À appeler une fois sa pose choisie. */
  ecarter(): void {
    // De la ville à son corps au repos : c'est là qu'on connaît la forme de sa veste.
    versLeRepos.copy(this.torse.matrixWorld).invert().premultiply(this.repos)
    versLaVille.copy(versLeRepos).invert()
    for (const { epaule, coude, poignet } of this.bras) {
      debut.setFromMatrixPosition(epaule.matrixWorld)
      axe.setFromMatrixPosition(poignet.matrixWorld).sub(debut).normalize()
      let total = 0
      for (let essai = 0; essai < 3; essai++) {
        ici.setFromMatrixPosition(coude.matrixWorld)
        const dedans = entre(vu.copy(ici).applyMatrix4(versLeRepos))
        if (dedans <= 0) break
        dehors.transformDirection(versLaVille)
        ici.sub(debut)
        const ecarte = ici.cross(axe).negate().dot(dehors)
        const angle = borner(total + (dedans * ecarte) / (ecarte * ecarte + PEINE * PEINE), -AU_PLUS, AU_PLUS) - total
        total += angle
        tourner(epaule, tour.setFromAxisAngle(axe, angle))
      }
      if (total !== 0) tourner(poignet, tour.setFromAxisAngle(axe, -total))
    }
  }
}

/** De combien ce point est dans sa veste, et dans `dehors`, par où en sortir. */
function entre({ x, y, z }: THREE.Vector3): number {
  const place = borner((HAUT.y - y) / (HAUT.y - BAS.y), 0, 1.2)
  const cote = x / melanger(HAUT.large, BAS.large, place)
  const face = (z - melanger(HAUT.milieu, BAS.milieu, place)) / melanger(HAUT.profond, BAS.profond, place)
  const loin = (Math.abs(cote) ** CARRE + Math.abs(face) ** CARRE) ** (1 / CARRE)
  const rayon = Math.hypot(x, z - melanger(HAUT.milieu, BAS.milieu, place))
  dehors.set(Math.sign(cote) * Math.abs(cote) ** (CARRE - 1), 0, Math.sign(face) * Math.abs(face) ** (CARRE - 1)).normalize()
  return (rayon / Math.max(loin, 0.2) - rayon + BRAS) * borner((y - BAS.y + EFFACE) / EFFACE, 0, 1)
}

const [versLeRepos, versLaVille] = [new THREE.Matrix4(), new THREE.Matrix4()]
const [debut, axe, ici, vu, dehors] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const tour = new THREE.Quaternion()
