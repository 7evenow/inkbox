import * as THREE from 'three'
import type { Moule } from '../../../affichage/moule'
import FILETS from '../../../affichage/nuanceurs/filets.glsl?raw'
import { type Nuanceurs, Perso } from '../../../affichage/perso'
import { mesurerLesMembres } from './membres'
import COULEUR from './nuanceurs/corps.frag.glsl?raw'
import SOMMETS from './nuanceurs/corps.vert.glsl?raw'
import TRAIT from './nuanceurs/corps-encre.frag.glsl?raw'
import FONDU from './nuanceurs/fondu.glsl?raw'
import LIQUIDE from './nuanceurs/liquide.glsl?raw'

const LES_SIENS: Nuanceurs = {
  sommets: [SOMMETS],
  aplats: [FILETS, FONDU, LIQUIDE, COULEUR],
  trait: [FILETS, FONDU, TRAIT],
  ombre: [FILETS, FONDU, 'void main() { fondre(vPosition); couleur = vec4(1.); }'],
  motifs: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3000 },
}

/** Plus bas que le bout de ses doigts : rien n'est couvert. */
export const SANS_ENCRE = -0.3
/** Il fond dans l'encre : de 0 (ses couleurs) à 1 (tout noir), de 0 (entier) à 1 (disparu), et dans quel sens il s'étire. Ses effets y écrivent, ses nuanceurs le lisent. */
const encre = () => ({
  uNoirceur: { value: 0 },
  uVide: { value: 0 },
  /** 1 : l'encre qui le recouvre est celle de sa course, luisante et parcourue de filets. */
  uLiquide: { value: 0 },
  uSens: { value: new THREE.Vector3(0, 0, 1) },
  /** Le cœur de sa masse d'encre, à quel point il s'y est fondu, et la hauteur de ses pieds. */
  uMasse: { value: new THREE.Vector4(0, 0, 0, 0) },
  uPieds: { value: 0 },
  /** L'encre de son pouvoir : jusqu'où elle grimpe sur son bras gauche et sur le droit, en mètres depuis le poignet. */
  uManche: { value: new THREE.Vector2(SANS_ENCRE, SANS_ENCRE) },
  uCoule: { value: 0 },
  /** Jusqu'où ses bras ont laissé place à une lame ou à des tentacules : ce qui est plus près des doigts ne se voit plus. */
  uSansBras: { value: new THREE.Vector2(SANS_ENCRE, SANS_ENCRE) },
  /** La même, sur ses jambes : jusqu'à quelle hauteur, depuis la semelle. Et le sol sous lequel rien ne se voit, quand elles ont éclaté. */
  uJambes: { value: SANS_ENCRE },
  uSol: { value: -1e6 },
  /** Dans son territoire, 1 : son contour s'éclaire, pour qu'il ne se perde pas sur l'encre. */
  uPossede: { value: 0 },
})

export interface Tenue {
  noir: boolean
  capuche: boolean
}

/** Son corps : il change de tenue, et il fond dans l'encre. */
export class CorpsDuPremier extends Perso {
  override readonly nuanceurs = LES_SIENS
  override readonly uniformes = encre()
  readonly tenue: Tenue = { noir: false, capuche: false }
  private enEncre = false
  /** Son territoire le transforme. */
  private possede = false

  constructor(moule: Moule) {
    super(moule.avec('membre', 4, mesurerLesMembres))
    this.habiller({})
  }

  habiller(tenue: Partial<Tenue>): void {
    Object.assign(this.tenue, tenue)
    const { noir, capuche } = this.tenue
    this.montrer(this.possede ? ['territoire', 'sans_capuche'] : [noir || this.enEncre ? 'ombre' : 'humain', capuche ? 'capuche' : 'sans_capuche', 'ailleurs'])
  }

  /** En encre, il prend sa forme transformée, sans changer de tenue. */
  transformer(enEncre: boolean): void {
    if (enEncre === this.enEncre) return
    this.enEncre = enEncre
    this.habiller({})
  }

  /** Dans son territoire, il a une forme à elle seule, quelle que soit sa tenue. */
  posseder(possede: boolean): void {
    if (possede === this.possede) return
    this.possede = possede
    this.habiller({})
  }
}
