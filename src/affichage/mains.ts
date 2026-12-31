import * as THREE from 'three'
import { borner, Ressort } from '../commun/maths'
import type { Perso } from './perso'
import type { FaceDeMur } from './vue'

export type Cote = 'G' | 'D'

/** Vivacité avec laquelle une main rejoint une prise, puis la quitte. */
const ATTRAPE = 48
const LACHE = 26
/** Il peut passer d'une prise à une autre sans lâcher : la main s'y rend à cette vitesse. */
const PASSAGE = 18
/** Une main libre reste à cette distance d'un mur, et l'évite avec cette vivacité. */
const DEVANT_LE_MUR = 0.03
const EVITE = 40
/** Une prise plus loin que ça de la précédente en est une autre. */
const AUTRE_PRISE = 0.22
/** Le creux de sa main, depuis le poignet : vers le bout des doigts, et vers l'intérieur. */
const CREUX = { long: 0.1, dedans: 0.03 }

/** Ce qu'une main peut tenir : un point, un tube vertical, ou un mur sur lequel elle glisse. */
type Prise = 'point' | 'tube' | 'mur'

/** Un bras, de l'épaule au creux de la main. */
class Bras {
  readonly epaule: THREE.Object3D
  readonly coude: THREE.Object3D
  readonly poignet: THREE.Object3D
  readonly creux: THREE.Vector3
  prise: Prise = 'point'
  readonly but = new THREE.Vector3()
  readonly normale = new THREE.Vector3()
  /** La force demandée, et celle qu'elle a déjà. */
  force = 0
  readonly tient = new Ressort()
  /** De combien la main s'écarte de l'animation. */
  readonly ecart = new THREE.Vector3()
  /** Elle vient de changer de prise : ce qu'il lui reste à parcourir. */
  change = false
  readonly reste = new THREE.Vector3()

  constructor(perso: Perso, cote: Cote) {
    this.epaule = perso.os(`bras${cote}`)
    this.coude = perso.os(`avantbras${cote}`)
    this.poignet = perso.os(`main${cote}`)
    // Le modèle est encore au repos, les bras le long du corps : on y repère le creux de la main.
    perso.modele.updateMatrixWorld(true)
    const poignet = placeDe(this.poignet, new THREE.Vector3())
    const versLesDoigts = poignet.clone().sub(placeDe(this.coude, new THREE.Vector3())).normalize()
    this.creux = poignet.addScaledVector(versLesDoigts, CREUX.long)
    this.creux.x -= Math.sign(this.creux.x) * CREUX.dedans
    this.poignet.worldToLocal(this.creux)
  }
}

/** Pose ses mains pile sur les prises, en pliant l'épaule et le coude. L'animation donne l'allure, ceci la précision. */
export class Mains {
  private readonly bras: Record<Cote, Bras>
  private mur: FaceDeMur = { x: 0, z: 0, nx: 0, nz: 1 }
  private readonly evite = new Ressort()

  constructor(perso: Perso) {
    this.bras = { G: new Bras(perso, 'G'), D: new Bras(perso, 'D') }
  }

  /** À chaque image, chaque main est libre, sauf si on lui redonne une prise. */
  liberer(): void {
    this.bras.G.force = this.bras.D.force = 0
  }

  /** `force` : à 0 la main suit l'animation, à 1 elle est sur la prise. */
  tenir(cote: Cote, x: number, y: number, z: number, force = 1): void {
    this.viser(cote, 'point', x, y, z, force)
  }

  /** Autour d'un tube vertical : la hauteur vient de l'animation. */
  tenirUnTube(cote: Cote, x: number, z: number, force = 1): void {
    this.viser(cote, 'tube', x, 0, z, force)
  }

  /** À plat sur le mur qui passe par ce point, tourné dans cette direction. */
  toucherUnMur(cote: Cote, x: number, z: number, nx: number, nz: number, force = 1): void {
    this.viser(cote, 'mur', x, 0, z, force)
    this.bras[cote].normale.set(nx, 0, nz)
  }

