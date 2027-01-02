import * as THREE from 'three'
import { type Brin, Brins } from '../../../affichage/brins'
import type { MainAuJeu } from '../../../affichage/articulations'
import type { CorpsCommun } from '../../../affichage/corps-commun'
import type { Perso } from '../../../affichage/perso'
import type { Repos } from '../../../affichage/repos'
import { auVent, poidsAuVent } from './cheveux-au-vent.js'
import { Coudes } from './coudes'

/** Un pull lourd : son bas revient vite sous lui, et ne lui rentre jamais dedans. */
export const VESTE: readonly Brin[] = (['devant', 'dos'] as const).map((ou) => ({
  os: [[`ourlet${ou}`, 0.3]], dernier: 0.195, ressort: 170, mollit: 1, calme: 11, air: 1.2, pese: 8, flotte: 0, dehors: [0, 0, ou === 'devant' ? 1 : -1], glisse: 0.12,
}))
/** Ses cheveux du milieu : la nuque et la frange. Ils ne rentrent jamais dans sa tête. */
const CHEVEUX: readonly Brin[] = [
  { os: [['arriere', 0.25]], dernier: 0.2, ressort: 260, mollit: 1, calme: 10, air: 1.6, pese: 4, flotte: 0, dehors: [0, 0, -1], brise: 5 },
  { os: [['frange', 0.12]], dernier: 0.09, ressort: 340, mollit: 1, calme: 12, air: 1.5, pese: 3, flotte: 0, dehors: [0, 0, 1], brise: 3 },
]
/** Ce qu'elle a de souple des deux côtés : ses macarons et leurs mèches, les mèches de côté, le bord de ses manches, les cordons de son col. `dehors` : vu du côté gauche. */
export const PAIRES: readonly Brin[] = [
  // Ses macarons tiennent bien à sa tête ; les mèches qui en sortent bougent comme des flammes.
  { os: [['macaron', 0.14], ['flamme', 0.42]], dernier: 0.094, ressort: 620, mollit: 0.45, calme: 13, air: 1.2, pese: 5, flotte: 6, brise: 15 },
  // Les mèches qui tombent de chaque côté du visage.
  { os: [['cote', 0.22]], dernier: 0.14, ressort: 300, mollit: 1, calme: 11, air: 1.6, pese: 4, flotte: 0, dehors: [1, 0, 0], brise: 6 },
  { os: [['cloche', 0.45]], dernier: 0.14, ressort: 150, mollit: 1, calme: 10, air: 1.6, pese: 9, flotte: 0 },
  { os: [['lien', 0.8]], dernier: 0.065, ressort: 150, mollit: 1, calme: 4.5, air: 1.5, pese: 9, flotte: 0, dehors: [0, 0, 1] },
]

/** Tous les brins, des deux côtés. */
export const lesBrins = (): Brin[] => [
  ...VESTE,
  ...CHEVEUX,
  ...(['G', 'D'] as const).flatMap((cote) =>
    PAIRES.map((brin): Brin => {
      const os = brin.os.map(([nom, plie]) => [nom + cote, plie] as const)
      if (!brin.dehors) return { ...brin, os }
      const [x, y, z] = brin.dehors
      return { ...brin, os, dehors: [cote === 'G' ? x : -x, y, z] }
    }),
  ),
]

/** Fait vivre ce qu'elle porte : son pull lourd, ses manches dont le poids passe toujours dessous, ses pans en toile et ses mèches. Et ses coudes n'entrent pas dans son pull. */
export class Souplesse {
  private readonly coudes: Coudes
  private readonly brins: Brins
  private readonly manches: Manches

  /** À créer tant qu'elle est au repos. */
  constructor(private readonly perso: CorpsCommun) {
    this.coudes = new Coudes(perso)
    this.manches = new Manches(perso, perso.pixel)
    this.brins = new Brins(perso, lesBrins())
    perso.peserAuVent((repos) => cheveux(perso, repos))
  }

  /** À appeler une fois sa pose choisie. `mains` : de combien ses mains prennent leur forme dessinée. `natifs` et `auJeu` : voir `articulations.ts`. */
  avancer(dt: number, mains = 0, natifs?: Readonly<Record<'G' | 'D', number>>, auJeu?: Readonly<Record<'G' | 'D', MainAuJeu>>): void {
    this.perso.souffler(dt)
    this.coudes.ecarter()
    this.perso.articulations.suivre(mains, natifs, auJeu)
    this.manches.avancer(dt, this.perso.air, this.perso.heure)
    this.brins.avancer(dt)
    this.perso.pans?.avancer(dt)
  }

  /** Elle n'est plus là, ou elle prend la pose de son dessin. */
  oublier(): void {
    this.manches.oublier()
    this.brins.oublier()
    this.perso.pans?.oublier()
  }
}

/** De combien une manche descend sous un bras à l'horizontale, en mètres : assez pour que le tissu se pose sur le bras. Ce qui la ramène, et ce qui la calme. */
const [DESCEND, RAPPEL, CALME] = [0.064, 160, 15]
/** De combien l'ampleur d'une manche part avec le vent, en mètres par mètre et par seconde d'air. */
const PRISE = 0.005
const SANS_AIR = new THREE.Vector3()
/** Le flanc, en pixels du dessin : sa demi-largeur, sa demi-profondeur, sa profondeur au milieu, et entre quelles hauteurs. */
const FLANC = { x: 78, y: 52, milieu: -14, bas: 560, haut: 700 }
/** La demi-largeur d'une manche au coude, et la place que le bras y laisse. */
const [AMPLE, JEU] = [53, 38]

