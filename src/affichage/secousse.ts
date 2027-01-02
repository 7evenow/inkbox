import * as THREE from 'three'
import { borner } from '../commun/maths'
import type { Reaction } from '../simulation/adversaires/effets'
import { tourner } from './mains'
import type { Perso } from './perso'

/**
 * La secousse d'un coup, calculée par-dessus son geste. L'endroit touché part dans le sens du coup, le reste suit avec du retard, puis tout revient en balançant un peu.
 * Un coup au ventre le plie, un crochet lui tourne la tête, un coup plus fort le secoue plus.
 */

/** Chaque os est un ressort : combien de fois par seconde il se balance. Et de combien il tourne au plus, en degrés. */
const OS = {
  dos: [3, 24], torse: [3.4, 26], cou: [4.2, 16], tete: [4.4, 32], brasG: [2.9, 30], brasD: [2.9, 30], avantbrasG: [3.4, 30], avantbrasD: [3.4, 30], cuisseG: [3.6, 16], cuisseD: [3.6, 16],
} as const
type Os = keyof typeof OS
const TOUS = Object.keys(OS) as Os[]
/** Ce qui le freine : à 1, il ne dépasse jamais. Et la part de son élan qui reste au plus loin, avec ce frein. */
const FREIN = 0.38
const AU_PLUS_LOIN = Math.exp((-FREIN / Math.sqrt(1 - FREIN ** 2)) * Math.acos(FREIN))
/** Un pas de calcul au plus, en secondes : à 60 ou à 144 images par seconde, il se balance pareil. */
const PAS = 1 / 240
/** Pendant que tout est arrêté sur le choc, la secousse, elle, continue un peu : c'est elle qu'on voit. */
const SUR_LE_CHOC = 0.55

type Zone = 'tete' | 'torse' | 'ventre' | 'jambeG' | 'jambeD'
/** Selon l'endroit touché, de combien chaque os penche dans le sens du coup, et de combien il tourne sur lui-même, en degrés. Moins : il part à l'envers, parce qu'il reste en arrière. */
const PENCHE: Readonly<Record<Zone, Partial<Record<Os, number>>>> = {
  tete: { dos: 4, torse: 7, cou: 9, tete: 20, brasG: -10, brasD: -10, avantbrasG: -8, avantbrasD: -8 },
  torse: { dos: 9, torse: 12, cou: -5, tete: -15, brasG: -16, brasD: -16, avantbrasG: -12, avantbrasD: -12 },
  ventre: { dos: -15, torse: -15, cou: -7, tete: -11, brasG: -14, brasD: -14, avantbrasG: -12, avantbrasD: -12 },
  jambeG: { dos: -7, torse: -5, tete: -8, cuisseG: -13 },
  jambeD: { dos: -7, torse: -5, tete: -8, cuisseD: -13 },
}
const TOURNE: Readonly<Record<Zone, Partial<Record<Os, number>>>> = {
  tete: { dos: 4, torse: 8, cou: 8, tete: 26 },
  torse: { dos: 10, torse: 17, tete: -9 },
  ventre: { dos: 12, torse: 9 },
  jambeG: { dos: 6 },
  jambeD: { dos: 6 },
}
/** Touché à cette distance de son axe, il tourne autant qu'il peut, en mètres. */
const BRAS_DE_LEVIER = 0.13
/** Le point du corps le plus proche du coup dit la zone. */
const ZONES: Readonly<Record<string, Zone>> = { tete: 'tete', torse: 'torse', bassin: 'ventre', molletG: 'jambeG', molletD: 'jambeD' }
/** Trop loin de ce qui frappe, en mètres : c'est un tir, ou une explosion. Le genre de coup dit alors où il le prend. */
const PRES = 0.5
const SANS_TOUCHER: Readonly<Record<Reaction, Zone>> = { côté: 'tete', visage: 'tete', ventre: 'ventre', tour: 'torse', dessus: 'tete', secousse: 'torse', fort: 'torse' }
/** Ce que chaque réaction a de force en plus ou en moins. */
const FORCES: Readonly<Record<Reaction, number>> = { côté: 1, visage: 1, ventre: 1.1, tour: 1.1, dessus: 1.1, secousse: 0.5, fort: 1.4 }

export interface CoupRecu {
  /** Le combientième : un de plus, et c'est un nouveau coup. */
  readonly n: number
  readonly dx: number
  readonly dz: number
  readonly force: number
}

