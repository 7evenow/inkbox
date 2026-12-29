import * as THREE from 'three'
import { Animations, Calque } from '../affichage/animations'
import type { Figurant } from '../affichage/figurant'
import type { Loge } from '../affichage/loge'
import type { Moule, Mouvements } from '../affichage/moule'
import { angleCourt, borner, lisser } from '../commun/maths'
import { Appuis } from './appuis'
import { type Main, Poches } from './poches'

/** Un perso comme une scène le reçoit : son modèle, et de quoi en faire quelqu'un qui joue. */
export interface Role {
  readonly moule: Moule
  figurant(moule: Moule): Figurant
}

/** Ce qu'un geste prend par-dessus la marche ou l'assise : les bras et la tête, parfois le buste avec. */
const BRAS = /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)[GD]$/
const TETE = /^(cou|tete)$/
/** Ses mèches, ses étoffes : les animations communes ne les tiennent pas, ses marches à lui les font vivre. */
const SOUPLE = /^(meche|aile)/

/** Jusqu'où sa tête se tourne vers ce qu'il regarde, de côté et en hauteur, en radians. */
const [DE_COTE, EN_HAUT] = [1.05, 0.42]
/** Et jusqu'où son menton se relève ou se baisse pour regarder droit, quand l'animation le penche. */
const DU_MENTON = 0.75

export interface Jeu {
  /** L'animation qu'il joue, et où il en est, de 0 à 1. */
  anim: string
  place: number
  /** Le temps que met ce changement d'animation, en secondes. 0 : d'un coup. */
  fondu: number
  /** La hauteur du sol où ses semelles doivent toucher, pour un geste accroupi. Absente : la pose reste telle quelle. */
  colle?: number
}

export interface Regard {
  point: THREE.Vector3
  part: number
  droit?: boolean
}

export interface Geste {
  nom: string
  /** De 0 à 1 dans le geste, et sa part dans la pose. */
  place: number
  part: number
  /** Il prend aussi le buste. */
  buste: boolean
  /** La seule main qu'il prend ; sans rien, les deux. */
  main?: Main
}

/** Des os tournés par-dessus l'animation, dans le repère du corps, et la part de chaque retouche. */
export type Retouches = Map<string, { tour: THREE.Quaternion; part: number }>

/** Quelqu'un qui joue : on lui dit où il est, ce qu'il fait et ce qu'il regarde, image par image. */
export class Acteur {
  readonly figurant: Figurant
  private readonly moule: Moule
  private readonly animations: Animations
  private readonly calques = new Map<string, Calque>()
  private readonly cacher: (visible: boolean) => void
  private meches: Calque | null = null
  private readonly appuis: Appuis
  private readonly poches: Poches | null
  private lacet = 0
  private hauteur = 0
  private attention = 0
  /** Sa tête au repos, vue de son corps : de quoi savoir où elle pointe pendant une animation. */
  private readonly droitDevant = new THREE.Quaternion()
  /** Combien ses mains restent dans ses poches, de 0 à 1. */
  poche = 1
  /** Les os retouchés à l'image d'avant, tels qu'ils étaient. */
  private readonly avantRetouche = new Map<THREE.Object3D, THREE.Quaternion>()

  constructor(loge: Loge, role: Role, gestes: Mouvements, noms: readonly string[], mainsDansLesPoches = false) {
    this.moule = role.moule.avecMouvements(gestes)
    this.figurant = role.figurant(this.moule)
    this.cacher = loge.habiter(this.figurant.corps)
    this.appuis = new Appuis(this.figurant.corps)
    this.poches = mainsDansLesPoches ? new Poches(this.figurant.corps) : null
    const { place } = this.figurant.corps
    place.updateMatrixWorld(true)
    this.figurant.corps.os('tete').getWorldQuaternion(this.droitDevant).premultiply(place.getWorldQuaternion(PARENT).invert()).invert()
    const connus = noms.filter((nom) => this.moule.animations.has(nom))
    this.animations = new Animations(this.figurant.corps, connus, {})
    if (this.moule.animations.has('Repos') && this.figurant.corps.a('meche1')) this.meches = new Calque(this.figurant.corps, 'Repos', (os) => SOUPLE.test(os))
  }

