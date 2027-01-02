import * as THREE from 'three'
import { borner, palier } from '../commun/maths'
import type { Terrain } from '../simulation/terrain'
import type { Perso } from './perso'

/**
 * Un corps que plus rien ne tient. Quinze points reliés par des distances : le bassin, le torse, la tête, et de quoi plier chaque membre.
 * Ils tombent, butent sur le sol et les murs, et le squelette les suit. Le jeu garde la main : c'est lui qui dit où il vole, quand il touche, et s'il se relève.
 */

const [BASSIN, TORSE, TETE, EPAULE_G, EPAULE_D, COUDE_G, COUDE_D, MAIN_G, MAIN_D, HANCHE_G, HANCHE_D, GENOU_G, GENOU_D, PIED_G, PIED_D] = Array.from({ length: 15 }, (_, i) => i) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]
/** L'os où est chaque point, et le rayon du corps à cet endroit, en mètres. */
const POINTS: readonly (readonly [string, number])[] = [
  ['bassin', 0.13], ['cou', 0.13], ['tete', 0.15], ['brasG', 0.09], ['brasD', 0.09], ['avantbrasG', 0.06], ['avantbrasD', 0.06], ['mainG', 0.05], ['mainD', 0.05],
  ['cuisseG', 0.11], ['cuisseD', 0.11], ['molletG', 0.08], ['molletD', 0.08], ['piedG', 0.07], ['piedD', 0.07],
]
/** Le milieu de sa tête est plus haut que son cou, de tant, en mètres. */
const CRANE = 0.17
/** Ce que pèse chaque point, comparé aux autres. */
const POIDS = [5, 5, 2, 2, 2, 1, 1, 0.7, 0.7, 2.5, 2.5, 1.6, 1.6, 1, 1]

/** Les distances qui ne changent pas : des os. */
const OS: readonly (readonly [number, number])[] = [
  [BASSIN, HANCHE_G], [BASSIN, HANCHE_D], [HANCHE_G, HANCHE_D], [TORSE, EPAULE_G], [TORSE, EPAULE_D], [EPAULE_G, EPAULE_D], [BASSIN, TORSE], [TORSE, TETE],
  [EPAULE_G, COUDE_G], [EPAULE_D, COUDE_D], [COUDE_G, MAIN_G], [COUDE_D, MAIN_D], [HANCHE_G, GENOU_G], [HANCHE_D, GENOU_D], [GENOU_G, PIED_G], [GENOU_D, PIED_D],
]
/** Celles qui cèdent un peu : son dos plie et se tord, sa nuque aussi. De combien elles reviennent à chaque passage. */
const SOUPLES: readonly (readonly [number, number, number])[] = [
  [HANCHE_G, EPAULE_G, 0.16], [HANCHE_D, EPAULE_D, 0.16], [HANCHE_G, EPAULE_D, 0.16], [HANCHE_D, EPAULE_G, 0.16], [TETE, EPAULE_G, 0.14], [TETE, EPAULE_D, 0.14],
]
/** Deux points ne sont jamais plus près que ça l'un de l'autre, en mètres : rien ne lui rentre dans le corps. */
const ECARTES: readonly (readonly [number, number, number])[] = [
  [TETE, BASSIN, 0.5], [GENOU_G, TORSE, 0.3], [GENOU_D, TORSE, 0.3], [PIED_G, BASSIN, 0.34], [PIED_D, BASSIN, 0.34], [GENOU_G, GENOU_D, 0.15], [PIED_G, PIED_D, 0.13],
  [MAIN_G, TORSE, 0.2], [MAIN_D, TORSE, 0.2], [MAIN_G, BASSIN, 0.19], [MAIN_D, BASSIN, 0.19], [COUDE_G, BASSIN, 0.2], [COUDE_D, BASSIN, 0.2], [MAIN_G, TETE, 0.19], [MAIN_D, TETE, 0.19],
  [MAIN_G, EPAULE_G, 0.13], [MAIN_D, EPAULE_D, 0.13], [COUDE_G, TORSE, 0.19], [COUDE_D, TORSE, 0.19], [GENOU_G, TETE, 0.28], [GENOU_D, TETE, 0.28],
]

