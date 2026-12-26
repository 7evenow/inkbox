import * as THREE from 'three'
import { FormeVive } from '../../../affichage/forme-vive'
import type { Perso } from '../../../affichage/perso'
import type { Rendu } from '../../../affichage/rendu'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Evenement, GenreDeGrappin } from '../simulation/evenements'
import type { Gouttes } from './gouttes'
import type { VueDuPremier } from './vue'

/** Sa finesse : anneaux de sa main au bord, et points par anneau. Il est plus fin sur les premiers. */
const ANNEAUX = 36
const A_LA_MAIN = 4
const COTES = 6
/** Après les numéros des mots. */
const NUMERO = 49_401
/** Rien à accrocher : il claque dans l'air jusque-là, devant lui et au-dessus. */
const DANS_LE_VIDE = { devant: 8, haut: 1.6 }
/** Son épaisseur, et celle de l'encre qui s'étale sur le mur, en mètres. */
const [RAYON, PIED] = [0.05, 0.24]
/** Elle met ce temps à atteindre le mur, puis à revenir, en secondes. */
const [ALLER, RETOUR] = [0.09, 0.2]
/** En partant, elle ondule, puis se tend. En revenant, elle claque. */
const [ONDE_ALLER, ONDE_RETOUR] = [0.55, 0.9]

/** Un élastique : tendu, il s'affine et vibre. Détendu, il s'épaissit et ondule. */
const [AFFINE, EPAISSIT, VIBRE, MOLLE] = [0.5, 0.7, 0.035, 0.32]

/** Elle s'enroule autour d'un mannequin à cette hauteur. */
const POITRINE = 1

/** Vivacité avec laquelle il se tend et se détend. */
const TENSION = 30

/** De 0 à 1 : au repos, ou tendu à fond. */
function tensionDuFouet({ fouet: { coup, charge } }: VueDuPremier): number {
  return melanger(0.5 * coup, 1, charge)
}

/** Son fouet à l'image, une corde d'encre : elle jaillit de sa main, se colle, se tend, puis revient en claquant. */
export class CordeDEncre {
  private readonly forme: FormeVive
  private readonly mains: Record<'G' | 'D', THREE.Object3D>
  private etat: 'cachée' | 'tenue' | 'revient' = 'cachée'
  private age = 0
  private gauche = true
  /** Là où elle est collée. */
  private readonly bout = new THREE.Vector3()
  private tension = 0
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())

  constructor(
    rendu: Rendu,
    perso: Perso,
    private readonly gouttes: Gouttes,
  ) {
    this.mains = { G: perso.os('mainG'), D: perso.os('mainD') }
    const triangles: number[] = []
    for (let a = 0; a < ANNEAUX - 1; a++) {
      for (let c = 0; c < COTES; c++) {
        const [i, j] = [a * COTES + c, a * COTES + ((c + 1) % COTES)]
        triangles.push(i, j + COTES, j, i, i + COTES, j + COTES)
      }
    }
    this.forme = new FormeVive(rendu, ANNEAUX * COTES, triangles, () => ({ matiere: 'encre', numero: NUMERO }))
  }

  reagir(evenement: Evenement, vue: VueDuPremier): void {
    if (evenement.nom === 'retour') this.etat = 'cachée'
    if (evenement.nom === 'fouet') this.partir(evenement.genre, vue)
  }

  private partir(genre: GenreDeGrappin, vue: VueDuPremier): void {
    if (genre === 'lâchée' || genre === 'pas prête') return
    const { x, y, z, cap, fouet } = vue
    this.age = 0
    if (genre === 'accrochée') {
      this.etat = 'tenue'
      this.gauche = fouet.cote > 0
      this.bout.set(fouet.x, fouet.y, fouet.z)
      // Une barre ou un poteau sont trop minces pour la tache.
      if (fouet.genre === 'bord') this.gouttes.tacher([fouet.x, fouet.y, fouet.z], [fouet.nx, 0, fouet.nz], 12, 1.3)
    } else if (this.etat === 'cachée') {
      this.etat = 'revient'
      const { devant, haut } = DANS_LE_VIDE
      this.bout.set(x + Math.sin(cap) * devant, y + 1.5 + haut, z + Math.cos(cap) * devant)
    }
  }

  /** À appeler une fois sa pose choisie : elle part de sa main. */
  avancer(vue: VueDuPremier, dt: number): void {
    if (this.etat === 'tenue' && vue.mouvement !== 'fouet' && !vue.prise) {
      this.etat = 'revient'
      this.age = 0
      const { x, y, z } = this.bout
      this.gouttes.eclater([x, y, z], [0, -1, 0], 1, 7, -Infinity)
    }
    // Enroulée autour d'un mannequin, elle le suit.
    if (vue.prise) this.bout.set(vue.prise.x, vue.prise.y + POITRINE, vue.prise.z)
    this.age += dt
    if (this.etat === 'revient' && this.age > RETOUR) this.etat = 'cachée'
    if (this.etat === 'cachée') return this.forme.montrer(0)
    this.tension = lisser(this.tension, this.etat === 'tenue' ? tensionDuFouet(vue) : -0.5, TENSION, dt)
    this.tracer()
    this.epaissir()
    this.forme.montrer((ANNEAUX - 1) * COTES * 2, true)
  }

  /** Le milieu de la corde, d'un bout à l'autre. */
  private tracer(): void {
    const { points, bout, age } = this
    const tenue = this.etat === 'tenue'
    MAIN.setFromMatrixPosition(this.mains[this.gauche ? 'G' : 'D'].matrixWorld)
    // Tendue comme un élastique, elle saute du bord dès qu'elle lâche.
    const sortie = tenue ? palier(0, ALLER, age) : Math.max(0, 1 - age / RETOUR) ** 2.5
    BOUT.copy(MAIN).lerp(bout, sortie)
    const longueur = MAIN.distanceTo(BOUT)
    enTravers(MAIN, BOUT)
    const onde = tenue ? ONDE_ALLER * Math.exp(-age * 11) : ONDE_RETOUR * palier(0, RETOUR * 0.6, age) * sortie
    for (let a = 0; a < ANNEAUX; a++) {
      const point = points[a]!
      const s = a / (ANNEAUX - 1)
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
      const fine = RAYON * elastique * melanger(0.6, 1, Math.min(1, a / A_LA_MAIN)) * (colle > 0 ? 1 : Math.min(1, reste * 6))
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
const [MAIN, BOUT, SENS, COTE, DESSUS, N] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]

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