  get visible(): boolean {
    return this.figurant.corps.visible
  }

  set visible(oui: boolean) {
    this.cacher(oui)
  }

  get position(): THREE.Vector3 {
    return this.figurant.corps.place.position
  }

  a(nom: string): boolean {
    return this.moule.animations.has(nom)
  }

  /** La vitesse à laquelle ses pieds ne glissent pas, et la durée d'un cycle. */
  allure(nom: string): { vitesse: number; duree: number } {
    const infos = this.moule.infos[nom]
    return { vitesse: infos?.vitesse ?? 0, duree: infos?.duree ?? this.moule.animations.get(nom)?.duration ?? 1 }
  }

  /** Il change d'endroit d'un coup. */
  oublier(): void {
    this.lacet = this.hauteur = this.attention = 0
    this.appuis.oublier()
    this.figurant.oublier?.()
  }

  /**
   * Sa pose à cet instant. `regarde` : le point vers lequel sa tête se tourne, et à quel point, de 0 à 1. `droit` : ses yeux
   * s'y posent, même si l'animation lui penche ou lui tourne la tête. `sol` : sa hauteur, quand il est sur ses pieds.
   */
  jouer({ anim, place, fondu, colle }: Jeu, geste: Geste | null, regarde: Regard | null, dt: number, sol: number | null, retouches?: Retouches): void {
    const { corps } = this.figurant
    for (const [os, avant] of this.avantRetouche) os.quaternion.copy(avant)
    this.avantRetouche.clear()
    const animations = this.animations
    if (fondu === 0) animations.couper(0)
    animations.vider()
    const piste = animations.piste(anim)
    piste.but = 1
    piste.place = place
    animations.poser(fondu, dt)
    this.meches?.poser(place, 1)
    if (geste && geste.part > 0) this.calque(geste).poser(geste.place, geste.part)
    corps.place.updateMatrixWorld(true)
    this.tourner(regarde, fondu === 0 ? 1 : 1 - Math.exp(-6 * dt))
    corps.place.updateMatrixWorld(true)
    if (sol !== null) {
      this.appuis.tenir(sol, dt)
      // Debout, ses mains restent dans ses poches, sauf celle qu'un geste en sort.
      // Un bras retouché sort de sa poche.
      for (const main of MAINS) this.poches?.tenir(main, this.poche * (geste && (geste.main ?? main) === main ? 1 - geste.part : 1) * (1 - partDuBras(retouches, main)))
      corps.place.updateMatrixWorld(true)
    } else for (const main of MAINS) this.poches?.tenir(main, 0)
    if (colle !== undefined) {
      this.appuis.coller(colle)
      corps.place.updateMatrixWorld(true)
    }
    if (retouches) this.retoucher(retouches)
    if (fondu === 0) this.figurant.oublier?.()
    this.figurant.apres?.(dt)
    corps.place.updateMatrixWorld(true)
  }

  /** Les poses retouchées, par-dessus tout le reste. */
  private retoucher(retouches: Retouches): void {
    const { corps } = this.figurant
    TOUR.setFromAxisAngle(HAUT, corps.place.rotation.y)
    for (const [nom, { tour }] of retouches) {
      if (!corps.a(nom)) continue
      const os = corps.os(nom)
      this.avantRetouche.set(os, os.quaternion.clone())
      os.parent!.updateWorldMatrix(true, false)
      os.parent!.getWorldQuaternion(PARENT)
      // La rotation, du repère du corps à celui du monde, puis à celui de l'os au-dessus.
      PENCHE.copy(TOUR).multiply(tour).multiply(MONDE.copy(TOUR).invert())
      os.quaternion.premultiply(PARENT).premultiply(PENCHE).premultiply(PARENT.invert())
    }
    corps.place.updateMatrixWorld(true)
  }

