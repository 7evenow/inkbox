import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import { borner } from '../../../commun/maths'

/** À quel point chaque partie de son corps vit autour de sa pose, de 0 à 1. À 0, elle la suit au millimètre. */
export type Vie = Record<Partout, number>
export type Partout = 'tronc' | 'brasG' | 'brasD' | 'jambeG' | 'jambeD'

/** Une partie de son corps qui suit le reste avec un temps de retard. */
interface Suite {
  /** Des deux côtés, le nom finit par G ou D. */
  readonly os: string
  /** Ce qui la ramène à sa pose, et ce qui calme ses balancements. */
  readonly ressort: number
  readonly calme: number
  /** De combien l'élan du corps la laisse derrière, de combien elle traîne quand sa pose change d'un coup, et la prise de l'air. */
  readonly inertie: number
  readonly traine: number
  readonly air: number
  /** De combien elle peut s'écarter de sa pose, en radians. */
  readonly plie: number
  /** Un genou ou un coude ne plie que d'un côté : 1 vers l'arrière, -1 vers l'avant. */
  readonly charniere?: 1 | -1
}

const TRONC: readonly Suite[] = [
  { os: 'dos', ressort: 900, calme: 36, inertie: 0.1, traine: 0.12, air: 0, plie: 0.24 },
  { os: 'torse', ressort: 640, calme: 29, inertie: 0.16, traine: 0.16, air: 0, plie: 0.3 },
  { os: 'tete', ressort: 380, calme: 20, inertie: 0.24, traine: 0.24, air: 0, plie: 0.42 },
]
const MEMBRES: readonly Suite[] = [
  { os: 'bras', ressort: 250, calme: 15, inertie: 0.42, traine: 0.34, air: 1.6, plie: 0.75 },
  { os: 'avantbras', ressort: 210, calme: 13, inertie: 0.5, traine: 0.4, air: 1.4, plie: 0.8, charniere: -1 },
  { os: 'main', ressort: 240, calme: 13, inertie: 0.4, traine: 0.4, air: 1, plie: 0.55 },
  { os: 'cuisse', ressort: 300, calme: 17, inertie: 0.36, traine: 0.3, air: 1.2, plie: 0.62 },
  { os: 'mollet', ressort: 230, calme: 13, inertie: 0.5, traine: 0.4, air: 1.4, plie: 0.85, charniere: 1 },
  { os: 'pied', ressort: 260, calme: 14, inertie: 0.34, traine: 0.4, air: 0.6, plie: 0.5 },
]
/** Les premiers sont ceux de son bras, les autres ceux de sa jambe. */
const DU_BRAS = 3
/** Un pas de calcul, et ce qu'on rattrape au plus en une image. En secondes. */
const [PAS, AU_PLUS] = [1 / 240, 0.05]
/** Un coup plus fort que ça ne la secoue pas davantage, en m/s. L'air ne prend plus au-delà de cette vitesse. */
const [CHOC_MAX, VENT_MAX] = [30, 26]
/** Un genou et un coude ne se plient pas moins ni plus que ça, en radians. */
const [TENDU, PLIE] = [0.05, 2.6]
/** Une pose qui tourne plus vite que ça a sauté d'un geste à l'autre : elle ne traîne pas derrière, en radians par seconde. */
const EMBALLEE = 40

interface Partie {
  readonly suite: Suite
  readonly ou: Partout
  readonly os: THREE.Object3D
  readonly parent: Partie | null
  readonly repos: THREE.Quaternion
  /** L'axe de sa charnière, vu de l'os qui la porte. */
  readonly axe: THREE.Vector3
  /** Où elle est dans la ville, où sa pose la voulait à l'image d'avant, et à quelle vitesse sa pose tournait. */
  readonly tour: THREE.Quaternion
  readonly avant: THREE.Quaternion
  readonly allure: THREE.Vector3
  /** De combien elle s'écarte de sa pose, et à quelle vitesse. */
  readonly ecart: THREE.Vector3
  readonly elan: THREE.Vector3
}

/**
 * Son corps n'est jamais d'un seul bloc. Une explosion la jette : ses bras, ses jambes et sa tête restent un instant derrière,
 * la rattrapent, la dépassent un peu, et se posent. Ses animations donnent la pose, ceci tout ce qui vit autour.
 */
export class CorpsSouple {
  private readonly parties: readonly Partie[]
  private neuf = true
  /** Ce qu'une explosion vient de lui donner, en m/s. */
  private readonly choc = new THREE.Vector3()

  /** À créer tant qu'elle est au repos. */
  constructor(perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    const faites = new Map<string, Partie>()
    const faire = (suite: Suite, nom: string, ou: Partout): Partie => {
      const os = perso.os(nom)
      let porteur = os.parent
      while (porteur && !faites.has(porteur.name)) porteur = porteur.parent
      const partie: Partie = {
        suite,
        ou,
        os,
        parent: porteur ? faites.get(porteur.name)! : null,
        repos: os.quaternion.clone(),
        axe: new THREE.Vector3(1, 0, 0).applyQuaternion(os.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()),
        tour: new THREE.Quaternion(),
        avant: new THREE.Quaternion(),
        allure: new THREE.Vector3(),
        ecart: new THREE.Vector3(),
        elan: new THREE.Vector3(),
      }
      faites.set(os.name, partie)
      return partie
    }
    const membres = (['G', 'D'] as const).flatMap((cote) => MEMBRES.map((suite, i) => faire(suite, suite.os + cote, `${i < DU_BRAS ? 'bras' : 'jambe'}${cote}`)))
    this.parties = [...TRONC.map((suite) => faire(suite, suite.os, 'tronc')), ...membres]
  }

