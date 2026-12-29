import { CORPS } from './film/jouer'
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
/**
 * Quand il suit vraiment quelqu'un (`franc`) : la tête va plus loin de côté, et le buste l'aide dès que c'est au-delà de
 * `SANS_LE_BUSTE`. Passé `DERRIERE`, il renonce.
 */
const [DE_COTE_FRANC, SANS_LE_BUSTE, BUSTE_MAX, DERRIERE] = [1.15, 0.7, 0.4, 2.6]
/** En marchant : jusqu'où la tête, et le buste avec. Au-delà, son cou se dévisse. */
const [DE_COTE_EN_MARCHE, BUSTE_EN_MARCHE] = [0.96, 0.55]

export interface Jeu {
  /** L'animation qu'il joue, et où il en est, de 0 à 1. */
  anim: string
  place: number
  /** Le temps que met ce changement d'animation, en secondes. 0 : d'un coup. */
  fondu: number
  /** Le geste change avec l'élan du précédent : voir `Animations.couper`. */
  elan?: boolean
  /** La hauteur du sol où ses semelles doivent toucher, pour un geste accroupi. Absente : la pose reste telle quelle. */
  colle?: number
}

export interface Regard {
  point: THREE.Vector3
  part: number
  droit?: boolean
  /** De 0 à 1 : combien il le suit vraiment, tête et buste, au lieu de tourner seulement un peu vers lui. */
  franc?: number
  /** Il marche : sa tête s'écarte moins de son buste, qui en prend davantage. */
  enMarche?: boolean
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
export type Retouches = Map<string, { tour: THREE.Quaternion; part: number; place?: THREE.Vector3 }>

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
  /** La part du regard que prend son buste, et de combien sa tête est déjà de côté quand elle se relève. */
  private buste = 0
  private axe = 0
  /** Il suit franchement du regard : sa tête part et arrive en douceur, par ce relais. */
  suit = false
  private readonly relais = [0, 0, 0, 0]
  /** Sa tête au repos, vue de son corps : de quoi savoir où elle pointe pendant une animation. */
  private readonly droitDevant = new THREE.Quaternion()
  /** Combien ses mains restent dans ses poches, de 0 à 1. */
  poche = 1
  /** Les os retouchés à l'image d'avant, tels qu'ils étaient. */
  private readonly avantRetouche = new Map<THREE.Object3D, THREE.Quaternion>()
  /** Et la place de son bassin, quand on l'a déplacé d'un bloc. */
  private avantDeplacement: { os: THREE.Object3D; place: THREE.Vector3 } | null = null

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
    this.lacet = this.hauteur = this.attention = this.buste = this.axe = 0
    this.relais.fill(0)
    this.appuis.oublier()
    this.figurant.oublier?.()
  }

  /**
   * Sa pose à cet instant. `regarde` : le point vers lequel sa tête se tourne, et à quel point, de 0 à 1. `droit` : ses yeux
   * s'y posent, même si l'animation lui penche ou lui tourne la tête. `sol` : sa hauteur, quand il est sur ses pieds.
   */
  jouer({ anim, place, fondu, elan, colle }: Jeu, geste: Geste | null, regarde: Regard | null, dt: number, sol: number | null, retouches?: Retouches): void {
    const { corps } = this.figurant
    for (const [os, avant] of this.avantRetouche) os.quaternion.copy(avant)
    this.avantRetouche.clear()
    if (this.avantDeplacement) this.avantDeplacement.os.position.copy(this.avantDeplacement.place)
    this.avantDeplacement = null
    const animations = this.animations
    if (fondu === 0) animations.couper(0)
    else if (elan) animations.couper(fondu)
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
    // Du tronc vers les bouts : le bras avant l'avant-bras, quel que soit l'ordre où le film les dit.
    const tournes = [...retouches].filter(([nom]) => corps.a(nom)).map(([nom, { tour }]) => ({ os: corps.os(nom), tour }))
    for (const { os, tour } of tournes.sort((a, b) => profondeur(a.os) - profondeur(b.os))) {
      this.garder(os)
      os.parent!.updateWorldMatrix(true, false)
      os.parent!.getWorldQuaternion(PARENT)
      // La rotation, du repère du corps à celui du monde, puis à celui de l'os au-dessus.
      PENCHE.copy(TOUR).multiply(tour).multiply(MONDE.copy(TOUR).invert())
      os.quaternion.premultiply(PARENT).premultiply(PENCHE).premultiply(PARENT.invert())
    }
    corps.place.updateMatrixWorld(true)
    const entier = retouches.get(CORPS)
    if (!entier) return
    // Le perso entier, en dernier : tout ce qu'on vient de poser tourne avec lui, autour de ses hanches.
    const bassin = corps.os('bassin')
    this.garder(bassin)
    this.avantDeplacement = { os: bassin, place: bassin.position.clone() }
    bassin.parent!.getWorldQuaternion(PARENT)
    PENCHE.copy(TOUR).multiply(entier.tour).multiply(MONDE.copy(TOUR).invert())
    bassin.quaternion.premultiply(PARENT).premultiply(PENCHE).premultiply(PARENT.invert())
    if (entier.place) bassin.position.copy(bassin.parent!.worldToLocal(bassin.getWorldPosition(new THREE.Vector3()).add(entier.place.clone().applyQuaternion(TOUR))))
    corps.place.updateMatrixWorld(true)
  }

  private calque({ nom, buste }: Geste): Calque {
    const cle = `${nom} ${buste}`
    let calque = this.calques.get(cle)
    if (!calque) this.calques.set(cle, (calque = new Calque(this.figurant.corps, nom, (os) => BRAS.test(os) || TETE.test(os) || (buste && os === 'torse'))))
    return calque
  }

  /** La pose d'un os avant qu'on la tourne : elle revient à l'image suivante. */
  private garder(os: THREE.Object3D): void {
    if (!this.avantRetouche.has(os)) this.avantRetouche.set(os, os.quaternion.clone())
  }

  /** La tête et le cou se partagent le regard ; le buste les aide quand il suit franchement. */
  private tourner(regarde: Regard | null, vite: number): void {
    const { corps } = this.figurant
    const cap = corps.place.rotation.y
    let [lacet, hauteur, buste, axe] = [0, 0, 0, 0]
    if (regarde) {
      corps.os('tete').getWorldPosition(TETE_ICI)
      VERS.subVectors(regarde.point, TETE_ICI)
      const azimut = Math.atan2(VERS.x, VERS.z)
      const site = Math.atan2(VERS.y, Math.hypot(VERS.x, VERS.z))
      const franc = regarde.franc ?? 0
      // Là où l'animation met sa tête.
      FACE.set(0, 0, 1).applyQuaternion(this.droitDevant).applyQuaternion(corps.os('tete').getWorldQuaternion(PARENT))
      const face = Math.atan2(FACE.x, FACE.z)
      const releve = borner(site - Math.atan2(FACE.y, Math.hypot(FACE.x, FACE.z)), -DU_MENTON, DU_MENTON)
      let ecart = angleCourt(azimut - cap)
      // Ce qui est dans son dos, il ne se démonte pas le cou pour le voir.
      const devant = borner((2.4 - Math.abs(ecart)) / 0.8, 0, 1)
      lacet = borner(ecart, -DE_COTE, DE_COTE) * devant
      hauteur = borner(site, -EN_HAUT, EN_HAUT) * devant
      if (regarde.droit) {
        // Ce qui manque à sa tête pour pointer dessus.
        lacet = borner(angleCourt(azimut - face), -DE_COTE, DE_COTE) * devant
        hauteur = releve * devant
      }
      if (franc > 0) {
        const vu = borner((DERRIERE - Math.abs(ecart)) / 0.5, 0, 1)
        const [deCote, busteMax] = regarde.enMarche ? [DE_COTE_EN_MARCHE, BUSTE_EN_MARCHE] : [DE_COTE_FRANC, BUSTE_MAX]
        const tronc = Math.sign(ecart) * borner(Math.abs(ecart) - SANS_LE_BUSTE, 0, busteMax)
        const cible = borner(ecart, -deCote - Math.abs(tronc), deCote + Math.abs(tronc))
        const deja = angleCourt(face - cap)
        lacet += ((cible - tronc - deja) * vu - lacet) * franc
        hauteur += (releve * vu - hauteur) * franc
        buste = tronc * vu * franc
        axe = (deja + tronc) * vu * franc
      }
    }
    if (this.suit) {
      // Deux lissages à la suite : parti de rien, il accélère puis freine. La part du regard est prise avant, pour ne pas sauter.
      const part = regarde?.part ?? 0
      const pas = vite === 1 ? 1 : 1 - (1 - vite) ** (7 / 6)
      const vises = [lacet * part, hauteur * part, buste * part, axe]
      for (let i = 0; i < 4; i++) this.relais[i]! += (vises[i]! - this.relais[i]!) * pas
      this.lacet += (this.relais[0]! - this.lacet) * pas
      this.hauteur += (this.relais[1]! - this.hauteur) * pas
      this.buste += (this.relais[2]! - this.buste) * pas
      this.axe += (this.relais[3]! - this.axe) * pas
      this.attention = 1
    } else {
      this.lacet += (lacet - this.lacet) * vite
      this.hauteur += (hauteur - this.hauteur) * vite
      this.buste += (buste - this.buste) * vite
      this.axe += (axe - this.axe) * vite
      this.attention = lisser(this.attention, regarde?.part ?? 0, 5, vite === 1 ? 10 : -Math.log(1 - vite) / 6)
    }
    if (this.attention < 0.01) return
    if (Math.abs(this.buste) > 1e-3 && corps.a('torse')) {
      const os = corps.os('torse')
      this.garder(os)
      this.pivoter(os, TOUR.setFromAxisAngle(HAUT, this.buste * this.attention))
    }
    DROITE.set(-Math.cos(cap + this.axe), 0, Math.sin(cap + this.axe))
    for (const nom of ['cou', 'tete']) {
      TOUR.setFromAxisAngle(HAUT, (this.lacet * this.attention) / 2)
      PENCHE.setFromAxisAngle(DROITE, (this.hauteur * this.attention) / 2)
      this.pivoter(corps.os(nom), TOUR.multiply(PENCHE))
    }
  }

  /** Tourne un os d'une rotation donnée dans le monde, écrite dans le repère de l'os au-dessus. */
  private pivoter(os: THREE.Object3D, rotation: THREE.Quaternion): void {
    os.parent!.updateWorldMatrix(true, false)
    os.parent!.getWorldQuaternion(PARENT)
    os.quaternion.premultiply(PARENT).premultiply(rotation).premultiply(PARENT.invert())
  }
}

const MAINS: readonly Main[] = ['G', 'D']
const MONDE = new THREE.Quaternion()

/** À combien d'os de la racine il est. */
function profondeur(os: THREE.Object3D): number {
  let n = 0
  for (let dessus = os.parent; dessus; dessus = dessus.parent) n++
  return n
}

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