const GRAVITE = 24
/** Une jambe trop pliée revient, mais ne garde que cette part de l'élan que ça lui donne : sinon, elle lui passerait par-dessus la tête. */
const GARDE_L_ELAN = 0.5
/** Un pas de calcul au plus, en secondes, et combien de fois on remet chaque distance. */
const [PAS, PASSAGES] = [1 / 120, 10]
/** Ce que l'air retient, et ce que le sol retient, par seconde. Rien ne va plus vite que ça, en m/s. */
const [AIR, SOL, TROP_VITE] = [0.5, 9, 20]
/** Posé, tout son corps s'apaise à cette vivacité : de plus en plus : il s'affaisse, il ne grelotte pas. */
const S_APAISE = 3.5
/** Retenu en l'air, il garde un peu de tenue : ses gestes le tirent, chaque point avec sa raideur, par seconde au carré. Son corps se tient, ses bras et ses jambes traînent. */
const TENUE = [150, 150, 80, 110, 110, 34, 34, 16, 16, 130, 130, 30, 30, 15, 15]
/** Ce qui freine ce balancement, par seconde, et ce que pèsent encore ses membres, en m/s². Ce qui lui reste du coup d'avant. */
const [S_USE, PESE, ENCORE] = [5.5, 2.5, 0.5]
/** Retenu, tout son corps fait cette part du chemin que le jeu lui fait faire. Ses gestes font le reste. */
const SUIT = 0.85
/** Le jeu le tire vers là où il le croit, à plat : en vol, puis au sol. Par seconde. */
const [EN_VOL, PAR_TERRE] = [7, 2.5]
/** Le coup part d'un endroit du corps : ce qui est à cette distance en prend moins de la moitié, en mètres. Il y ajoute cette part de la vitesse du coup, entre ces deux bornes, en m/s. */
const [AUTOUR, EN_PLUS, AU_MOINS, AU_PLUS] = [0.3, 0.75, 3, 8] as const
/** Il ne bouge plus : sous cette vitesse, en m/s, pendant ce temps, en secondes, il s'endort. */
const [IMMOBILE, DORT] = [0.28, 0.3]

/** Il se relève dans le sens où il est couché, et se tourne vers l'autre une fois sur ses appuis : entre ces deux moments, en secondes. */
const SE_TOURNE = [0.35, 0.95] as const
/** Comment chaque os suit les points. `repere` : le bassin ou le torse le portent d'un bloc. `segment` : il va d'un point à l'autre, porté par celui d'avant. */
type Suite = { readonly os: string; readonly repere: 'bassin' | 'dos' | 'torse' } | { readonly os: string; readonly segment: readonly [number, number]; readonly porte: string } | { readonly os: string; readonly comme: string }
const SUITES: readonly Suite[] = [
  { os: 'bassin', repere: 'bassin' }, { os: 'dos', repere: 'dos' }, { os: 'torse', repere: 'torse' }, { os: 'cou', comme: 'torse' },
  { os: 'tete', segment: [TORSE, TETE], porte: 'torse' },
  ...(['G', 'D'] as const).flatMap((c): Suite[] => {
    const [epaule, coude, main, hanche, genou, pied] = c === 'G' ? [EPAULE_G, COUDE_G, MAIN_G, HANCHE_G, GENOU_G, PIED_G] : [EPAULE_D, COUDE_D, MAIN_D, HANCHE_D, GENOU_D, PIED_D]
    return [
      { os: `epaule${c}`, comme: 'torse' }, { os: `bras${c}`, segment: [epaule, coude], porte: 'torse' }, { os: `avantbras${c}`, segment: [coude, main], porte: `bras${c}` }, { os: `main${c}`, comme: `avantbras${c}` },
      { os: `cuisse${c}`, segment: [hanche, genou], porte: 'bassin' }, { os: `mollet${c}`, segment: [genou, pied], porte: `cuisse${c}` }, { os: `pied${c}`, comme: `mollet${c}` },
    ]
  }),
]

