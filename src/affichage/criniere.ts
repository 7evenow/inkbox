import * as THREE from 'three'
import type { Perso } from './perso'

/** Les brins de sa crinière dans le modèle, trois os chacun : leur raideur, et de combien un os peut plier, en radians. */
const BRINS = [
  { nom: 'crin_milieu', raideur: 1, plie: 0.95 },
  { nom: 'crin_dosG', raideur: 1.08, plie: 0.95 },
  { nom: 'crin_dosD', raideur: 0.94, plie: 0.95 },
  { nom: 'crin_coteG', raideur: 1.15, plie: 0.85 },
  { nom: 'crin_coteD', raideur: 1.04, plie: 0.85 },
  { nom: 'crin_hautG', raideur: 1.4, plie: 0.7 },
  { nom: 'crin_hautD', raideur: 1.55, plie: 0.7 },
  { nom: 'crin_crete', raideur: 1.7, plie: 0.65 },
] as const
/** Le dernier os d'un brin n'a pas de suivant pour donner sa longueur. En mètres. */
const DERNIER = 0.2
/** Ce qui ramène chaque os à sa place, un peu moins à chaque os vers le bout ; ce qui calme ses balancements ; la prise de l'air, et la vitesse où elle ne grandit plus, en m/s. */
const [RESSORT, MOLLIT, CALME, AIR, PLEIN_VENT] = [190, 0.8, 16, 1.4, 16]
/** Tête en bas, elle retombe vers le sol. Immobile, elle flotte : la force, et le rythme de ses vagues. */
const [PESE, FLOTTE, VAGUE] = [5.5, 7, 2.1]
/** Un pas de calcul, et ce qu'on rattrape au plus en une image. En secondes. */
const [PAS, AU_PLUS] = [1 / 240, 0.05]
/** Il a sauté d'un endroit à un autre : elle le suit d'un coup. En mètres. */
const AILLEURS = 2
/** Elle glisse sur sa tête et sur son dos au lieu d'y entrer. Des boules : l'os qui les porte, puis à droite, au-dessus du sol, devant, et leur rayon. Au repos, en mètres. */
const BOULES = [
  ['tete', 0, 1.53, 0, 0.26],
  ['torse', 0, 1.2, -0.03, 0.185],
  ['torse', 0, 1.21, -0.13, 0.165],
  ['torse', 0, 0.95, -0.02, 0.2],
] as const

interface Brin {
  readonly raideur: number
  readonly plie: number
  readonly os: readonly Os[]
}

interface Os {
  readonly os: THREE.Object3D
  readonly repos: THREE.Quaternion
  readonly long: number
  /** Son bout : où il est, à quelle vitesse, et où il aurait dû être à l'image d'avant. */
  readonly bout: THREE.Vector3
  readonly elan: THREE.Vector3
  readonly but: THREE.Vector3
}

/** Fait vivre sa crinière : elle traîne derrière lui, passe devant quand il s'arrête, et flotte quand il ne bouge plus. */
export class Criniere {
  private readonly brins: readonly Brin[]
  private readonly boules: readonly { os: THREE.Object3D; ici: THREE.Vector3; ou: THREE.Vector3; rayon: number }[]
  private readonly tete: THREE.Object3D
  private temps = 0
  private posee = false

  /** À créer tant qu'il est au repos. */
  constructor(perso: Perso) {
    this.tete = perso.os('tete')
    this.brins = BRINS.map(({ nom, raideur, plie }) => {
      const chaine = [1, 2, 3].map(n => perso.os(nom + n))
      const os = chaine.map((un, n) => ({
        os: un,
        repos: un.quaternion.clone(),
        long: chaine[n + 1]?.position.length() ?? DERNIER,
        bout: new THREE.Vector3(),
        elan: new THREE.Vector3(),
        but: new THREE.Vector3(),
      }))
      return { raideur, plie, os }
    })
    perso.modele.updateMatrixWorld(true)
    this.boules = BOULES.map(([nom, x, y, z, rayon]) => {
      const os = perso.os(nom)
      return { os, ici: os.worldToLocal(perso.modele.localToWorld(new THREE.Vector3(x, y, z))), ou: new THREE.Vector3(), rayon }
    })
  }

  /** Elle n'est plus là : la prochaine fois, elle repartira de sa place. */
  oublier(): void {
    this.posee = false
  }

