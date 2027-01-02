import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Projectile } from '../simulation/tirs'
import type { Gerbes } from './gerbes'
import { OndesDeTir } from './ondes-de-tir'

/** En route, l'air claque en anneaux : le premier à cette distance de sa main, puis tous les tant de mètres, et leur rayon. Le petit, puis le gros, peu chargé et à fond. */
const [PREMIER, TOUS_LES, CLAQUE] = [[1.6, 2.2], [4.5, 3.4], [0.34, [0.75, 1.25]]] as const
/** La traîne de ce qui file, en mètres. */
const TRAINE = [2.6, 4.4] as const
/** Le gros soulève ce qu'il survole, jusqu'à cette hauteur, en mètres. */
const RASE = 2.2
/** Le sol est trop loin pour qu'une explosion le soulève, au-delà de cette part de son rayon. */
const TOUCHE_LE_SOL = 0.75
const HAUT = new THREE.Vector3(0, 1, 0)
const BAS = new THREE.Vector3(0, -1, 0)
const TOUR = Math.PI * 2
const DE_CHAQUE_COTE = 1.75

type Luire = (ou: THREE.Vector3, portee: number, force: number, duree: number) => void

/**
 * Ses tirs : une détonation dans sa paume, un souffle qui file, et une détonation là où il arrive. Un éclair très court, l'air qui claque, puis la poussière et les gravats.
 * Aucune flamme : ce qui reste, c'est ce que le souffle a soulevé.
 */