/** Le coup qui le jette. */
export interface Choc {
  /** Sa vitesse, en m/s. */
  readonly vx: number
  readonly vy: number
  readonly vz: number
  /** Là où il a été touché, dans la ville. Sans rien : le milieu du corps. */
  readonly ou: THREE.Vector3 | null
  /** Il part en tournant : autour de la verticale, et cul par-dessus tête, en radians par seconde. */
  readonly vrille: number
  readonly culbute: number
  /** Ses jambes sont fauchées, vers là, en m/s. */
  readonly fauche: number
  /** Retenu en l'air : il garde une part de son balancement d'avant. */
  readonly retenu?: boolean
}

export class Ragdoll {
  /** Où est chaque point, et sa vitesse. */
  private readonly p: readonly THREE.Vector3[] = POINTS.map(() => new THREE.Vector3())
  private readonly v: readonly THREE.Vector3[] = POINTS.map(() => new THREE.Vector3())
  private readonly avant: readonly THREE.Vector3[] = POINTS.map(() => new THREE.Vector3())
  private readonly os: readonly THREE.Object3D[]
  private readonly longueurs = new Float32Array(OS.length)
  /** Les distances souples, mesurées une fois debout, au repos. */
  private readonly auRepos: readonly number[]
  private readonly suites: readonly { readonly suite: Suite; readonly os: THREE.Object3D; readonly depart: THREE.Quaternion; readonly tour: THREE.Quaternion; readonly garde: THREE.Quaternion; readonly sens: THREE.Vector3 }[]
  private readonly parNom = new Map<string, { readonly tour: THREE.Quaternion; readonly depart: THREE.Quaternion }>()
  private readonly reperes = { bassin: new THREE.Quaternion(), torse: new THREE.Quaternion() }
  /** La place du bassin, gardée quand il se relève, vue de sa place dans la ville. */
  private readonly garde = new THREE.Vector3()
  private actif = false
  private calme = 0
  /** Depuis combien de temps il est au sol. */
  private pose = 0
  private reste = 0
  private duree = 1
  /** De combien son corps est couché ailleurs que là où le jeu le croit tourné, en radians. */
  private decale = 0

  /** À créer tant qu'il est au repos. */
  /** Son bassin, debout. */
  private readonly repos: THREE.Vector3

  constructor(private readonly perso: Perso, private readonly terrain: Terrain) {
    this.os = POINTS.map(([nom]) => perso.os(nom))
    this.repos = this.os[BASSIN]!.position.clone()
    perso.place.updateMatrixWorld(true)
    this.lire()
    this.auRepos = SOUPLES.map(([a, b]) => this.p[a]!.distanceTo(this.p[b]!))
    this.suites = SUITES.map((suite) => {
      const un = { suite, os: perso.os(suite.os), depart: new THREE.Quaternion(), tour: new THREE.Quaternion(), garde: new THREE.Quaternion(), sens: new THREE.Vector3() }
      this.parNom.set(suite.os, un)
      return un
    })
  }

  /** Il tombe pour de vrai en ce moment. */
  get tombe(): boolean {
    return this.actif
  }

  /** Il ne bouge plus. */
  get dort(): boolean {
    return this.calme >= DORT
  }

  /** L'endroit de son corps le plus proche de l'un de ces points, et à moins de `loin` mètres : là où on l'a touché. */
  toucher(ou: readonly THREE.Vector3[], loin = 0.75): THREE.Vector3 | null {
    this.lire()
    let [mieux, trouve]: [number, THREE.Vector3 | null] = [loin, null]
    for (const la of ou) for (const point of this.p) {
      const ici = la.distanceTo(point)
      if (ici < mieux) [mieux, trouve] = [ici, point]
    }
    return trouve && trouve.clone()
  }

