import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Evenement } from '../simulation/evenements'
import { Debris } from './debris'
import { AJOUTE, Halos } from './halos'
import COULEURS from './nuanceurs/choc.frag.glsl?raw'
import SOMMETS from './nuanceurs/choc.vert.glsl?raw'
import { SANS_TRAIT, Volee } from './volee'

type Touche = Pick<Extract<Evenement, { nom: 'touché' }>, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'pare'>

/** Le même nuanceur dessine les traits, et avec ceci l'anneau. */
const ANNEAU = '#define ANNEAU'
/** Autant vivent à la fois. */
const PLACES = 24
/** Pour chacun : où il est, le sens du coup et sa part de hasard, sa naissance, sa durée, sa taille, et 1 sur une garde. */
const CHAMPS = { ou: 3, sens: 4, vie: 4 } as const
/** Du plus léger au plus lourd : sa taille, en mètres, le temps qu'il reste, en secondes, la secousse de l'image, et combien de miettes sautent. */
const [TAILLE, DURE, SECOUE, MIETTES] = [[0.42, 0.72], [0.15, 0.22], [0.35, 1.2], [3, 11]] as const
/** Ceux de son nouveau combo sont plus grands de tant, et secouent plus : on la voit de dos, son corps en cache la moitié. */
const [PLUS_GRAND, SECOUE_PLUS] = [1.1, 1.35]
/** Une garde n'en laisse passer que cette part, et un petit coup d'avant le vrai n'en a que celle-ci. */
const [PARE, LEGER] = [0.5, 0.3]
/** Ce que pèse un coup qui s'arrête sur sa garde, et celui que son poing rencontre. */
const [BLOQUE, HEURTE] = [0.55, 0.9]
/** Il naît un peu devant celui qui le prend, du côté d'où vient le coup, en mètres. */
const DEVANT = 0.22
/** La lumière qu'il jette autour de lui : sa couleur, sur une garde sa couleur, et sa portée pour une taille d'un mètre. */
const [LUMIERE, FROIDE, PORTEE] = [[0.62, 0.64, 0.7], [0.45, 0.5, 0.9], 4] as const
/** La couleur de son halo, sur un coup qui porte et sur une garde, et son rayon pour une taille d'un mètre. */
const [HALO, HALO_FROID, LARGE] = [[0.2, 0.2, 0.22], [0.12, 0.14, 0.3], 2] as const

/** L'air chassé s'ouvre en un anneau, et un gros coup en ouvre un second, plus large, un peu après, en secondes. */
const [SECOND, PLUS_LARGE, GROS] = [0.05, 1.25, 0.95]

/** Ses coups portent sans rien faire exploser : un éclair blanc là où ça touche, des traits fins, l'air chassé en anneau, et l'image qui tremble. Rien de jaune ni d'orange : ces couleurs-là sont à ses explosions. */
export class Chocs {
  private readonly traits: Volee
  private readonly anneaux: Volee
  private readonly debris: Debris
  private readonly halos: Halos
  private readonly tirage = hasard(83)
  private readonly lueurs: { x: number; y: number; z: number; taille: number; pare: boolean; age: number; duree: number }[] = []

  constructor(private readonly loge: Loge, terrain: Terrain) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.traits = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [SANS_TRAIT] }, {}, {}, AJOUTE)
    this.anneaux = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [ANNEAU, SOMMETS], aplats: [ANNEAU, COULEURS], encre: [SANS_TRAIT] }, {}, {}, AJOUTE)
    this.debris = new Debris(loge, terrain, false)
    this.halos = new Halos(loge)
  }

  reagir(evenement: Evenement, camera: Camera, secousse: number, impact = 0): void {
    if (evenement.nom === 'retour') {
      this.traits.vider()
      this.anneaux.vider()
      this.debris.vider()
      this.halos.vider()
      this.lueurs.length = 0
    }
    if (evenement.nom === 'bloqué' || evenement.nom === 'contre') {
      const poids = evenement.nom === 'contre' ? HEURTE : BLOQUE
      camera.secouer(melanger(...SECOUE, poids) * secousse)
      this.claquer({ ...evenement, pare: evenement.nom === 'bloqué' }, poids)
    }
    // Elle aussi, quand elle en prend un : l'éclat sur elle, et l'image qui tremble.
    if (evenement.nom === 'choc' && evenement.moment === 'coup') {
      const poids = evenement.sorte === 'coup' ? 0.6 : 1
      camera.secouer(melanger(...SECOUE, poids) * secousse)
      this.claquer({ ...evenement, y: evenement.y + 1.15, pare: false }, poids)
    }
    if (evenement.nom !== 'touché') return
    const poids = evenement.coup.poids * (evenement.pare ? PARE : 1) * (evenement.leger ? LEGER : 1)
    const boxe = evenement.coup.boxe !== undefined && !evenement.pare
    camera.secouer(melanger(...SECOUE, poids) * secousse * (boxe ? SECOUE_PLUS : 1))
    this.claquer(evenement, poids, boxe ? 1 + (PLUS_GRAND - 1) * impact : 1, boxe ? evenement.coup.boxe!.monte : 0)
  }

  avancer(dt: number): void {
    this.traits.avancer(dt)
    this.anneaux.avancer(dt)
    this.debris.avancer(dt)
    this.halos.avancer(dt)
    for (let i = this.lueurs.length - 1; i >= 0; i--) {
      const lueur = this.lueurs[i]!
      const reste = 1 - lueur.age / lueur.duree
      if (reste <= 0) {
        this.lueurs.splice(i, 1)
        continue
      }
      const { x, y, z, taille, pare } = lueur
      this.loge.luire({ x, y, z, portee: PORTEE * taille, couleur: pare ? FROIDE : LUMIERE, force: reste })
      lueur.age += dt
    }
  }

  /** `plus` : plus grand de tant. `monte` : de combien le coup part vers le haut. */
  private claquer({ x, y, z, dx, dz, pare }: Touche, poids: number, plus = 1, monte = 0): void {
    const duree = melanger(...DURE, poids)
    const grand = melanger(...TAILLE, poids) * plus
    OU.set(x - dx * DEVANT, y, z - dz * DEVANT)
    const [sens, garde] = [[dx, monte, dz, this.tirage()], pare ? 1 : 0]
    this.traits.naitre(this.traits.temps + duree, OU.toArray(), sens, [this.traits.temps, duree, grand, garde])
    for (const [retard, large] of poids > GROS ? [[0, 1], [SECOND, PLUS_LARGE]] as const : [[0, 1]] as const) {
      const debut = this.anneaux.temps + retard
      this.anneaux.naitre(debut + duree, OU.toArray(), sens, [debut, duree, grand * large, garde])
    }
    this.halos.rayonner(OU, LARGE * grand, duree, pare ? HALO_FROID : HALO)
    this.lueurs.push({ x: OU.x, y: OU.y, z: OU.z, taille: grand, pare, age: 0, duree })
    const miettes = Math.round(melanger(...MIETTES, poids) * plus)
    for (let i = 0; i < miettes; i++) {
      VERS.set(dx * this.entre(1, 4) + dz * this.entre(-2, 2), this.entre(0.8, 3.4), dz * this.entre(1, 4) - dx * this.entre(-2, 2))
      this.debris.naitre(OU, VERS, this.entre(0.03, 0.07), this.entre(0.4, 0.8))
    }
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

const [OU, VERS] = [new THREE.Vector3(), new THREE.Vector3()]
