import * as THREE from 'three'
import { attributVif, materiau } from '../../../../affichage/materiau'
import ENCRE from '../../../../affichage/nuanceurs/encre.glsl?raw'
import type { Perso } from '../../../../affichage/perso'
import type { Rendu } from '../../../../affichage/rendu'
import { angleCourt, borner, hasard, lisser, melanger, palier } from '../../../../commun/maths'
import ENCRE_DE_LAME from '../nuanceurs/lame-encre.frag.glsl?raw'
import COULEURS from '../nuanceurs/lame.frag.glsl?raw'
import SOMMETS from '../nuanceurs/lame.vert.glsl?raw'
import { Fibres } from './fibres'
import { Traine } from './traine'

/**
 * Le profil de la lame, vue à plat, en mètres : le long de l'avant-bras depuis le coude, puis vers le tranchant.
 * Un croissant élancé : la corne monte derrière l'épaule, le tranchant bombe à peine, la pointe s'effile et revient.
 */
const courbe = (points: readonly (readonly [number, number])[]) => new THREE.SplineCurve(points.map(([a, b]) => new THREE.Vector2(a, b)))
const TRANCHANT = courbe([[-0.46, 0.15], [-0.3, 0.22], [-0.1, 0.25], [0.14, 0.25], [0.42, 0.215], [0.74, 0.11], [1.02, -0.05], [1.26, -0.27]])
const DOS = courbe([[-0.46, 0.15], [-0.3, 0.155], [-0.15, 0.085], [0.02, -0.05], [0.28, -0.065], [0.58, -0.035], [0.94, -0.1], [1.26, -0.27]])
/** Tranches le long de la lame, et la largeur du fil, en mètres. */
const [TRANCHES, FIL] = [112, 0.036]
/** Les crans du tranchant, près de l'épaule : où ils commencent et finissent, combien, et leur longueur. Un seul ergot au dos, au poignet. */
const CRANS = { de: 0.13, a: 0.4, nombre: 3, long: 0.1 }
const ERGOT = { de: 0.6, a: 0.68, nombre: 1, long: 0.06 }
/** Combien un cran se couche vers la corne. */
const CROCHET = 1.3
/** En travers : la place entre le dos et le fil, et la part d'épaisseur. */
const BOMBE = [[0, 0], [0.12, 0.6], [0.36, 1], [0.7, 0.72], [1, 0.34]] as const
/** Points d'une tranche : le corps et le fil, sur chaque face. */
const FACE = BOMBE.length + 2
const PAR_TRANCHE = FACE * 2
/** Épaisse autour du bras, fine à la pointe, en mètres. */
const [EPAISSE, FINE] = [0.05, 0.006]

/** Les fibres qui montent de son épaule, s'enroulent autour de son bras et se fondent dans la lame. */
const [FIBRES, ANNEAUX] = [22, 24]
const SUR_LE_BRAS = 8
/** La pointe suit son bras avec ce retard, en secondes : la lame plie quand il frappe. */
const RETARD = 0.022
/** Derrière le coude, la corne s'écarte de son corps : tant de mètres, à un mètre. */
const CORNE = 2
/** Le tranchant se met en place à cette vivacité. Au repos, il suit cet axe : à sa gauche, vers le haut, devant. */
const TOURNE = 22
const REPOS = new THREE.Vector3(0.55, -0.6, -0.6).normalize()

/** Gorgée d'encre, elle grandit au-delà de son poignet : de cette part en longueur, puis en largeur et en épaisseur. Elle est large dès l'avant-bras. Géante, elle ne s'élargit que plus loin : on doit encore le voir, lui. */
const [POIGNET, PLUS_LONGUE, PLUS_LARGE] = [0.1, 0.62, 0.5]
const [S_ELARGIT, GEANTE_S_ELARGIT] = [[-0.3, 0.3], [-0.05, 0.85]] as const