  /** Plus rien ne le tient : il part de la pose qu'il a à l'image, avec ce coup. */
  lacher({ vx, vy, vz, ou, vrille, culbute, fauche, retenu }: Choc): void {
    this.lire()
    const encore = retenu && this.actif ? ENCORE : 0
    this.actif = true
    this.capAvant = null
    this.calme = this.pose = this.reste = this.decale = 0
    OS.forEach(([a, b], i) => (this.longueurs[i] = this.p[a]!.distanceTo(this.p[b]!)))
    for (const { os, depart } of this.suites) os.getWorldQuaternion(depart)
    this.reperer()
    for (const un of this.suites) {
      if ('segment' in un.suite) un.sens.copy(this.p[un.suite.segment[1]]!).sub(this.p[un.suite.segment[0]]!).normalize()
    }
    this.departs.bassin.copy(this.reperes.bassin)
    this.departs.torse.copy(this.reperes.torse)

    const vite = Math.hypot(vx, vy, vz)
    const sens = A.set(vx, vy, vz)
    if (vite > 0.1) sens.divideScalar(vite)
    else sens.set(0, 0, 0)
    const centre = B.copy(this.p[BASSIN]!).lerp(this.p[TORSE]!, 0.5)
    // À plat, sur son côté : l'axe autour duquel il culbute.
    const travers = C.set(sens.z, 0, -sens.x).normalize()
    const plus = ou ? borner(vite * EN_PLUS, AU_MOINS, AU_PLUS) : 0
    let [somme, poids] = [0, 0]
    const parts = this.p.map((point, i) => {
      const part = ou ? Math.exp(-point.distanceTo(ou) / AUTOUR) : 0
      somme += part * POIDS[i]!
      poids += POIDS[i]!
      return part
    })
    this.p.forEach((point, i) => {
      const v = this.v[i]!.multiplyScalar(encore)
      v.x += vx
      v.y += vy
      v.z += vz
      // Ce que l'endroit touché prend en plus, le reste du corps le prend en moins : il part tout entier à la vitesse que dit le jeu.
      v.addScaledVector(sens, plus * (parts[i]! - somme / poids))
      const bras = D.copy(point).sub(centre)
      v.add(E.set(bras.z * vrille, 0, -bras.x * vrille))
      v.add(E.copy(travers).cross(bras).multiplyScalar(culbute))
      if (fauche && (i === PIED_G || i === PIED_D || i === GENOU_G || i === GENOU_D)) v.addScaledVector(E.set(0, 0.35, 0).sub(D.set(sens.x, 0, sens.z)), fauche * (i >= PIED_G ? 1 : 0.6))
    })
  }

  /** Couché sur le ventre, plutôt que sur le dos. */
  get surLeVentre(): boolean {
    this.reperer()
    return A.set(0, 0, 1).applyQuaternion(this.reperes.torse).y < 0
  }

  /** Le jeu le reprend, en `duree` secondes : il se relève, ou un autre coup l'emporte. `releve` : il s'y relève dans le sens où il est couché. */
  rendre(duree: number, cap: number, releve: boolean): void {
    if (!this.actif) return
    const ventre = this.surLeVentre
    this.actif = false
    this.reste = this.duree = duree
    this.tournant = 0
    for (const { os, garde } of this.suites) garde.copy(os.quaternion)
    // Celle du bassin se garde vue de sa place : d'un geste à l'autre, ce qui le porte ne tourne pas pareil.
    this.suites[0]!.garde.premultiply(porteur(this.suites[0]!.os, Q, this.perso.place))
    this.perso.place.worldToLocal(this.garde.copy(this.p[BASSIN]!))
    const corps = A.copy(this.p[PIED_G]!).add(this.p[PIED_D]!).multiplyScalar(0.5).sub(this.p[TETE]!)
    // Couché sur le dos, ses pieds sont devant lui. Sur le ventre, ils sont derrière.
    this.decale = releve && Math.hypot(corps.x, corps.z) > 0.4 ? angle(Math.atan2(corps.x, corps.z) + (ventre ? Math.PI : 0) - cap) : 0
    this.nouveauCap = true
  }

  /** Un coup le prend pendant qu'il se tournait : il reste comme il est. */
  private tournant = 0

  oublier(): void {
    this.actif = false
    this.reste = this.calme = this.decale = 0
  }

  /** De combien tourner son corps en plus de son cap, tant qu'il se relève, en radians. */
  get tourne(): number {
    return this.actif ? 0 : this.decale * palier(SE_TOURNE[1], SE_TOURNE[0], this.tournant)
  }

