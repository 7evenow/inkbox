import * as THREE from 'three'
import { type Loge, ORDRE } from '../../../affichage/loge'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_D_ETOILE from './nuanceurs/etoile-encre.frag.glsl?raw'
import ARC_EN_CIEL from './nuanceurs/arc-en-ciel.glsl?raw'
import COULEURS from './nuanceurs/etoile.frag.glsl?raw'
import ETOILE from './nuanceurs/etoile.glsl?raw'
import SOMMETS from './nuanceurs/etoile.vert.glsl?raw'
import { type Suite, Volee } from './volee'

/** Autant vivent à la fois. */
const PLACES = 560
/** Pour chacune : d'où elle part, jusqu'où elle va, de combien elle l'accompagne, sa vie, et son allure. */
const CHAMPS = { depart: 3, jet: 3, elan: 3, vie: 4, allure: 4 } as const
/** La nuit, elle ne brille qu'en partie, sinon elle éblouit. À 0, elle brillerait comme un néon. */
const ADOUCIE = 0.62
/** Sa lueur se fond dans l'image, et l'ombre ne l'assombrit pas. */
export const LUMINEUSES = { ordre: ORDRE.lueur, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ConstantAlphaFactor, blendAlpha: ADOUCIE, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const
const NUL = new THREE.Vector3()

/** `penche` : en radians. `large` : sa largeur pour une hauteur de 1, tout près de 0 c'est un trait. `creux` : 1 un losange, moins des branches plus fines. */
export interface Allure {
  readonly penche: number
  readonly large: number
  readonly creux: number
}

/** La matière de ses explosions : de la lumière, en étoiles à quatre branches, en éclats, en traits, en anneaux et en lances. */
export class Etoiles {
  /** Celles qui naissent en ce moment prennent toutes les couleurs. */
  irisees = false
  private readonly volee: Volee
  private readonly tirage = hasard(61)

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [ETOILE, ARC_EN_CIEL, COULEURS], encre: [ETOILE, ENCRE, ENCRE_D_ETOILE] }, {}, {}, LUMINEUSES)
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `jet` : jusqu'où elle est projetée. `branche` : la longueur de la plus grande, en mètres. */
  naitre(ou: THREE.Vector3, jet: THREE.Vector3, branche: number, duree: number, { penche, large, creux }: Allure, suite?: Suite): void {
    this.ecrire(ou, jet, branche, duree, [penche, large, creux, 0], suite)
  }

  /** Un anneau s'ouvre en travers du souffle. */
  cercler(ou: THREE.Vector3, souffle: THREE.Vector3, rayon: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, souffle, rayon, duree, [0, 1, 1, 1], suite)
  }

  /** Une lance de lumière part tout droit. `jet` : jusqu'où va sa pointe. `large` : la moitié de sa largeur, en mètres. */
  percer(ou: THREE.Vector3, jet: THREE.Vector3, large: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, jet, large, duree, [0, 1, 1, 2], suite)
  }

  private ecrire(ou: THREE.Vector3, jet: THREE.Vector3, taille: number, duree: number, allure: readonly number[], { retard = 0, elan = NUL }: Suite = {}): void {
    const debut = this.volee.temps + retard
    this.volee.naitre(debut + duree, ou.toArray(), jet.toArray(), elan.toArray(), [debut, duree, taille, this.tirage()], this.irisees ? [allure[0]!, allure[1]!, allure[2]!, allure[3]! + 4] : allure)
  }
}
