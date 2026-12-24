import * as THREE from 'three'
import { hasard } from '../commun/maths'
import { CENTRE } from '../simulation/mouvements/barre'
import { FormeVive } from './forme-vive'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Les poils du pinceau : leur place à sa gauche, leur demi-largeur, et le temps qu'ils mettent à sécher, en secondes. */
const POILS = [
  { cote: 0, large: 0.17, seche: 0.4, matiere: 'violet', haut: 0 },
  { cote: 0, large: 0.1, seche: 0.37, matiere: 'encre', haut: 0.015 },
] as const
const SECHE = Math.max(...POILS.map(({ seche }) => seche))
/** Un bout de trait tous les tant de mètres, et combien de bouts en même temps. */
const ECART = 0.32
const BOUTS = 72
/** Juste au-dessus du sol, et du mur. Dans le jeu, il se tient à cette distance de son mur. */
const COLLE = 0.02
const DU_MUR = 0.35
/** Après les numéros des rubans. */
const PREMIER_NUMERO = 49_430

interface Bout {
  /** Son début et sa fin, puis la direction de sa surface. */
  readonly de: THREE.Vector3
  readonly a: THREE.Vector3
  readonly normale: THREE.Vector3
  age: number
  /** Ce qui rend le trait irrégulier, au début et à la fin de chaque poil. */
  readonly grain: number[]
}

/** Un trait de pinceau sous ses pas, au sol comme sur les murs. Il sèche par les bords. */
export class Pinceau {
  private readonly bouts: Bout[] = Array.from({ length: BOUTS }, () => ({
    ...{ de: new THREE.Vector3(), a: new THREE.Vector3(), normale: new THREE.Vector3(), age: Infinity },
    grain: POILS.flatMap(() => [1, 1]),
  }))
  private readonly tirage = hasard(131)
  private readonly forme: FormeVive
  private suivant = 0
  /** Le bout qu'il est en train de tracer. */
  private enCours: Bout | null = null

  constructor(rendu: Rendu) {
    const triangles: number[] = []
    for (let i = 0; i < BOUTS * POILS.length; i++) triangles.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2)
    this.forme = new FormeVive(rendu, BOUTS * POILS.length * 4, triangles, (sommet) => ({
      matiere: POILS[Math.floor(sommet / 4) % POILS.length]!.matiere,
      numero: PREMIER_NUMERO + (Math.floor(sommet / 4) % POILS.length),
    }))
  }

  effacer(): void {
    for (const bout of this.bouts) bout.age = Infinity
    this.enCours = null
    this.forme.montrer(0)
  }

  avancer(vue: Vue, dt: number): void {
    for (const bout of this.bouts) bout.age += dt
    const surLeMur = vue.mouvement === 'mur d’encre'
    if (vue.liquide && (surLeMur || (vue.auSol && vue.vitesse > 3))) this.tracer(vue, surLeMur)
    else this.enCours = null
    if (this.bouts.every(({ age }) => age > SECHE)) return this.forme.montrer(0)
    this.bouts.forEach((bout, i) => this.poser(bout, i))
    this.forme.montrer(BOUTS * POILS.length * 2, true)
  }

  private tracer({ x, y, z, appui: { nx, nz } }: Vue, surLeMur: boolean): void {
    if (surLeMur) {
      NORMALE.set(nx, 0, nz)
      PIED.set(x, y + CENTRE, z).addScaledVector(NORMALE, COLLE - DU_MUR)
    } else {
      NORMALE.set(0, 1, 0)
      PIED.set(x, y + COLLE, z)
    }
    let { enCours } = this
    // D'une surface à l'autre, un nouveau trait commence.
    if (!enCours || enCours.normale.dot(NORMALE) < 0.7) enCours = this.commencer(PIED, null)
    // D'une image à l'autre, il peut avancer de plus d'un bout.
    let loin = enCours.de.distanceTo(PIED)
    if (loin > ECART * 12) {
      enCours = this.commencer(PIED, null)
      loin = 0
    }
    while (loin > ECART) {
      enCours.a.copy(enCours.de).lerp(PIED, ECART / loin)
      enCours = this.commencer(enCours.a, enCours)
      loin = enCours.de.distanceTo(PIED)
    }
    enCours.a.copy(PIED)
    this.enCours = enCours
  }

  private commencer(ou: THREE.Vector3, avant: Bout | null): Bout {
    const bout = this.bouts[this.suivant]!
    this.suivant = (this.suivant + 1) % BOUTS
    bout.de.copy(ou)
    bout.a.copy(ou)
    bout.normale.copy(NORMALE)
    bout.age = 0
    // Il reprend là où le précédent finit. Un trait neuf commence en pointe.
    POILS.forEach((_, p) => {
      bout.grain[p * 2] = avant ? avant.grain[p * 2 + 1]! : 0
      bout.grain[p * 2 + 1] = 0.88 + 0.24 * this.tirage()
    })
    this.enCours = bout
    return bout
  }

  private poser({ de, a, normale, age, grain }: Bout, rang: number): void {
    const { positions, normales } = this.forme
    SENS.subVectors(a, de)
    const long = SENS.length()
    if (long > 1e-4) SENS.divideScalar(long)
    COTE.crossVectors(SENS, normale)
    POILS.forEach(({ cote, large, seche, haut }, p) => {
      const plein = long > 1e-4 ? Math.max(0, 1 - age / seche) ** 0.7 : 0
      let place = (rang * POILS.length + p) * 12
      for (const bout of [0, 1]) {
        for (const bord of [-1, 1]) {
          const ecart = cote + bord * large * plein * grain[p * 2 + bout]!
          POINT.copy(bout === 0 ? de : a).addScaledVector(COTE, ecart).addScaledVector(normale, haut).toArray(positions, place)
          normale.toArray(normales, place)
          place += 3
        }
      }
    })
  }
}

const vecteur = () => new THREE.Vector3()
const [NORMALE, PIED, SENS, COTE, POINT] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