  /** À chaque image, ses gestes écrits et son corps à sa place. `x`, `z` : là où le jeu le croit. `vole` : il n'a pas encore touché le sol. */
  avancer(x: number, z: number, vole: boolean, plane: number, dt: number, retenu = false): void {
    if (this.actif) {
      if (retenu) this.retenir(x, z)
      else this.capAvant = null
      if (!this.dort && dt > 0) this.calculer(x, z, vole, plane, dt)
      this.ecrire()
    } else {
      this.tournant += dt
      if (this.tournant > SE_TOURNE[1]) this.decale = 0
    }
    if (!this.actif && this.reste > 0) {
      this.reste = Math.max(0, this.reste - dt)
      this.fondre(palier(0, this.duree, this.reste))
    }
  }

  /** Avant ses gestes : sa chute a déplacé son bassin, et aucun geste ne l'y remettrait. */
  replacer(): void {
    this.os[BASSIN]!.position.copy(this.repos)
  }

  private readonly departs = { bassin: new THREE.Quaternion(), torse: new THREE.Quaternion() }
  private nouveauCap = false
  /** Là où ses gestes mettraient chaque point, et le cap qu'il avait, tant qu'il est retenu en l'air. */
  private readonly vise: readonly THREE.Vector3[] = POINTS.map(() => new THREE.Vector3())
  private capAvant: number | null = null
  private readonly ouAvant = new THREE.Vector3()

  private lire(dans = this.p): void {
    this.os.forEach((os, i) => dans[i]!.setFromMatrixPosition(os.matrixWorld))
    this.os[TETE]!.getWorldQuaternion(Q)
    dans[TETE]!.add(A.set(0, CRANE, 0).applyQuaternion(Q))
  }

  /** Là-haut, son geste dit où il se tient. S'il tourne sur lui-même, tout son corps tourne avec. */
  private retenir(x: number, z: number): void {
    this.lire(this.vise)
    this.calme = 0
    const { rotation: { y: cap }, position } = this.perso.place
    // Il monte avec celle qui l'emmène : ses membres traînent, pas lui.
    if (this.capAvant !== null) for (const p of this.p) p.addScaledVector(A.copy(position).sub(this.ouAvant), SUIT)
    this.ouAvant.copy(position)
    const tour = this.capAvant === null ? 0 : angle(cap - this.capAvant)
    this.capAvant = cap
    if (!tour) return
    for (const [i, p] of this.p.entries()) {
      p.x -= x
      p.z -= z
      p.applyAxisAngle(HAUT, tour)
      p.x += x
      p.z += z
      this.v[i]!.applyAxisAngle(HAUT, tour)
    }
  }

  private calculer(x: number, z: number, vole: boolean, plane: number, dt: number): void {
    const pas = Math.max(1, Math.ceil(Math.min(dt, 0.1) / PAS))
    const h = Math.min(dt, 0.1) / pas
    let vite = 0
    for (let n = 0; n < pas; n++) {
      const retenu = this.capAvant !== null
      const tire = retenu ? 0 : 1 - Math.exp(-(vole ? EN_VOL : PAR_TERRE) * h)
      const [dx, dz] = [(x - this.p[BASSIN]!.x) * tire, (z - this.p[BASSIN]!.z) * tire]
      this.p.forEach((p, i) => {
        const v = this.v[i]!
        if (retenu) {
          v.addScaledVector(A.copy(this.vise[i]!).sub(p), TENUE[i]! * h)
          if (TENUE[i]! < 50) v.y -= PESE * h
          v.multiplyScalar(Math.exp(-S_USE * h))
        } else {
          v.y -= GRAVITE * (vole ? plane : 1) * h
          v.multiplyScalar(Math.exp(-AIR * h))
        }
        if (v.length() > TROP_VITE) v.setLength(TROP_VITE)
        this.avant[i]!.copy(p)
        p.addScaledVector(v, h)
        // Il est emporté tout entier : ça ne lui donne pas d'élan.
        p.x += dx
        p.z += dz
        this.avant[i]!.x += dx
        this.avant[i]!.z += dz
      })
      let poses = 0
      for (let k = 0; k < PASSAGES; k++) {
        this.tenir()
        // Le sol et les os se répondent : les deux doivent être d'accord à la fin.
        if (k % 3 === 0) this.p.forEach((p, i) => this.buter(p, POINTS[i]![1]))
      }
      vite = 0
      this.p.forEach((p, i) => {
        const pose = this.buter(p, POINTS[i]![1])
        if (pose) poses++
        const v = this.v[i]!.copy(p).sub(this.avant[i]!).divideScalar(h)
        if (pose) {
          const reste = Math.exp(-SOL * h)
          v.x *= reste
          v.z *= reste
          if (v.y > 1.2) v.y = 1.2
        }
        vite = Math.max(vite, v.length())
      })
      this.pose = poses > 4 ? this.pose + h : 0
      if (poses > 4) for (const v of this.v) v.multiplyScalar(Math.exp(-S_APAISE * (1 + 2 * this.pose) * h))
    }
    this.calme = !vole && vite < IMMOBILE ? this.calme + dt : 0
  }