  /** À appeler une fois sa pose choisie. */
  avancer(dt: number): void {
    this.temps += dt
    this.tete.matrixWorld.decompose(place, tourTete, taille)
    for (const { os, ici, ou } of this.boules) ou.copy(ici).applyMatrix4(os.matrixWorld)
    // Droite, sa pesanteur est déjà dans sa forme. La tête en bas, elle tire de l'autre côté.
    pesanteur.set(0, 1, 0).applyQuaternion(tourTete).sub(HAUT).multiplyScalar(PESE)
    this.brins.forEach(({ raideur, plie, os }, k) => {
      const racine = os[0]!.os
      tour.copy(tourTete)
      debut.copy(racine.position).applyMatrix4(this.tete.matrixWorld)
      os.forEach((un, n) => {
        libre.copy(tour).multiply(un.repos)
        droit.set(0, 1, 0).applyQuaternion(libre)
        vise.copy(debut).addScaledVector(droit, un.long)
        const onde = this.temps * VAGUE - n * 0.9 + k * 1.9
        vent.set(Math.sin(onde), 0.5 + 0.8 * Math.sin(onde * 0.83 + 2), Math.sin(onde * 0.71 + 4)).multiplyScalar(FLOTTE * (0.6 + 0.4 * n)).add(pesanteur)
        this.balancer(un, RESSORT * raideur * MOLLIT ** n, dt)
        this.tenir(un, plie)
      })
      racine.updateMatrixWorld(true)
    })
    this.posee = true
  }

  /** Son bout court après `vise`, freiné par l'air. */
  private balancer({ bout, elan, but }: Os, ressort: number, dt: number): void {
    if (!this.posee || but.distanceTo(vise) > AILLEURS) {
      bout.copy(vise)
      but.copy(vise)
      elan.set(0, 0, 0)
    }
    const temps = Math.min(dt, AU_PLUS), pas = Math.max(1, Math.ceil(temps / PAS)), h = temps / pas
    allure.subVectors(vise, but).divideScalar(Math.max(temps, 1e-4))
    for (let i = 1; i <= pas; i++) {
      force.lerpVectors(but, vise, i / pas).sub(bout).multiplyScalar(ressort).add(vent)
      force.addScaledVector(allure, CALME).addScaledVector(elan, -CALME - AIR * Math.min(1, PLEIN_VENT / Math.max(elan.length(), 1e-6)))
      elan.addScaledVector(force, h)
      bout.addScaledVector(elan, h)
    }
    but.copy(vise)
  }

  /** Un os ne s'allonge pas, ne plie pas trop et n'entre pas dans son corps. Il se tourne vers son bout, et le suivant part de là. */
  private tenir({ os, long, bout }: Os, plie: number): void {
    for (const { ou, rayon } of this.boules) {
      sens.subVectors(bout, ou)
      const loin = sens.length()
      if (loin < rayon) bout.copy(ou).addScaledVector(sens, rayon / Math.max(loin, 1e-6))
    }
    pli.setFromUnitVectors(droit, sens.subVectors(bout, debut).normalize())
    const angle = 2 * Math.acos(Math.min(1, Math.abs(pli.w)))
    if (angle > plie) pli.slerp(DROIT, 1 - plie / angle)
    bout.copy(debut).addScaledVector(sens.copy(droit).applyQuaternion(pli), long)
    pli.multiply(libre)
    os.quaternion.copy(tour.invert()).multiply(pli)
    tour.copy(pli)
    debut.copy(bout)
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const DROIT = new THREE.Quaternion()
// Rien n'est créé d'une image à l'autre. Pour l'os en cours : d'où il part, son sens au repos, où son bout devrait être.
const debut = new THREE.Vector3(), droit = new THREE.Vector3(), vise = new THREE.Vector3()
// Ce qui agit sur lui, et l'allure de sa place.
const vent = new THREE.Vector3(), pesanteur = new THREE.Vector3(), force = new THREE.Vector3(), allure = new THREE.Vector3()
// Son orientation si rien ne le pliait, celle de l'os qui le porte, et son pli.
const libre = new THREE.Quaternion(), tour = new THREE.Quaternion(), pli = new THREE.Quaternion(), sens = new THREE.Vector3()
const tourTete = new THREE.Quaternion(), place = new THREE.Vector3(), taille = new THREE.Vector3()