interface Manche { os: THREE.Object3D; bras: THREE.Object3D; bout: number; repos: THREE.Vector3; ou: THREE.Vector3; elan: THREE.Vector3 }

/** Le poids des manches. Elles ne changent jamais de taille : elles se déplacent autour du bras. Levé, l'ampleur passe dessous ; baissé, elle se répartit autour et s'écarte du flanc au lieu d'y entrer. */
export class Manches {
  private readonly toutes: Manche[]
  private readonly torse: THREE.Object3D
  private readonly versRepos: THREE.Matrix4
  private readonly pixel: number
  private pose = false

  constructor(perso: Perso, pixel: number) {
    perso.modele.updateMatrixWorld(true)
    const versModele = perso.modele.matrixWorld.clone().invert()
    this.torse = perso.os('torse')
    this.versRepos = versModele.clone().multiply(this.torse.matrixWorld)
    this.pixel = pixel
    this.toutes = ['G', 'D'].flatMap((c) => [['manche', 'bras', 1], ['manchebout', 'avantbras', 0.25]].map(([nom, bras, bout]): Manche => {
      const os = perso.os(`${nom}${c}`)
      return { os, bras: perso.os(`${bras}${c}`), bout: Number(bout) * 122 * this.pixel, repos: os.position.clone(), ou: new THREE.Vector3(), elan: new THREE.Vector3() }
    }))
  }

  oublier(): void {
    this.pose = false
    for (const { os, repos } of this.toutes) os.position.copy(repos)
  }

  /** De combien ce point du bras doit s'écarter pour que sa manche ne soit pas dans le flanc. */
  private flanc(p: THREE.Vector3): THREE.Vector3 {
    versLa.copy(this.torse.matrixWorld).invert().premultiply(this.versRepos)
    ici.copy(p).applyMatrix4(versLa).divideScalar(this.pixel)
    const dedans = THREE.MathUtils.smoothstep(ici.y, FLANC.bas - 40, FLANC.bas) * (1 - THREE.MathUtils.smoothstep(ici.y, FLANC.haut - 30, FLANC.haut))
    const x = ici.x, z = ici.z - FLANC.milieu, e = Math.hypot(x / (FLANC.x + AMPLE), z / (FLANC.y + AMPLE))
    pousse.set(0, 0, 0)
    if (e >= 1 || e < 1e-3 || !dedans) return pousse
    pousse.set(x, 0, z).multiplyScalar(1 / e - 1).clampLength(0, JEU)
    const de = pousse.length() * this.pixel * dedans
    return pousse.transformDirection(versLa.invert()).multiplyScalar(de)
  }

  avancer(dt: number, air: THREE.Vector3 = SANS_AIR, heure = 0): void {
    const temps = Math.min(dt, 0.05), pas = Math.max(1, Math.ceil(temps * 240)), h = temps / pas
    for (const { os, bras, bout, repos, ou, elan } of this.toutes) {
      bras.matrixWorld.decompose(place, tour, taille)
      axe.set(0, 1, 0).applyQuaternion(tour)
      but.set(0, -1, 0).addScaledVector(axe, axe.y).multiplyScalar(DESCEND)
      but.add(this.flanc(milieu.copy(place).addScaledVector(axe, bout).add(but)))
      // Le vent les soulève un peu, chacune à son rythme.
      but.addScaledVector(air, PRISE * (1 + 0.4 * Math.sin(heure * 7.3 + bout * 40 + (os.name.endsWith('G') ? 0 : 2))))
      but.addScaledVector(axe, -but.dot(axe)).clampLength(0, DESCEND)
      if (!this.pose) { ou.copy(but); elan.set(0, 0, 0) }
      for (let i = 0; i < pas; i++) {
        elan.addScaledVector(but, RAPPEL * h).addScaledVector(ou, -RAPPEL * h).multiplyScalar(1 - CALME * h)
        ou.addScaledVector(elan, h)
      }
      ou.clampLength(0, DESCEND * 1.1)
      os.position.copy(ou).applyQuaternion(tour.invert()).divide(taille).add(repos)
      os.updateMatrixWorld(true)
    }
    this.pose = true
  }
}

const [ici, pousse, milieu, place, taille, axe, but] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
const versLa = new THREE.Matrix4()
const tour = new THREE.Quaternion()

/** La carte de poids de ses cheveux, posée sur les sommets de son corps : de combien chacun cède au vent, et le rythme de sa mèche. */
function cheveux(perso: CorpsCommun, repos: Repos): (sommet: number) => ArrayLike<number> {
  const des = new Map<number, readonly [number, number]>()
  const morceaux = perso.moule.pieces.map(({ nom, notes, triangles }) => {
    const numeros = [...new Set(triangles)]
    return { nom: String(notes.meme ?? nom), triangles, numeros, points: () => numeros.map((n) => repos.sommet(n, new THREE.Vector3())) }
  })
  const macarons = new Map(morceaux.filter(({ nom }) => nom.startsWith('Macaron2_')).map(({ nom, points }) => [nom.slice(-1), new THREE.Box3().setFromPoints(points()).getCenter(new THREE.Vector3())]))
  for (const { nom, triangles, numeros, points } of morceaux) {
    if (!auVent(nom)) continue
    const rang = new Map(numeros.map((n, i) => [n, i]))
    const poids = poidsAuVent(nom, points(), Array.from(triangles, (n) => rang.get(n)!), macarons.get(nom.slice(-1)) ?? new THREE.Vector3())
    numeros.forEach((n, i) => des.set(n, [poids[2 * i]!, poids[2 * i + 1]!]))
  }
  return (sommet) => des.get(sommet) ?? [0, 0]
}