  /** Une explosion la pousse de tant, en m/s, sans que sa vitesse le montre assez. */
  pousser(x: number, y: number, z: number): void {
    this.choc.add(A.set(x, y, z))
  }

  oublier(): void {
    this.neuf = true
    this.choc.set(0, 0, 0)
  }

  /**
   * À appeler une fois sa pose écrite. `vie` : à quel point chaque partie s'en écarte. `vif` : elles suivent tant de fois plus vite que dans ses vols.
   * `dvx`… : ce que sa vitesse vient de gagner. `vx`… : sa vitesse. En m/s.
   */
  avancer(vie: Vie, vif: number, dvx: number, dvy: number, dvz: number, vx: number, vy: number, vz: number, dt: number): void {
    if (dt <= 0) return
    const coup = this.choc.add(A.set(dvx, dvy, dvz))
    if (coup.length() > CHOC_MAX) coup.setLength(CHOC_MAX)
    VENT.set(-vx, -vy, -vz)
    if (VENT.length() > VENT_MAX) VENT.setLength(VENT_MAX)
    const temps = Math.min(dt, AU_PLUS)
    const etapes = Math.ceil(temps / PAS)
    for (const partie of this.parties) this.suivre(partie, vie[partie.ou], coup, dt, etapes, (temps / etapes) * vif)
    this.neuf = false
    this.choc.set(0, 0, 0)
  }

  private suivre(partie: Partie, part: number, coup: THREE.Vector3, dt: number, etapes: number, h: number): void {
    const { suite, os, tour, avant, allure, ecart, elan } = partie
    // Où sa pose la veut, portée par ce qui a déjà bougé avant elle.
    const porte = porteur(partie)
    BUT.copy(porte).multiply(os.quaternion)
    if (this.neuf || part <= 0) {
      ecart.set(0, 0, 0)
      elan.set(0, 0, 0)
      allure.set(0, 0, 0)
    } else {
      // Quand sa pose accélère, elle reste un peu en arrière.
      tourEntre(avant, BUT, B).divideScalar(dt)
      if (B.length() > EMBALLEE) B.setLength(EMBALLEE)
      elan.addScaledVector(A.copy(B).sub(allure), -suite.traine)
      allure.copy(B)
      // Le long de l'os : c'est par là que l'élan et l'air la tirent.
      LONG.set(0, 1, 0).applyQuaternion(BUT)
      elan.addScaledVector(A.copy(LONG).cross(coup), -suite.inertie)
      const tire = A.copy(LONG).cross(VENT).multiplyScalar(suite.air)
      if (suite.charniere) {
        AXE.copy(partie.axe).applyQuaternion(porte)
        for (const vecteur of [elan, tire, ecart]) vecteur.copy(SUR.copy(AXE).multiplyScalar(vecteur.dot(AXE)))
      }
      for (let i = 0; i < etapes; i++) {
        elan.addScaledVector(ecart, -suite.ressort * h).addScaledVector(tire, h).multiplyScalar(Math.exp(-suite.calme * h))
        ecart.addScaledVector(elan, h)
      }
      const loin = ecart.length()
      if (loin > suite.plie) {
        ecart.multiplyScalar(suite.plie / loin)
        elan.multiplyScalar(0.6)
      }
      if (suite.charniere) this.garderSonSens(partie, suite.charniere)
    }
    avant.copy(BUT)
    const angle = ecart.length() * part
    if (angle > 1e-4) {
      tour.setFromAxisAngle(A.copy(ecart).normalize(), angle).multiply(BUT)
      os.quaternion.copy(Q.copy(porte).invert()).multiply(tour)
    } else tour.copy(BUT)
  }

  /** Un genou ne se plie pas à l'envers. */
  private garderSonSens({ os, repos, axe, ecart, elan }: Partie, sens: 1 | -1): void {
    Q.copy(os.quaternion).multiply(R.copy(repos).invert())
    // Une rotation s'écrit de deux façons opposées : sans ce signe, le même coude plié de 60° passerait pour plié de -300°, et sauterait.
    const signe = Q.w < 0 ? -1 : 1
    const plie = 2 * Math.atan2((Q.x * axe.x + Q.y * axe.y + Q.z * axe.z) * signe, Q.w * signe) * sens
    const de = ecart.dot(AXE) * sens
    const permis = borner(de, TENDU - plie, PLIE - plie)
    if (permis === de) return
    ecart.copy(AXE).multiplyScalar(permis * sens)
    elan.multiplyScalar(0.3)
  }
}

/** Comment est tourné, dans la ville, l'os qui porte celui-ci. */
function porteur({ os, parent }: Partie): THREE.Quaternion {
  PORTE.identity()
  let ici = os.parent
  while (ici && ici !== parent?.os) {
    PORTE.premultiply(ici.quaternion)
    ici = ici.parent
  }
  return parent ? PORTE.premultiply(parent.tour) : PORTE
}

/** La rotation qui mène de l'une à l'autre par le plus court : son axe, multiplié par son angle. */
function tourEntre(de: THREE.Quaternion, a: THREE.Quaternion, dans: THREE.Vector3): THREE.Vector3 {
  Q.copy(a).multiply(R.copy(de).invert())
  const signe = Q.w < 0 ? -1 : 1
  const sinus = Math.hypot(Q.x, Q.y, Q.z)
  const facteur = sinus > 1e-6 ? (2 * Math.atan2(sinus, Q.w * signe) * signe) / sinus : 2 * signe
  return dans.set(Q.x * facteur, Q.y * facteur, Q.z * facteur)
}

const vecteur = () => new THREE.Vector3()
const [A, B, LONG, AXE, VENT, SUR] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const [Q, R, BUT, PORTE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
