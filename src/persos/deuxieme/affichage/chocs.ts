import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import EFFET from '../../../affichage/nuanceurs/effet.glsl?raw'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Evenement } from '../simulation/evenements'
import { Debris } from './debris'
import { Halos } from './halos'
import COULEURS from './nuanceurs/choc.frag.glsl?raw'
import ENCRE_DU_CHOC from './nuanceurs/choc-encre.frag.glsl?raw'
import CHOC from './nuanceurs/choc.glsl?raw'
import SOMMETS from './nuanceurs/choc.vert.glsl?raw'
import { Volee } from './volee'

type Touche = Pick<Extract<Evenement, { nom: 'touché' }>, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'pare'>

/** Autant vivent à la fois. */
const PLACES = 24
/** Pour chacun : où il est, le sens du coup et sa part de hasard, sa naissance, sa durée, sa taille, et 1 sur une garde. */
const CHAMPS = { ou: 3, sens: 4, vie: 4 } as const
/** Du plus léger au plus lourd : sa taille, en mètres, le temps qu'il reste, en secondes, la secousse de l'image, et combien de miettes sautent. */
const [TAILLE, DURE, SECOUE, MIETTES] = [[0.5, 0.95], [0.17, 0.27], [0.35, 1.2], [3, 11]] as const
/** Une garde n'en laisse passer que cette part, et un petit coup d'avant le vrai n'en a que celle-ci. */
const [PARE, LEGER] = [0.5, 0.3]
/** Ce que pèse un coup qui s'arrête sur sa garde, et celui que son poing rencontre. */
const [BLOQUE, HEURTE] = [0.55, 0.9]
/** Il naît un peu devant celui qui le prend, du côté d'où vient le coup, en mètres. */
const DEVANT = 0.22
/** La lumière qu'il jette autour de lui : sa couleur, sur une garde sa couleur, et sa portée pour une taille d'un mètre. */
const [LUMIERE, FROIDE, PORTEE] = [[1, 0.6, 0.18], [0.55, 0.58, 1], 5] as const
/** La couleur de son halo, sur un coup qui porte et sur une garde, et son rayon pour une taille d'un mètre. */
const [HALO, HALO_FROID, LARGE] = [[0.34, 0.2, 0.04], [0.14, 0.15, 0.34], 2.6] as const

/** Ses coups portent sans rien faire exploser : un éclat sec, au coeur blanc, dessiné à la main, là où ça touche, et l'image qui tremble. */
export class Chocs {
  private readonly volee: Volee
  private readonly debris: Debris
  private readonly halos: Halos
  private readonly tirage = hasard(83)
  private readonly lueurs: { x: number; y: number; z: number; taille: number; pare: boolean; age: number; duree: number }[] = []

  constructor(private readonly loge: Loge, terrain: Terrain) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [CHOC, COULEURS], encre: [CHOC, ENCRE, EFFET, ENCRE_DU_CHOC] })
    this.debris = new Debris(loge, terrain)
    this.halos = new Halos(loge)
  }

  reagir(evenement: Evenement, camera: Camera, secousse: number): void {
    if (evenement.nom === 'retour') {
      this.volee.vider()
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
    camera.secouer(melanger(...SECOUE, poids) * secousse)
    this.claquer(evenement, poids)
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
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

  private claquer({ x, y, z, dx, dz, pare }: Touche, poids: number): void {
    const { temps } = this.volee
    const duree = melanger(...DURE, poids)
    OU.set(x - dx * DEVANT, y, z - dz * DEVANT)
    this.volee.naitre(temps + duree, OU.toArray(), [dx, 0, dz, this.tirage()], [temps, duree, melanger(...TAILLE, poids), pare ? 1 : 0])
    this.halos.rayonner(OU, LARGE * melanger(...TAILLE, poids), duree, pare ? HALO_FROID : HALO)
    this.lueurs.push({ x: OU.x, y: OU.y, z: OU.z, taille: melanger(...TAILLE, poids), pare, age: 0, duree })
    const miettes = Math.round(melanger(...MIETTES, poids))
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