/** Son bras droit devenu lame. */
export class Lame {
  /** Le bout de la lame et son milieu, pour les traits et les éclairs. */
  readonly pointe = new THREE.Vector3()
  readonly milieu = new THREE.Vector3()
  /** Pendant un coup, l'axe autour duquel tourne son bras : à sa gauche, vers le haut, devant. */
  axe: THREE.Vector3 | null = null
  /** Il retient un coup lourd : de 0 à 1, à fond. Et combien elle a grandi, de 0 à 1. Pour un finisher, combien de fois elle grandit encore d'autant. */
  charge = 0
  grande = 0
  geante = 0
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(TRANCHES * PAR_TRANCHE * 3)
  private readonly fibres: Fibres
  private readonly brins: { angle: number; tour: number; fin: number; place: number; onde: number; gros: number; face: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly traine = new Traine()
  private readonly os: Record<'torse' | 'epaule' | 'coude' | 'main', THREE.Object3D>
  private readonly uniformes = { uEclat: { value: -1 }, uCoule: { value: 0 }, uCharge: { value: 0 } }
  private readonly tourne = new THREE.Vector3()
  /** De quel côté est son corps, de -1 à 1 : la corne s'en écarte. */
  private dehors = 0
  /** De combien la lame est tournée par rapport à son épaule, en radians. */
  private vrille = 0
  private neuve = true
  private temps = 0

  constructor(rendu: Rendu, private readonly perso: Perso) {
    this.os = { torse: perso.os('torse'), epaule: perso.os('brasD'), coude: perso.os('avantbrasD'), main: perso.os('mainD') }
    const tirage = hasard(77)
    const entre = (min: number, max: number) => min + (max - min) * tirage()
    this.brins = Array.from({ length: FIBRES }, (_, n) => ({
      angle: ((n + entre(-0.3, 0.3)) / FIBRES) * Math.PI * 2,
      tour: entre(1.2, 3) * (n % 3 === 0 ? -1 : 1),
      fin: entre(0.45, 1),
      place: entre(0.12, 0.86),
      onde: entre(0, 6.3),
      gros: entre(0.011, 0.026),
      face: n % 2 ? 1 : -1,
    }))
    this.fibres = new Fibres(rendu, FIBRES, ANNEAUX, (n) => n % 5 === 1)
    this.preparer(rendu)
  }

  private preparer(rendu: Rendu): void {
    const plats = new Float32Array(TRANCHES * PAR_TRANCHE * 3)
    const triangles: number[] = []
    for (let t = 0; t < TRANCHES; t++) {
      for (let i = 0; i < PAR_TRANCHE; i++) {
        const k = i % FACE
        const fil = k >= BOMBE.length
        // Le long, en travers, et de quoi elle est faite : 0 le corps, 1 le fil.
        plats.set([t / (TRANCHES - 1), fil ? k - BOMBE.length : BOMBE[k]![0], fil ? 1 : 0], (t * PAR_TRANCHE + i) * 3)
        if (t === TRANCHES - 1 || k === FACE - 1 || k === BOMBE.length - 1) continue
        const a = t * PAR_TRANCHE + i
        const b = a + PAR_TRANCHE
        triangles.push(...(i < FACE ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]))
      }
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('normal', attributVif(new Float32Array(this.positions.length), 3))
    this.forme.setAttribute('plat', new THREE.BufferAttribute(plats, 3))
    this.forme.setIndex(triangles)
    this.effacer()
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({ aplats: materiau(SOMMETS, COULEURS, this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, ENCRE_DE_LAME], {}, options), ombre: true })(this.forme)
  }

  effacer(): void {
    this.neuve = true
    this.vrille = 0
    this.traine.effacer()
    this.forme.setDrawRange(0, 0)
    this.fibres.montrer(false)
  }

  /** `pousse` : de 0, son bras, à 1, la lame entière ; un peu plus, elle déborde. `eclat` : où passe la lumière sur le fil, de 0 à 1. */
  avancer(pousse: number, eclat: number, dt: number): void {
    if (pousse <= 0) return this.effacer()
    this.temps += dt
    this.uniformes.uEclat.value = eclat
    this.uniformes.uCoule.value += dt
    this.uniformes.uCharge.value = Math.min(1, this.charge)
    this.orienter(dt)
    this.forger(pousse)
    this.tresser(pousse)
  }