export class Secousse {
  private readonly os: readonly { readonly nom: Os; readonly os: THREE.Object3D; readonly angle: THREE.Vector3; readonly va: THREE.Vector3; readonly w: number; readonly max: number }[]
  private readonly reperes: readonly (readonly [Zone, THREE.Object3D])[]
  private vif = false

  constructor(private readonly perso: Perso) {
    this.os = TOUS.map((nom) => ({ nom, os: perso.os(nom), angle: new THREE.Vector3(), va: new THREE.Vector3(), w: 2 * Math.PI * OS[nom][0], max: THREE.MathUtils.degToRad(OS[nom][1]) }))
    this.reperes = Object.entries(ZONES).map(([nom, zone]) => [zone, perso.os(nom)] as const)
  }

  /** Il prend ce coup. `frappeurs` : les mains et les pieds de celle qui frappe. `part` : ce que son geste ne montre pas déjà. */
  frapper({ dx, dz, force }: CoupRecu, reaction: Reaction, miroir: boolean, frappeurs: readonly THREE.Vector3[], part: number): void {
    const crochet = reaction === 'côté' || reaction === 'tour'
    // Un crochet arrive de côté. Vu par elle, sa droite l'envoie vers la gauche.
    const cote = crochet ? (miroir ? 1 : -1) : 0
    const sens = SENS.set(dx * (crochet ? 0.55 : 1) - dz * cote * 0.85, 0, dz * (crochet ? 0.55 : 1) + dx * cote * 0.85).normalize()
    const [zone, ou] = this.chercher(frappeurs, reaction, sens)
    const axe = AXE.crossVectors(HAUT, sens).multiplyScalar(reaction === 'dessus' ? -1 : 1)
    const centre = CENTRE.setFromMatrixPosition(this.perso.os('torse').matrixWorld)
    const levier = borner(((ou.z - centre.z) * sens.x - (ou.x - centre.x) * sens.z) / BRAS_DE_LEVIER, -1, 1)
    const fort = force * FORCES[reaction] * part
    for (const { nom, va, w } of this.os) {
      const elan = (THREE.MathUtils.degToRad(1) * fort * w) / AU_PLUS_LOIN
      va.addScaledVector(axe, (PENCHE[zone][nom] ?? 0) * elan)
      va.y += (TOURNE[zone][nom] ?? 0) * levier * elan
    }
    this.vif = true
  }

  private chercher(frappeurs: readonly THREE.Vector3[], reaction: Reaction, sens: THREE.Vector3): readonly [Zone, THREE.Vector3] {
    let [proche, zone]: [number, Zone | null] = [PRES, null]
    for (const [une, os] of this.reperes) {
      ICI.setFromMatrixPosition(os.matrixWorld)
      if (une === 'tete') ICI.y += 0.12
      for (const la of frappeurs) {
        const loin = la.distanceTo(ICI)
        if (loin < proche) {
          ;[proche, zone] = [loin, une]
          OU.copy(la)
        }
      }
    }
    if (zone) return [zone, OU]
    zone = SANS_TOUCHER[reaction]
    return [zone, OU.setFromMatrixPosition(this.perso.os(zone === 'tete' ? 'tete' : 'torse').matrixWorld).addScaledVector(sens, -0.12)]
  }

  /** À chaque image, une fois son geste écrit et son corps à sa place. `fige` : tout est arrêté sur le choc. */
  avancer(fige: boolean, dt: number): void {
    if (!this.vif) return
    const temps = Math.min(dt, 0.1) * (fige ? SUR_LE_CHOC : 1)
    const pas = Math.max(1, Math.ceil(temps / PAS))
    const h = temps / pas
    let reste = 0
    for (const { os, angle, va, w, max } of this.os) {
      for (let n = 0; n < pas; n++) {
        va.addScaledVector(angle, -w * w * h).multiplyScalar(Math.exp(-2 * FREIN * w * h))
        angle.addScaledVector(va, h)
      }
      if (angle.length() > max) angle.setLength(max)
      const tour = angle.length()
      reste = Math.max(reste, tour, va.length() / w)
      if (tour > 1e-4) tourner(os, TOUR.setFromAxisAngle(ICI.copy(angle).divideScalar(tour), tour))
    }
    if (reste < 0.003) this.oublier()
  }

  oublier(): void {
    if (!this.vif) return
    this.vif = false
    for (const { angle, va } of this.os) {
      angle.set(0, 0, 0)
      va.set(0, 0, 0)
    }
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const [SENS, AXE, CENTRE, ICI, OU] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const TOUR = new THREE.Quaternion()