export class Detonations {
  readonly ondes: OndesDeTir
  private readonly tirage = hasard(59)
  /** Où claque le prochain anneau de chacun, en mètres depuis sa main. */
  private readonly prochains = new WeakMap<Projectile, number>()

  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
    private readonly gerbes: Gerbes,
    private readonly luire: Luire,
  ) {
    this.ondes = new OndesDeTir(loge)
  }

  vider(): void {
    this.ondes.vider()
  }

  /** D'abord le temps : ce qui naît à cette image apparaît là où il naît. */
  avancer(dt: number): void {
    this.ondes.avancer(dt)
  }

  /** Dans sa paume. `elan` : en courant, tout l'accompagne. `pieds` : où elle se tient, pour la poussière du gros. */
  partir(ou: THREE.Vector3, sens: THREE.Vector3, gros: boolean, charge: number, ampleur: number, elan: THREE.Vector3, pieds: THREE.Vector3): void {
    const { etoiles } = this.gerbes
    const taille = gros ? melanger(1.25, 1.8, charge) * ampleur : 0.62
    const suite = { elan }
    OU.copy(ou).addScaledVector(sens, 0.22)
    etoiles.naitre(OU, RIEN, taille * (gros ? 0.85 : 1.5), 0.1, { penche: this.entre(-0.3, 0.3), large: 0.9, creux: 0.46 }, suite)
    // L'éclair sort droit devant, serré : c'est un canon, pas un feu d'artifice.
    // Et des pointes en couronne : vue de dos, c'est elles qu'on voit dépasser d'elle.
    this.herisser(OU, sens, gros ? 9 : 7, [1.05, 1.5], [taille * 0.9, taille * (gros ? 1.7 : 2)], taille * 0.09, [0.07, 0.12], elan)
    this.herisser(OU, sens, gros ? 9 : 5, [0.05, gros ? 0.5 : 0.36], [taille * 0.9, taille * 1.9], taille * 0.11, [0.07, 0.13], elan)
    if (!gros) this.ondes.cercler(LA.copy(OU).addScaledVector(sens, 0.25), sens, 0.75, 0.18)
    this.tordre(OU, taille * 1.9)
    this.luire(OU, gros ? 12 : 6, gros ? 1 : 0.6, gros ? 0.2 : 0.11)
    if (!gros) return
    this.ondes.cercler(LA.copy(OU).addScaledVector(sens, 1.1), sens, taille * 1.15, 0.26, 0.025)
    // Trop haut, il n'y a pas de poussière à soulever.
    const sol = this.terrain.sol(pieds.x, pieds.z, 0, pieds.y + 0.3)
    if (sol && pieds.y - sol.hauteur < RASE) this.soulever(LA.copy(pieds).setY(sol.hauteur), 0.9, 7, 1 + 0.7 * charge, 0.5, sens)
  }

  /** En route : l'aiguille, et les anneaux qu'elle laisse. Aucune flamme. */
  filer(tirs: readonly Projectile[], dt: number): void {
    for (const tir of tirs) {
      const { x, y, z, dx, dy, dz, gros, charge, loin } = tir
      SENS.set(dx, dy, dz)
      OU.set(x, y, z)
      const force = gros ? melanger(0.6, 1, charge) : 0
      this.ondes.percer(OU, SENS, Math.min(loin + 0.3, gros ? TRAINE[1] * force : TRAINE[0]))
      // Le temps suspendu, il ne laisse rien de plus.
      if (dt <= 0) continue
      const rang = gros ? 1 : 0
      let prochain = this.prochains.get(tir) ?? PREMIER[rang]
      for (; prochain <= loin; prochain += TOUS_LES[rang]) {
        LA.copy(OU).addScaledVector(SENS, prochain - loin)
        this.ondes.cercler(LA, SENS, gros ? melanger(...CLAQUE[1], charge) : CLAQUE[0], gros ? 0.34 : 0.2)
        if (!gros) continue
        this.tordre(LA, 1.6 * force)
        this.raser(LA, force)
      }
      this.prochains.set(tir, prochain)
    }
  }

  /** Le petit : sec, dans le sens du coup. */
  claquer(ou: THREE.Vector3, sens: THREE.Vector3, touche: boolean): void {
    const { etoiles } = this.gerbes
    const vers = touche ? SENS.copy(sens) : SENS.copy(sens).negate()
    etoiles.naitre(ou, RIEN, 1.7, 0.14, { penche: this.entre(-0.3, 0.3), large: 0.9, creux: 0.45 })
    this.herisser(ou, vers, 6, [0.1, 0.75], [0.9, 1.9], 0.1, [0.09, 0.16])
    // En couronne, bien plus larges que lui : elle le cache souvent, vue de dos.
    this.herisser(ou, vers, 9, [1, 1.7], [1.2, 2.5], 0.12, [0.1, 0.18])
    this.ondes.cercler(ou, vers, 1.9, 0.26)
    for (let i = 0; i < 5; i++) etoiles.panache(ou, this.autour(vers, this.entre(0.6, 1.5), ((i + this.tirage() * 0.5) / 5) * TOUR).multiplyScalar(this.entre(1.1, 1.7)), this.entre(0.4, 0.6), { retard: 0.04 }, true)
    this.tordre(ou, 2.2)
    const sol = this.terrain.sol(ou.x, ou.z, 0, ou.y)
    if (sol && ou.y - sol.hauteur < 1.6) this.soulever(LA.copy(ou).setY(sol.hauteur), 0.3, 5, 1.2, 0.45)
    if (!touche) this.gerbes.frapper(ou, sens, 0.75, 7)
    this.luire(ou, 7, 0.75, 0.16)
  }

  /** Le gros : tout saute autour de lui, jusqu'à `rayon` mètres. */
  detoner(ou: THREE.Vector3, sens: THREE.Vector3, touche: boolean, rayon: number): void {
    const { etoiles } = this.gerbes
    const sol = this.terrain.sol(ou.x, ou.z, 0, ou.y + 0.3)?.hauteur ?? -Infinity
    const auSol = ou.y - sol < rayon * TOUCHE_LE_SOL
    // Près du sol, tout part vers le haut et les côtés.
    const vers = auSol ? SENS.copy(HAUT) : touche ? SENS.copy(sens) : SENS.copy(sens).negate()
    etoiles.amorcer(ou, rayon * 0.42, 0.05)
    // Son coeur est une étoile, jamais une boule : elle explose, elle ne brûle pas.
    for (const penche of [0.1, 0.8]) etoiles.naitre(ou, RIEN, rayon * (penche > 0.5 ? 0.5 : 0.75), 0.17, { penche, large: 0.95, creux: 0.5 }, { retard: 0.035 })
    this.herisser(ou, vers, 15, [0.15, 1.75], [rayon * 0.75, rayon * 1.35], rayon * 0.055, [0.13, 0.24], undefined, 0.035)
    this.ondes.gonfler(ou, rayon, 0.24, 0.035)
    this.tordre(ou, rayon * 1.15)
    for (let i = 0; i < 5; i++) etoiles.panache(ou, this.autour(vers, i ? this.entre(0.45, 1.25) : 0.1, (i / 4) * TOUR).multiplyScalar(rayon * this.entre(0.7, 1)), this.entre(0.7, 1), { retard: 0.07 }, true)
    for (let i = 0; i < 16; i++) etoiles.trait(ou, this.autour(vers, this.entre(0.2, 1.6), ((i + this.tirage()) / 16) * TOUR).multiplyScalar(rayon * this.entre(0.8, 1.5)), rayon * 0.014, this.entre(0.2, 0.36), { retard: 0.04 })
    this.luire(ou, rayon * 4.5, 1.15, 0.3)
    if (!touche) this.gerbes.frapper(ou, LA.copy(sens), rayon * 0.5, 16)
    if (!auSol) return
    LA.set(ou.x, sol + 0.08, ou.z)
    this.ondes.cercler(LA, HAUT, rayon * 1.3, 0.38, 0.04)
    this.soulever(LA, rayon * 0.3, 12, rayon * 0.85, 0.8)
    this.gerbes.frapper(LA.setY(sol + 0.5), BAS, rayon * 0.62, 26)
  }

  /** La poussière part au ras du sol, tout autour. `devant` : seulement de ce côté et des deux autres, jamais dans son dos, où est la caméra. */
  soulever(ou: THREE.Vector3, depuis: number, nombre: number, loin: number, duree: number, devant?: THREE.Vector3): void {
    const [debut, ouvre] = devant ? [Math.atan2(devant.z, devant.x) - DE_CHAQUE_COTE, DE_CHAQUE_COTE * 2] : [this.tirage() * TOUR, TOUR]
    for (let i = 0; i < nombre; i++) {
      const angle = debut + ((i + (devant ? 0.5 : 0) + this.entre(-0.25, 0.25)) / nombre) * ouvre
      VERS.set(Math.cos(angle), this.entre(0.1, 0.28), Math.sin(angle))
      DEPART.copy(ou).addScaledVector(VERS, depuis).setY(ou.y + 0.12)
      this.gerbes.etoiles.panache(DEPART, VERS.multiplyScalar(loin * this.entre(0.75, 1.15)), duree * this.entre(0.8, 1.1), { retard: 0.03 }, true)
    }
  }

  /** Il passe au ras du sol : la poussière s'écarte de sa route. `sens` : où il va. */
  raser(ou: THREE.Vector3, force: number, sens: THREE.Vector3 = SENS): void {
    const sol = this.terrain.sol(ou.x, ou.z, 0, ou.y)
    if (!sol || ou.y - sol.hauteur > RASE) return
    COTE.crossVectors(sens, HAUT).normalize()
    for (const cote of [1, -1]) {
      DEPART.copy(ou).setY(sol.hauteur + 0.1).addScaledVector(COTE, cote * 0.25)
      this.gerbes.etoiles.panache(DEPART, VERS.copy(COTE).multiplyScalar(cote).addScaledVector(sens, 0.5).setY(0.3).multiplyScalar(force * this.entre(0.9, 1.3)), this.entre(0.4, 0.55), undefined, true)
    }
  }

  /** Des lances de lumière, toutes de longueurs différentes. */
  herisser(ou: THREE.Vector3, sens: THREE.Vector3, nombre: number, ouvre: readonly [number, number], loin: readonly [number, number], large: number, dure: readonly [number, number], elan?: THREE.Vector3, retard = 0): void {
    const debut = this.tirage() * TOUR
    for (let i = 0; i < nombre; i++) {
      this.autour(sens, this.entre(...ouvre), debut + ((i + this.entre(-0.3, 0.3)) / nombre) * TOUR)
      this.gerbes.etoiles.percer(ou, VERS.multiplyScalar(this.entre(...loin)), large * this.entre(0.6, 1.3), this.entre(...dure), { retard, ...(elan && { elan }) })
    }
  }

  tordre(ou: THREE.Vector3, rayon: number): void {
    this.gerbes.ondes.push({ ou: ou.clone(), rayon, age: 0 })
  }

  /** Une direction à cet angle de `sens`, et à celui-ci autour de lui. */
  private autour(sens: THREE.Vector3, ouvre: number, tour: number): THREE.Vector3 {
    UN.set(sens.z, 0, -sens.x)
    if (UN.lengthSq() < 0.01) UN.set(1, 0, 0)
    UN.normalize()
    DEUX.crossVectors(sens, UN)
    return VERS.copy(sens).multiplyScalar(Math.cos(ouvre)).addScaledVector(UN, Math.sin(ouvre) * Math.cos(tour)).addScaledVector(DEUX, Math.sin(ouvre) * Math.sin(tour))
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

const vecteur = () => new THREE.Vector3()
const [OU, LA, VERS, SENS, COTE, DEPART, UN, DEUX] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const RIEN = new THREE.Vector3()