  /** Le long de son avant-bras. */
  private orienter(dt: number): void {
    EPAULE.setFromMatrixPosition(this.os.epaule.matrixWorld)
    COUDE.setFromMatrixPosition(this.os.coude.matrixWorld)
    LONG.setFromMatrixPosition(this.os.main.matrixWorld).sub(COUDE).normalize()
    // Le tranchant va devant : là où l'emmène le tour de son bras. Au repos, la même règle le tourne vers l'extérieur, sans jamais basculer.
    BUT.copy(this.axe ?? REPOS).applyAxisAngle(HAUT, this.perso.place.rotation.y).cross(LONG).normalize()
    if (this.neuve) this.tourne.copy(BUT)
    this.tourne.addScaledVector(LONG, -this.tourne.dot(LONG)).normalize()
    // Il roule autour de l'avant-bras, par le chemin le plus court.
    this.tourne.applyAxisAngle(LONG, angleAutour(LONG, this.tourne, BUT) * (1 - Math.exp(-TOURNE * dt)))
    X.crossVectors(LONG, this.tourne)
    const dehors = borner(Y.subVectors(EPAULE, Z.setFromMatrixPosition(this.os.torse.matrixWorld)).dot(X) * 8, -1, 1)
    this.dehors = this.neuve ? dehors : lisser(this.dehors, dehors, 14, dt)
    this.neuve = false
    REPERE.makeBasis(LONG, this.tourne, X)
    this.traine.retenir(TOUR.setFromRotationMatrix(REPERE), dt)
  }

  /** De la lame à la ville : `a` le long, `b` vers le tranchant, `c` en épaisseur. Plus c'est loin, plus ça traîne. */
  private placer(a: number, b: number, c: number, vers: THREE.Vector3): THREE.Vector3 {
    this.traine.retrouver(RETARD * Math.max(0, a), TOUR)
    const ecart = a < -0.05 ? this.dehors * CORNE * (Math.max(a, -0.42) + 0.05) ** 2 : 0
    const { grande, geante } = this
    const [long, large] = [1 + PLUS_LONGUE * (grande + geante), 1 + PLUS_LARGE * (grande * palier(...S_ELARGIT, a) + geante * palier(...GEANTE_S_ELARGIT, a))]
    return vers.set(a > POIGNET ? POIGNET + (a - POIGNET) * long : a, b * large, c * large + ecart).applyQuaternion(TOUR).add(COUDE)
  }

  private forger(pousse: number): void {
    for (let t = 0; t < TRANCHES; t++) {
      const part = t / (TRANCHES - 1)
      TRANCHANT.getPoint(part, FIL_ICI)
      DOS.getPoint(part, DOS_ICI)
      const [pointu, ergot] = [cran(CRANS, part) * CRANS.long, cran(ERGOT, part) * ERGOT.long]
      // Elle sort de l'avant-bras : le milieu d'abord, puis la corne et la pointe.
      const sorti = borner(pousse * 1.7 - 1.15 * Math.abs(part - 0.42), 0, 1.12)
      const [axe, long] = [borner(DOS_ICI.x, -0.1, 0.2), melanger(0.25, 1, sorti)]
      const [fa, fb] = [melanger(axe, FIL_ICI.x, long * sorti), FIL_ICI.y * sorti]
      const [da, db] = [melanger(axe, DOS_ICI.x, long * sorti), DOS_ICI.y * sorti]
      const large = Math.hypot(fa - da, fb - db)
      const corps = 1 - Math.min(0.5, FIL / Math.max(large, 1e-4))
      const epais = melanger(EPAISSE, FINE, palier(0.3, 0.95, part)) * palier(0, 0.16, part) * palier(0, 0.4, sorti) * (part > 0.985 ? 0.2 : 1)
      for (let i = 0; i < PAR_TRANCHE; i++) {
        const k = i % FACE
        const cote = i < FACE ? 1 : -1
        const [u, e] = k < BOMBE.length ? [BOMBE[k]![0] * corps, BOMBE[k]![1]] : k === BOMBE.length ? [corps, BOMBE.at(-1)![1]] : [1, 0]
        this.placer(melanger(da, fa, u) - (pointu * u ** 4 + ergot * (1 - u) ** 4) * CROCHET * sorti, melanger(db, fb, u) + (pointu * u ** 3 - ergot * (1 - u) ** 3) * sorti, cote * e * epais, ICI).toArray(this.positions, (t * PAR_TRANCHE + i) * 3)
        if (t === TRANCHES - 1 && i === FACE - 1) this.pointe.copy(ICI)
        if (t === Math.floor(TRANCHES * 0.62) && i === FACE - 1) this.milieu.copy(ICI)
      }
    }
    this.forme.getAttribute('position').needsUpdate = true
    this.forme.computeVertexNormals()
    this.forme.setDrawRange(0, Infinity)
  }