  /** Remet chaque distance à sa longueur. */
  private tenir(): void {
    OS.forEach(([a, b], i) => this.rapprocher(a, b, this.longueurs[i]!, 1))
    SOUPLES.forEach(([a, b, part], i) => this.rapprocher(a, b, this.auRepos[i]! * this.perso.place.scale.y, part))
    for (const [a, b, loin] of ECARTES) if (this.p[a]!.distanceToSquared(this.p[b]!) < loin * loin) this.rapprocher(a, b, loin, 0.8)
    this.plier()
  }

  private rapprocher(a: number, b: number, longueur: number, part: number): void {
    const ecart = A.copy(this.p[b]!).sub(this.p[a]!)
    const loin = ecart.length() || 1e-6
    const [pa, pb] = [1 / POIDS[a]!, 1 / POIDS[b]!]
    ecart.multiplyScalar(((loin - longueur) / loin / (pa + pb)) * part)
    this.p[a]!.addScaledVector(ecart, pa)
    this.p[b]!.addScaledVector(ecart, -pb)
  }

  /** Un genou ne plie que vers l'arrière, et une cuisse ne part pas loin dans son dos. */
  private plier(): void {
    const [g, d] = [this.p[HANCHE_G]!, this.p[HANCHE_D]!]
    const haut = B.copy(this.p[TORSE]!).sub(this.p[BASSIN]!)
    const devant = C.copy(g).sub(d).cross(haut).normalize()
    for (const [hanche, genou, pied] of [[HANCHE_G, GENOU_G, PIED_G], [HANCHE_D, GENOU_D, PIED_D]] as const) {
      const cuisse = D.copy(this.p[genou]!).sub(this.p[hanche]!)
      const recule = -cuisse.dot(devant) - 0.14
      if (recule > 0) {
        this.ramener(genou, devant, recule * 0.3)
        this.ramener(BASSIN, devant, -recule * 0.06)
      }
      // Le genou doit rester devant la ligne qui va de la hanche au pied.
      const milieu = D.copy(this.p[hanche]!).add(this.p[pied]!).multiplyScalar(0.5)
      const devance = E.copy(this.p[genou]!).sub(milieu).dot(devant)
      if (devance < 0.015) {
        const de = (0.015 - devance) * 0.4
        this.ramener(genou, devant, de)
        this.ramener(pied, devant, -de)
      }
    }
  }

  private ramener(i: number, vers: THREE.Vector3, de: number): void {
    this.p[i]!.addScaledVector(vers, de)
    this.avant[i]!.addScaledVector(vers, de * (1 - GARDE_L_ELAN))
  }

  /** Sort un point du sol et des murs. Vrai s'il est posé. */
  private buter(p: THREE.Vector3, rayon: number): boolean {
    const mur = this.terrain.mur(p.x, p.z, rayon, p.y + 0.05, p.y + 0.06)
    if (mur && mur.profondeur < 0.6) {
      p.x += mur.x * mur.profondeur
      p.z += mur.z * mur.profondeur
    }
    const sol = this.terrain.sol(p.x, p.z, 0.02, p.y + 0.35)
    if (!sol || p.y - rayon > sol.hauteur) return false
    p.y = sol.hauteur + rayon
    return true
  }

