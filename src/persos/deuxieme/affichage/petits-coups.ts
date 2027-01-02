import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { melanger, Ressort } from '../../../commun/maths'

/**
 * De petits coups de vol à la suite, calculés par-dessus sa pose. Chaque coup souffle ses jambes et ses bras derrière elle, puis elle les ramène et change de jambe :
 * elle ne refait jamais deux fois le même geste, et ne se fige dans aucun. Son buste, lui, ne balance pas : voir `couche` dans `poses-de-vol.ts`.
 */

/** Une jambe devant, l'autre derrière : la cuisse et le genou de chacune, en degrés. */
const [DEVANT, DERRIERE] = [[-44, 38], [20, 14]] as const
/** Sa pose à plat a déjà la jambe gauche devant : de quoi les remettre ensemble, en degrés. */
const ENSEMBLE = 15
/** Un coup les souffle : les cuisses, les genoux, les bras, et le buste qui encaisse, en degrés. */
const SOUFFLE = { cuisse: 24, genou: -20, bras: 8, dos: 5 } as const
/** Entre deux coups, ses bras reviennent devant et s'écartent, et s'opposent à ses jambes, de tant de degrés. */
const [REVIENNENT, S_ECARTENT, S_OPPOSENT] = [-40, 16, 16]
/** La vivacité du changement de jambe, celle du coup, et celle avec laquelle tout s'installe ou s'efface. */
const [CHANGE, CLAQUE, ENTRE] = [17, 15, 22]
/** Elle ne change de jambe que si ce temps a passé, en secondes : à tout petits coups très rapides, elle pédalerait. */
const LE_TEMPS = 0.2
/** Ses membres ne font jamais tout à fait la même chose : d'un coup à l'autre, l'ampleur change de tant. */
const VARIE = [1, 0.72, 1.15, 0.85] as const

/** Sa tête ne se baisse jamais plus que ça, en radians. */
const BAISSE = 1

export class PetitsCoups {
  private readonly part = new Ressort()
  private readonly cote = new Ressort(1)
  private readonly souffle = new Ressort()
  private devant = 1
  private combien = 0
  private depuis = Infinity
  private readonly sens = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()

  constructor(private readonly perso: Perso) {}

  oublier(): void {
    this.part.poser(0)
    this.souffle.poser(0)
  }

  /** Un coup part. */
  partir(): void {
    if (this.depuis > LE_TEMPS) {
      this.devant *= -1
      this.combien++
      this.depuis = 0
    }
    // Il monte à 1, puis retombe tout seul.
    this.souffle.vitesse = Math.E * CLAQUE
  }

  /** `redresse` : de combien elle est plus droite que sa route, en radians. `petit` : à quel point elle vole par petits coups, de 0 à 1. */
  avancer(redresse: number, petit: number, dt: number): void {
    this.depuis += dt
    const part = this.part.avancer(petit, ENTRE, dt)
    const ampleur = VARIE[this.combien % VARIE.length]!
    const cote = this.cote.avancer(this.devant * ampleur, CHANGE, dt)
    const souffle = Math.min(1, this.souffle.avancer(0, CLAQUE, dt))
    if (part < 0.01) return
    this.perso.place.updateMatrixWorld(true)
    this.perso.modele.getWorldQuaternion(this.sens)
    this.tourner('dos', TRAVERS, SOUFFLE.dos * souffle * part)
    // Sa pose lève la tête pour regarder devant elle à plat ventre : plus droite, elle la baisse d'autant.
    for (const os of ['cou', 'tete']) this.tourner(os, TRAVERS, THREE.MathUtils.radToDeg(Math.min(BAISSE, redresse) / 2) * part)
    for (const [c, signe] of [['G', 1], ['D', -1]] as const) {
      const devant = (1 + signe * cote) / 2
      this.tourner(`cuisse${c}`, TRAVERS, (signe * ENSEMBLE + melanger(DERRIERE[0], DEVANT[0], devant) + SOUFFLE.cuisse * souffle) * part)
      this.tourner(`mollet${c}`, TRAVERS, (melanger(DERRIERE[1], DEVANT[1], devant) + SOUFFLE.genou * souffle) * part)
      this.tourner(`bras${c}`, TRAVERS, (REVIENNENT * (1 - souffle) + S_OPPOSENT * signe * cote + SOUFFLE.bras * souffle) * part)
      this.tourner(`bras${c}`, FACE, signe * S_ECARTENT * (1 - souffle) * part)
    }
  }

  private tourner(nom: string, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) > 0.01) tourner(this.perso.os(nom), this.rotation.setFromAxisAngle(this.axe.copy(axe).applyQuaternion(this.sens), THREE.MathUtils.degToRad(degres)))
  }
}

const [TRAVERS, FACE] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]
