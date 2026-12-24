import * as THREE from 'three'
import { lisser, melanger, palier } from '../commun/maths'
import type { Evenement, GenreDeGrappin } from '../simulation/jeu'
import { FormeVive } from './forme-vive'
import type { Gouttes } from './gouttes'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Sa finesse : anneaux de sa tête à sa main, puis de sa main au mur, et points par anneau. */
const DANS_LES_MAINS = 9
const ANNEAUX = 44
const COTES = 6
/** Son épaisseur, et celle de l'encre qui s'étale sur le mur, en mètres. */
const [RAYON, PIED] = [0.05, 0.24]
/** Elle met ce temps à atteindre le mur, puis à revenir, en secondes. */
const [ALLER, RETOUR] = [0.09, 0.2]
/** En partant, elle ondule, puis se tend. En revenant, elle claque. */
const [ONDE_ALLER, ONDE_RETOUR] = [0.55, 0.9]

/** Un élastique : tendu, il s'affine et vibre. Détendu, il s'épaissit et ondule. */
const [AFFINE, EPAISSIT, VIBRE, MOLLE] = [0.5, 0.7, 0.035, 0.32]

/** Vivacité avec laquelle il se tend et se détend. */
const TENSION = 30

function tensionDuFouet({ fouet: { coup, charge } }: Vue): number {
  return melanger(0.5 * coup, 1, charge)
}

/** Ce qui change de la mèche au fouet. */
interface Modele {
  nom: 'mèche' | 'fouet'
  /** Après les numéros des mots. */
  numero: number
  /** La mèche part de sa tête, et passe par sa main. Le fouet n'en sort que de la main. */
  deLaTete: boolean
  /** Rien à accrocher : elle fouette l'air jusque-là, devant lui et au-dessus. */
  vide: { devant: number; haut: number }
  /** Ce qu'elle tient, et de quel côté elle est partie. Sans direction, ce n'est pas une surface à tacher. */
  lire(vue: Vue): { x: number; y: number; z: number; nx: number; ny: number; nz: number; cote: number }
  /** Tendue comme un élastique, elle saute du bord dès qu'elle lâche. */
  claque: boolean
  /** De -1 à 1 : molle, au repos, tendue à fond. */
  tension(vue: Vue): number
}

export const MECHE: Modele = { nom: 'mèche', numero: 49_400, deLaTete: true, vide: { devant: 5, haut: 4.2 }, lire: ({ corde }) => corde, claque: false, tension: () => 0 }
export const FOUET: Modele = { nom: 'fouet', numero: 49_401, deLaTete: false, vide: { devant: 8, haut: 1.6 }, lire: ({ fouet }) => ({ ...fouet, ny: 0 }), claque: true, tension: tensionDuFouet }

