import * as THREE from 'three'
import { palier } from '../commun/maths'
import { PARFAITE, TRAVERSE } from '../simulation/combat/esquive'
import type { Gouttes } from './gouttes'
import { type Perso, uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import { Sillage } from './sillage'
import type { Vue } from './vue'

/** Un pas glissé laisse un seul trait clair derrière lui, entre ces deux moments, de cette largeur. Après un salto, il est plus large. */
const TRAITS = { ordinaire: { de: 0.02, a: 0.7, large: 1.5 }, parfaite: { de: 0.5, a: 0.86, large: 1.9 } } as const
/** Son salto : il noircit et se défait entre ces deux moments, puis se refait entre ces deux-là. Et ce qui manque de lui au plus fort, de 0 à 1. */
const [SE_FOND, SE_REFAIT, MANQUE] = [[0.1, 0.32], [0.58, 0.8], 0.3]
/** Le coup qui le traverse emporte autant de gouttes, à cette vitesse. */
/** Son trait reste dans l'air ce temps-là, en secondes. */
const RESTE = 0.26
const [GOUTTES, EMPORTE] = [12, 5]
const POITRINE = 1.25

/** L'esquive à l'image : un trait de pinceau clair, et c'est tout. Au dernier moment, son corps se fond en encre, et le coup passe au travers. */
export class EffetDeLEsquive {
  private readonly trait: Sillage
  private avant = 1

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly gouttes: Gouttes,
  ) {
    this.trait = new Sillage(rendu, RESTE)
  }

  effacer(): void {
    this.trait.effacer()
    this.avant = 1
  }

  /** À appeler une fois sa pose choisie, après ce qui le fond déjà dans l'encre. */
  avancer(vue: Vue, dt: number): void {
    const { mouvement, placeDEsquive: place, esquive: { parfaite } } = vue
    const esquive = mouvement === 'esquive'
    const { de, a, large } = TRAITS[parfaite ? 'parfaite' : 'ordinaire']
    const trace = esquive && place > de && place < a
    if (trace) {
      HANCHES.setFromMatrixPosition(this.perso.os('bassin').matrixWorld)
      DOS.setFromMatrixPosition(this.perso.os('torse').matrixWorld).add(HANCHES).multiplyScalar(0.5)
    }
    this.trait.avancer(trace ? DOS : null, EN_HAUT, large, dt, 2)
    uniformesFondu.uVive.value = 0
    if (esquive && parfaite) this.seFondre(vue, place)
    this.avant = esquive ? place : 1
  }

  private seFondre({ x, y, z, esquive: { lui } }: Vue, place: number): void {
    const { uVide, uNoirceur, uVive, uSens } = uniformesFondu
    const fondu = palier(SE_FOND[0]!, SE_FOND[1]!, place) * palier(SE_REFAIT[1]!, SE_REFAIT[0]!, place)
    uNoirceur.value = Math.max(uNoirceur.value, fondu)
    uVive.value = 1
    uVide.value = Math.max(uVide.value, fondu * MANQUE)
    if (!lui) return
    // L'encre file dans le sens du coup.
    const [ex, ez] = [x - lui.x, z - lui.z]
    const loin = Math.hypot(ex, ez) || 1
    if (place < TRAVERSE / PARFAITE) uSens.value.set(ex / loin, 0, ez / loin)
    if (this.avant < TRAVERSE / PARFAITE && place >= TRAVERSE / PARFAITE) {
      const { value: sens } = uSens
      this.gouttes.eclater([x + sens.x * 0.2, y + POITRINE, z + sens.z * 0.2], [sens.x, 0.15, sens.z], EMPORTE, GOUTTES, y)
    }
  }
}

const EN_HAUT = new THREE.Vector3(0, 1, 0)
const [HANCHES, DOS] = [new THREE.Vector3(), new THREE.Vector3()]