  /** Le repère du bassin et celui du torse, tirés des points. */
  private reperer(): void {
    const { p, reperes } = this
    const haut = A.copy(p[TORSE]!).sub(p[BASSIN]!)
    repere(B.copy(p[HANCHE_G]!).sub(p[HANCHE_D]!), haut, reperes.bassin)
    repere(B.copy(p[EPAULE_G]!).sub(p[EPAULE_D]!), haut, reperes.torse)
  }

  /** Le squelette prend la pose des points. */
  private ecrire(): void {
    this.reperer()
    const bouge = { bassin: Q.copy(this.reperes.bassin).multiply(R.copy(this.departs.bassin).invert()).clone(), torse: Q.copy(this.reperes.torse).multiply(R.copy(this.departs.torse).invert()).clone() }
    for (const un of this.suites) {
      const { suite, tour, depart } = un
      if ('repere' in suite) {
        if (suite.repere === 'dos') tour.copy(bouge.bassin).slerp(bouge.torse, 0.5)
        else tour.copy(bouge[suite.repere])
      } else if ('comme' in suite) tour.copy(this.parNom.get(suite.comme)!.tour)
      else {
        // Porté par l'os d'avant, puis tourné au plus court vers son bout : il ne se tord jamais sur lui-même.
        tour.copy(this.parNom.get(suite.porte)!.tour)
        const voulu = A.copy(this.p[suite.segment[1]]!).sub(this.p[suite.segment[0]]!).normalize()
        tour.premultiply(Q.setFromUnitVectors(B.copy(un.sens).applyQuaternion(tour), voulu))
      }
      un.garde.copy(tour).multiply(depart)
    }
    // Du bassin vers les bouts : chacun dans le repère de celui qui le porte.
    for (const { os, garde } of this.suites) os.quaternion.copy(porteur(os, Q).invert()).multiply(garde).normalize()
    const bassin = this.os[BASSIN]!
    bassin.position.copy(bassin.parent!.worldToLocal(A.copy(this.p[BASSIN]!)))
    this.perso.place.updateMatrixWorld(true)
  }

  /** Il quitte sa dernière pose au sol pour son geste. */
  private fondre(part: number): void {
    if (part <= 0) return
    const bassin = this.os[BASSIN]!
    if (this.nouveauCap) {
      // Son corps vient de tourner pour se relever dans le bon sens : sa pose, elle, ne bouge pas.
      this.nouveauCap = false
      const un = this.suites[0]!
      un.garde.premultiply(Q.setFromAxisAngle(HAUT, -this.decale))
      this.garde.applyAxisAngle(HAUT, -this.decale)
    }
    this.suites.forEach(({ os, garde }, i) => os.quaternion.slerp(i ? garde : Q.copy(porteur(os, R, this.perso.place).invert()).multiply(garde), part))
    const ici = this.perso.place.localToWorld(A.copy(this.garde))
    bassin.position.lerp(bassin.parent!.worldToLocal(ici), part)
  }
}

/** Le tour de tout ce qui porte cet os, sans les tailles. `jusqua` : sans compter celui-là. */
function porteur(os: THREE.Object3D, dans: THREE.Quaternion, jusqua: THREE.Object3D | null = null): THREE.Quaternion {
  dans.identity()
  for (let ici = os.parent; ici && ici !== jusqua; ici = ici.parent) dans.premultiply(ici.quaternion)
  return dans
}

function repere(x: THREE.Vector3, y: THREE.Vector3, dans: THREE.Quaternion): void {
  y.normalize()
  const z = C.copy(x).cross(y).normalize()
  dans.setFromRotationMatrix(M.makeBasis(D.copy(y).cross(z), y, z))
}

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
const vecteur = () => new THREE.Vector3()
const [A, B, C, D, E] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const HAUT = new THREE.Vector3(0, 1, 0)
const [Q, R, M] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()]