/** Une corde d'encre : elle jaillit, ondule, se colle, puis revient en claquant. */
export class CordeDEncre {
  private readonly forme: FormeVive
  private readonly racine: THREE.Object3D
  private readonly mains: Record<'G' | 'D', THREE.Object3D>
  private etat: 'cachée' | 'tenue' | 'revient' = 'cachée'
  private age = 0
  private gauche = true
  /** Là où elle est collée. */
  private readonly bout = new THREE.Vector3()
  private tension = 0
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())

  constructor(
    private readonly modele: Modele,
    rendu: Rendu,
    perso: Perso,
    private readonly gouttes: Gouttes,
  ) {
    this.racine = perso.os('meche2')
    this.mains = { G: perso.os('mainG'), D: perso.os('mainD') }
    const triangles: number[] = []
    for (let a = 0; a < ANNEAUX - 1; a++) {
      for (let c = 0; c < COTES; c++) {
        const [i, j] = [a * COTES + c, a * COTES + ((c + 1) % COTES)]
        triangles.push(i, j + COTES, j, i, i + COTES, j + COTES)
      }
    }
    this.forme = new FormeVive(rendu, ANNEAUX * COTES, triangles, () => ({ matiere: 'encre', numero: modele.numero }))
  }

  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'retour') this.etat = 'cachée'
    if (evenement.nom === this.modele.nom) this.partir(evenement.genre, vue)
  }

  private partir(genre: GenreDeGrappin, vue: Vue): void {
    if (genre === 'lâchée') return
    const { x, y, z, cap } = vue
    this.age = 0
    if (genre === 'accrochée') {
      const tenu = this.modele.lire(vue)
      this.etat = 'tenue'
      this.gauche = tenu.cote > 0
      this.bout.set(tenu.x, tenu.y, tenu.z)
      if (Math.hypot(tenu.nx, tenu.ny, tenu.nz) > 0) this.gouttes.tacher([tenu.x, tenu.y, tenu.z], [tenu.nx, tenu.ny, tenu.nz], 12, 1.3)
    } else if (this.etat === 'cachée') {
      this.etat = 'revient'
      const { devant, haut } = this.modele.vide
      this.bout.set(x + Math.sin(cap) * devant, y + 1.5 + haut, z + Math.cos(cap) * devant)
    }
  }

  /** À appeler une fois sa pose choisie : elle part de sa main. */
  avancer(vue: Vue, dt: number): void {
    if (this.etat === 'tenue' && vue.mouvement !== this.modele.nom) {
      this.etat = 'revient'
      this.age = 0
      const { x, y, z } = this.bout
      this.gouttes.eclater([x, y, z], [0, -1, 0], 1, 7, -Infinity)
    }
    this.age += dt
    if (this.etat === 'revient' && this.age > RETOUR) this.etat = 'cachée'
    if (this.etat === 'cachée') return this.forme.montrer(0)
    this.tension = lisser(this.tension, this.etat === 'tenue' ? this.modele.tension(vue) : -0.5, TENSION, dt)
    this.tracer()
    this.epaissir()
    this.forme.montrer((ANNEAUX - 1) * COTES * 2, true)
  }

  /** Le milieu de la corde, d'un bout à l'autre. */
  private tracer(): void {
    const { points, bout, age } = this
    const tenue = this.etat === 'tenue'
    MAIN.setFromMatrixPosition(this.mains[this.gauche ? 'G' : 'D'].matrixWorld)
    TETE.copy(MAIN)
    if (this.modele.deLaTete) {
      TETE.setFromMatrixPosition(this.racine.matrixWorld)
      // Dès qu'il la lâche, elle ne passe plus par sa main.
      MAIN.lerp(TETE, tenue ? 0 : palier(0, RETOUR * 0.4, age))
    }
    const lachee = this.modele.claque ? Math.max(0, 1 - age / RETOUR) ** 2.5 : 1 - palier(0, RETOUR, age)
    const sortie = tenue ? palier(0, ALLER, age) : lachee
    BOUT.copy(MAIN).lerp(bout, sortie)
    const longueur = MAIN.distanceTo(BOUT)
    enTravers(MAIN, BOUT)
    const onde = tenue ? ONDE_ALLER * Math.exp(-age * 11) : ONDE_RETOUR * palier(0, RETOUR * 0.6, age) * sortie
    for (let a = 0; a < ANNEAUX; a++) {
      const point = points[a]!
      if (a < DANS_LES_MAINS) {
        // Elle retombe un peu entre sa tête et sa main.
        const s = a / DANS_LES_MAINS
        point.lerpVectors(TETE, MAIN, s)
        if (this.modele.deLaTete) point.y -= Math.sin(s * Math.PI) * 0.06
        continue
      }
      const s = (a - DANS_LES_MAINS) / (ANNEAUX - 1 - DANS_LES_MAINS)
      const ventre = Math.sin(Math.PI * s) * Math.min(1, longueur / 6)
      const force = (onde + (tenue ? MOLLE * Math.max(0, -this.tension) : 0)) * ventre
      point.lerpVectors(MAIN, BOUT, s)
      point.addScaledVector(COTE, Math.sin(s * 15 - age * 42) * force)
      point.addScaledVector(DESSUS, Math.cos(s * 12 - age * 36) * force + Math.sin(age * 190) * VIBRE * Math.max(0, this.tension) * ventre)
    }
  }

  private epaissir(): void {
    const { points } = this
    const { positions, normales } = this.forme
    const colle = this.etat === 'tenue' ? palier(ALLER * 0.7, ALLER * 1.4, this.age) : 0
    const elastique = 1 - AFFINE * Math.max(0, this.tension) + EPAISSIT * Math.max(0, -this.tension)
    let place = 0
    points.forEach((point, a) => {
      enTravers(points[Math.max(0, a - 1)]!, points[Math.min(ANNEAUX - 1, a + 1)]!)
      const reste = (ANNEAUX - 1 - a) / (ANNEAUX - 1)
      // Fine à la racine, elle finit en pointe, ou s'étale sur ce qu'elle tient.
      const fine = RAYON * elastique * melanger(0.6, 1, Math.min(1, a / DANS_LES_MAINS)) * (colle > 0 ? 1 : Math.min(1, reste * 6))
      const rayon = fine + (PIED - RAYON) * colle * Math.max(0, 1 - reste * 22) ** 2
      for (let c = 0; c < COTES; c++) {
        const angle = (c / COTES) * Math.PI * 2
        N.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(DESSUS, Math.cos(angle))
        N.toArray(normales, place)
        N.multiplyScalar(rayon).add(point).toArray(positions, place)
        place += 3
      }
    })
  }
}

const vecteur = () => new THREE.Vector3()
const [TETE, MAIN, BOUT, SENS, COTE, DESSUS, N] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]

/** Deux directions en travers du chemin d'un point à l'autre. */
function enTravers(de: THREE.Vector3, vers: THREE.Vector3): void {
  SENS.copy(vers).sub(de)
  if (SENS.lengthSq() < 1e-8) SENS.set(0, 1, 0)
  SENS.normalize()
  COTE.set(SENS.z, 0, -SENS.x)
  if (COTE.lengthSq() < 1e-6) COTE.set(1, 0, 0)
  COTE.normalize()
  DESSUS.copy(SENS).cross(COTE)
}
