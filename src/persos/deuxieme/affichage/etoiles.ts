import * as THREE from 'three'
import { type Loge, ORDRE } from '../../../affichage/loge'
import EFFET from '../../../affichage/nuanceurs/effet.glsl?raw'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_D_ETOILE from './nuanceurs/etoile-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/etoile.frag.glsl?raw'
import ETOILE from './nuanceurs/etoile.glsl?raw'
import SOMMETS from './nuanceurs/etoile.vert.glsl?raw'
import { type Suite, Volee } from './volee'

/** Autant vivent à la fois. */
const PLACES = 560
/** Pour chacune : d'où elle part, jusqu'où elle va, de combien elle l'accompagne, sa vie, et son allure. */
const CHAMPS = { depart: 3, jet: 3, elan: 3, vie: 4, allure: 4 } as const
/** La nuit, elle ne brille qu'en partie, sinon elle éblouit. À 0, elle brillerait comme un néon. */
const ADOUCIE = 0.72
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
  private readonly volee: Volee
  private readonly tirage = hasard(61)

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [ETOILE, COULEURS], encre: [ETOILE, ENCRE, EFFET, ENCRE_D_ETOILE] }, {}, {}, LUMINEUSES)
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `jet` : jusqu'où elle est projetée. `branche` : la longueur de la plus grande, en mètres. `rouge` : rouge ou rose, au lieu de dorée. */
  naitre(ou: THREE.Vector3, jet: THREE.Vector3, branche: number, duree: number, { penche, large, creux }: Allure, suite?: Suite, rouge = false): void {
    this.ecrire(ou, jet, branche, duree, [penche, large, creux, rouge ? -1 : 0], suite)
  }

  /** Un anneau s'ouvre en travers du souffle. */
  cercler(ou: THREE.Vector3, souffle: THREE.Vector3, rayon: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, souffle, rayon, duree, [0, 1, 1, 1], suite)
  }

  /** Une lance de lumière part tout droit. `jet` : jusqu'où va sa pointe. `large` : la moitié de sa largeur, en mètres. */
  percer(ou: THREE.Vector3, jet: THREE.Vector3, large: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, jet, large, duree, [0, 1, 1, 2], suite)
  }

  /** La chaleur d'une explosion : une boule aux bords déchiquetés, qui gonfle d'un coup et se creuse. `vers` : elle s'étire de ce côté. */
  bouler(ou: THREE.Vector3, vers: THREE.Vector3 | undefined, rayon: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, NUL, rayon, duree, [vers?.x ?? 0, vers?.y ?? 0, vers?.z ?? 0, 3], suite)
  }

  /** Avant d'éclater : tout se ramasse en un point, puis un éclair blanc. */
  amorcer(ou: THREE.Vector3, rayon: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, NUL, rayon, duree, [0, 0, 0, 4], suite)
  }

  /** Un panache de fumée dessiné, soufflé depuis là jusqu'au bout de `jet`. */
  panache(ou: THREE.Vector3, jet: THREE.Vector3, duree: number, suite?: Suite): void {
    this.ecrire(ou, jet, jet.length(), duree, [0, 0, 0, 7], suite)
  }

  /** Un trait effilé file jusque là, au bout de `jet`. */
  trait(ou: THREE.Vector3, jet: THREE.Vector3, large: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, jet, large, duree, [0, 0, 0, 5], suite)
  }

  /** Un lambeau courbe de la flamme, qui s'en va. */
  dechirer(ou: THREE.Vector3, jet: THREE.Vector3, taille: number, duree: number, suite?: Suite): void {
    this.ecrire(ou, jet, taille, duree, [0, 0, 0, 6], suite)
  }

  private ecrire(ou: THREE.Vector3, jet: THREE.Vector3, taille: number, duree: number, allure: readonly number[], { retard = 0, elan = NUL }: Suite = {}): void {
    const debut = this.volee.temps + retard
    this.volee.naitre(debut + duree, ou.toArray(), jet.toArray(), elan.toArray(), [debut, duree, taille, this.tirage()], allure)
  }
}