  private tresser(pousse: number): void {
    BRAS.subVectors(COUDE, EPAULE)
    const sens = X.copy(BRAS).normalize()
    // Les fibres tiennent à son épaule, qui ne tourne pas. Plus près du coude, elles suivent la lame.
    this.os.epaule.matrixWorld.extractBasis(BUT, ICI, Y)
    Y.addScaledVector(sens, -Y.dot(sens)).normalize()
    Z.crossVectors(sens, Y)
    this.vrille += angleCourt(angleAutour(sens, Y, BUT.copy(this.tourne).addScaledVector(sens, -this.tourne.dot(sens)).normalize()) - this.vrille)
    const vie = this.temps
    this.brins.forEach(({ angle, tour, fin, place, onde, gros, face }, n) => {
      const jusque = fin * borner(pousse * 1.4, 0, 1)
      for (let a = 0; a < ANNEAUX; a++) {
        const point = this.points[a]!
        if (a < SUR_LE_BRAS) {
          // Autour de son bras, de l'épaule au coude.
          const s = a / SUR_LE_BRAS
          const ici = angle + tour * s + this.vrille * s * s
          // Une sur deux passe dessous, contre l'os : on ne voit pas à travers.
          const large = (n % 2 ? 0.03 : 0.06) + 0.018 * Math.sin(Math.PI * s) + 0.008 * Math.sin(vie * 3 + onde + s * 5)
          point.copy(EPAULE).addScaledVector(BRAS, s * 1.02 - 0.06).addScaledVector(Y, Math.cos(ici) * large).addScaledVector(Z, Math.sin(ici) * large)
          continue
        }
        // Puis sur une face de la lame, en serpentant du dos vers le fil.
        const s = (a - SUR_LE_BRAS) / (ANNEAUX - 1 - SUR_LE_BRAS)
        const part = melanger(0.36, 0.36 + 0.5 * jusque, s)
        TRANCHANT.getPoint(part, FIL_ICI)
        DOS.getPoint(part, DOS_ICI)
        const u = borner(melanger(0.42, place, palier(0, 0.4, s)) + 0.1 * Math.sin(s * 7 + onde) * (1 - s * 0.5), 0.05, 0.8) * 0.82
        const releve = melanger(0.055, FINE, palier(0.36, 0.9, part)) * Math.sin(Math.PI * (0.25 + 0.6 * u))
        this.placer(melanger(DOS_ICI.x, FIL_ICI.x, u), melanger(DOS_ICI.y, FIL_ICI.y, u), face * releve, point)
      }
      const voulu = Math.min(1, pousse * 1.6)
      this.fibres.poser(n, this.points, (s) => gros * voulu * melanger(n % 2 ? 2.4 : 1.5, 1, palier(0.2, 0.45, s)) * (0.75 + 0.35 * Math.sin(s * 9 + onde)) * (1 - s ** 2.4) ** 0.8 * (s < 1 ? 1 : 0))
    })
    this.fibres.montrer(true)
  }
}

/** Un cran : la pointe d'abord, crochetée vers la corne, puis une longue courbe qui rentre. De 0 à 1. */
function cran({ de, a, nombre }: typeof CRANS, part: number): number {
  const ou = ((part - de) / (a - de)) * nombre
  return ou < 0 || ou >= nombre ? 0 : (1 - (ou % 1)) ** 2.6
}

/** L'angle pour aller d'une direction à l'autre autour d'un axe, en radians. */
function angleAutour(axe: THREE.Vector3, de: THREE.Vector3, vers: THREE.Vector3): number {
  return Math.atan2(CROIX.crossVectors(de, vers).dot(axe), de.dot(vers))
}

const CROIX = new THREE.Vector3()
const vecteur = () => new THREE.Vector3()
const [EPAULE, COUDE, LONG, BUT, BRAS, X, Y, Z, ICI] = Array.from({ length: 9 }, vecteur) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
const [FIL_ICI, DOS_ICI] = [new THREE.Vector2(), new THREE.Vector2()]
const HAUT = new THREE.Vector3(0, 1, 0)
const REPERE = new THREE.Matrix4()
const TOUR = new THREE.Quaternion()