  /** À appeler une fois la pose choisie et le corps à sa place. `mur` : celui que ses mains ne doivent pas traverser. */
  avancer(mur: FaceDeMur | null, dt: number): void {
    if (mur) this.mur = mur
    const evite = this.evite.avancer(mur ? 1 : 0, EVITE, dt)
    for (const bras of [this.bras.G, this.bras.D]) {
      const tient = bras.tient.avancer(bras.force, bras.force > bras.tient.valeur ? ATTRAPE : LACHE, dt)
      bras.reste.multiplyScalar(Math.exp(-PASSAGE * dt))
      if (tient > 0.01) placer(bras)
      else bras.reste.set(0, 0, 0)
      ecarter(bras, this.mur, evite * (1 - Math.min(1, tient)))
    }
  }

  private viser(cote: Cote, prise: Prise, x: number, y: number, z: number, force: number): void {
    const bras = this.bras[cote]
    bras.force = borner(force, 0, 1)
    bras.change ||= prise !== bras.prise || Math.hypot(x - bras.but.x, y - bras.but.y, z - bras.but.z) > AUTRE_PRISE
    bras.prise = prise
    bras.but.set(x, y, z)
  }
}

const placeDe = (os: THREE.Object3D, resultat: THREE.Vector3): THREE.Vector3 => resultat.setFromMatrixPosition(os.matrixWorld)

const vecteur = () => new THREE.Vector3()
const [main, vers, epaule, coude, versEpaule, versMain, axe] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const [tour, parent, resultat] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
const matrice = new THREE.Matrix4()

function placer(bras: Bras): void {
  main.copy(bras.creux).applyMatrix4(bras.poignet.matrixWorld)
  vers.copy(bras.but).sub(main)
  if (bras.prise === 'tube') vers.y = 0
  else if (bras.prise === 'mur') vers.copy(bras.normale).multiplyScalar(axe.copy(bras.but).sub(main).setY(0).dot(bras.normale))
  vers.multiplyScalar(Math.min(1, bras.tient.valeur))
  if (bras.change) bras.reste.copy(bras.ecart).sub(vers)
  bras.change = false
  bras.ecart.copy(vers).add(bras.reste)
  plier(bras, main.add(bras.ecart))
}

/** Une main libre qui entre dans un mur est ramenée devant. */
function ecarter(bras: Bras, { x, z, nx, nz }: FaceDeMur, force: number): void {
  if (force < 0.01) return
  main.copy(bras.creux).applyMatrix4(bras.poignet.matrixWorld)
  const dedans = DEVANT_LE_MUR - (main.x - x) * nx - (main.z - z) * nz
  if (dedans > 0) plier(bras, main.set(main.x + nx * dedans * force, main.y, main.z + nz * dedans * force))
}

/** Amène le creux de la main sur un point : le coude règle la distance, l'épaule la direction. */
export function plier({ epaule: osEpaule, coude: osCoude, poignet, creux }: Pick<Bras, 'epaule' | 'coude' | 'poignet' | 'creux'>, but: THREE.Vector3): void {
  placeDe(osEpaule, epaule)
  placeDe(osCoude, coude)
  versEpaule.copy(epaule).sub(coude)
  versMain.copy(creux).applyMatrix4(poignet.matrixWorld).sub(coude)
  const [a, b] = [versEpaule.length(), versMain.length()]
  // Trop loin, il tend le bras vers la prise.
  const distance = borner(epaule.distanceTo(but), Math.abs(a - b) + 0.03, (a + b) * 0.998)
  const angle = Math.acos(borner((a * a + b * b - distance * distance) / (2 * a * b), -1, 1))
  axe.copy(versEpaule).cross(versMain)
  if (axe.lengthSq() > 1e-10) tourner(osCoude, tour.setFromAxisAngle(axe.normalize(), angle - versEpaule.angleTo(versMain)))

  versMain.copy(creux).applyMatrix4(poignet.matrixWorld).sub(epaule).normalize()
  tourner(osEpaule, tour.setFromUnitVectors(versMain, versEpaule.copy(but).sub(epaule).normalize()))
}

/** Ajoute à un os une rotation donnée dans la ville, puis remet à jour tout ce qu'il porte. */
export function tourner(os: THREE.Object3D, rotation: THREE.Quaternion): void {
  parent.setFromRotationMatrix(matrice.extractRotation(os.parent!.matrixWorld))
  resultat.copy(rotation).multiply(parent).multiply(os.quaternion)
  os.quaternion.copy(parent.invert().multiply(resultat)).normalize()
  os.updateMatrixWorld(true)
}