  private calque({ nom, buste }: Geste): Calque {
    const cle = `${nom} ${buste}`
    let calque = this.calques.get(cle)
    if (!calque) this.calques.set(cle, (calque = new Calque(this.figurant.corps, nom, (os) => BRAS.test(os) || TETE.test(os) || (buste && os === 'torse'))))
    return calque
  }

  /** La tête et le cou se partagent le regard. */
  private tourner(regarde: Regard | null, vite: number): void {
    const { corps } = this.figurant
    let [lacet, hauteur] = [0, 0]
    if (regarde) {
      corps.os('tete').getWorldPosition(TETE_ICI)
      VERS.subVectors(regarde.point, TETE_ICI)
      let ecart = angleCourt(Math.atan2(VERS.x, VERS.z) - corps.place.rotation.y)
      // Ce qui est dans son dos, il ne se démonte pas le cou pour le voir.
      const devant = borner((2.4 - Math.abs(ecart)) / 0.8, 0, 1)
      lacet = borner(ecart, -DE_COTE, DE_COTE) * devant
      hauteur = borner(Math.atan2(VERS.y, Math.hypot(VERS.x, VERS.z)), -EN_HAUT, EN_HAUT) * devant
      if (regarde.droit) {
        // Ce qui manque à sa tête, là où l'animation la met, pour pointer dessus.
        FACE.set(0, 0, 1).applyQuaternion(this.droitDevant).applyQuaternion(corps.os('tete').getWorldQuaternion(PARENT))
        ecart = angleCourt(Math.atan2(VERS.x, VERS.z) - Math.atan2(FACE.x, FACE.z))
        lacet = borner(ecart, -DE_COTE, DE_COTE) * devant
        hauteur = borner(Math.atan2(VERS.y, Math.hypot(VERS.x, VERS.z)) - Math.atan2(FACE.y, Math.hypot(FACE.x, FACE.z)), -DU_MENTON, DU_MENTON) * devant
      }
    }
    this.lacet += (lacet - this.lacet) * vite
    this.hauteur += (hauteur - this.hauteur) * vite
    this.attention = lisser(this.attention, regarde?.part ?? 0, 5, vite === 1 ? 10 : -Math.log(1 - vite) / 6)
    if (this.attention < 0.01) return
    const cap = corps.place.rotation.y
    DROITE.set(-Math.cos(cap), 0, Math.sin(cap))
    for (const nom of ['cou', 'tete']) {
      const os = corps.os(nom)
      TOUR.setFromAxisAngle(HAUT, (this.lacet * this.attention) / 2)
      PENCHE.setFromAxisAngle(DROITE, (this.hauteur * this.attention) / 2)
      os.parent!.updateWorldMatrix(true, false)
      os.parent!.getWorldQuaternion(PARENT)
      // La même rotation, écrite dans le repère de l'os au-dessus.
      os.quaternion.premultiply(PARENT).premultiply(TOUR.multiply(PENCHE)).premultiply(PARENT.invert())
    }
  }
}

const MAINS: readonly Main[] = ['G', 'D']
const MONDE = new THREE.Quaternion()

function partDuBras(retouches: Retouches | undefined, main: Main): number {
  let part = 0
  for (const os of ['epaule', 'bras', 'avantbras', 'main']) part = Math.max(part, retouches?.get(os + main)?.part ?? 0)
  return part
}
const HAUT = new THREE.Vector3(0, 1, 0)
const DROITE = new THREE.Vector3()
const TETE_ICI = new THREE.Vector3()
const VERS = new THREE.Vector3()
const TOUR = new THREE.Quaternion()
const PENCHE = new THREE.Quaternion()
const PARENT = new THREE.Quaternion()
const FACE = new THREE.Vector3()
