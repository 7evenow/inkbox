import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { melanger, palier, Ressort } from '../../../commun/maths'

/**
 * Elle tombe la tête la première, calculé par-dessus une pose allongée. Ses bras s'ouvrent derrière elle, des deux côtés, et se resserrent quand elle prend de la vitesse.
 * L'air la fait vivre : ses membres cherchent lentement leur équilibre, et vibrent de plus en plus fort et vite à mesure qu'elle tombe. Aucun ne bat au même rythme qu'un autre.
 */

/** Elle tombe lentement, puis à fond, entre ces deux vitesses, en m/s. */
const VITE = [7, 27] as const
/** Ses bras pointent vers là, vus d'elle : dehors, vers ses pieds, derrière. Lente, puis à fond. Ses avant-bras les prolongent, un peu plus rentrés. */
const BRAS = [[0.95, -1, -0.28], [0.5, -1, -0.42]] as const
const AVANT_BRAS = [[0.62, -1, -0.05], [0.3, -1, -0.28]] as const
/** À plat, l'air lui écarte les bras et les relève : dehors, un peu vers sa tête, et dans son dos. Ses avant-bras montent devant elle. Ses jambes s'ouvrent d'autant, et ses genoux plient, en degrés. */
const A_PLAT = { bras: [[1, 0.1, 0.22], [1, 0.2, 0.36]], avantBras: [[0.75, 0.75, 0.05], [0.7, 0.8, -0.12]], ecart: 15, genou: [26, 44] } as const
/** L'air la secoue de tant de tours par seconde, et cherche son équilibre à ce rythme. Lente, puis à fond. */
const [SECOUE, CHERCHE] = [[1.7, 3.6], [0.38, 0.55]] as const
/** De combien chaque os cherche son équilibre, puis vibre à pleine vitesse, en degrés. */
const AMPLEUR = { epaule: [5, 3], bras: [11, 5], avantbras: [9, 8], main: [8, 9], cuisse: [9, 3.5], mollet: [11, 7], pied: [6, 7], dos: [3, 1], tete: [4, 1.5] } as const
/** Ses jambes ne sont pas collées : elles s'écartent, et un genou plie plus que l'autre. En degrés. */
const [S_ECARTENT, GENOU] = [7, [14, 34]] as const
const ENTRE = 9

type Vers = readonly [readonly [number, number, number], readonly [number, number, number]]

export class Plongee {
  private readonly part = new Ressort()
  private readonly fond = new Ressort()
  private readonly plat = new Ressort()
  /** Où elle en est de ses deux balancements, en tours. */
  private lent = 0
  private vif = 0
  private readonly sens = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3()
  private readonly long = new THREE.Vector3()
  private readonly ici = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()
  private readonly repere = new THREE.Matrix4()

  constructor(private readonly perso: Perso) {}

  oublier(): void {
    this.part.poser(0)
    this.plat.poser(0)
  }

  /** `plonge` : à quel point elle tombe la tête en bas. `vitesse` : sa chute, en m/s. `dose` : ce que l'air lui fait, de 0 à 1,5. `aPlat` : à quel point elle tombe plutôt à plat ventre. */
  avancer(plonge: number, aPlat: number, vitesse: number, dose: number, dt: number): void {
    const pique = this.part.avancer(plonge, ENTRE, dt)
    const plat = this.plat.avancer(aPlat, ENTRE, dt)
    const part = Math.min(1, pique + plat)
    const fond = this.fond.avancer(palier(...VITE, vitesse), 4, dt)
    this.lent += melanger(...CHERCHE, fond) * dt
    this.vif += melanger(...SECOUE, fond) * dt
    if (part < 0.01) return
    const ouvre = plat / (pique + plat)
    this.perso.place.updateMatrixWorld(true)
    this.reperer()
    /** Ce que l'air fait à cet os, en degrés. Deux rythmes qui ne tombent jamais ensemble : jamais deux fois le même mouvement. */
    const air = (quoi: keyof typeof AMPLEUR, n: number): number => {
      const [cherche, vibre] = AMPLEUR[quoi]
      const lent = Math.sin(TOUR * this.lent + n * 2.4) * 0.65 + Math.sin(TOUR * this.lent * 1.62 + n * 4.1) * 0.35
      const vif = Math.sin(TOUR * this.vif + n * 1.9) * 0.6 + Math.sin(TOUR * this.vif * 1.37 + n * 3.3) * 0.4
      return (cherche * lent + vibre * (0.25 + 0.75 * fond) * vif) * dose * part
    }
    this.tourner('dos', FACE, air('dos', 0))
    this.tourner('dos', TRAVERS, air('dos', 1))
    this.tourner('tete', TRAVERS, air('tete', 2))
    this.tourner('tete', FACE, air('tete', 3))
    // Ses bras partent de son buste, tel qu'il est penché maintenant.
    this.reperer()
    for (const [c, signe, n] of [['G', 1, 0], ['D', -1, 5]] as const) {
      this.tourner(`epaule${c}`, FACE, signe * air('epaule', n))
      this.tourner(`epaule${c}`, HAUT, air('epaule', n + 1))
      this.porter(`bras${c}`, `avantbras${c}`, BRAS, A_PLAT.bras, ouvre, signe, fond, part)
      this.tourner(`bras${c}`, FACE, signe * air('bras', n + 2))
      this.tourner(`bras${c}`, TRAVERS, air('bras', n + 3))
      this.porter(`avantbras${c}`, `main${c}`, AVANT_BRAS, A_PLAT.avantBras, ouvre, signe, fond, part)
      this.tourner(`avantbras${c}`, FACE, signe * air('avantbras', n + 2.5))
      this.tourner(`avantbras${c}`, TRAVERS, air('avantbras', n + 3.5))
      this.tourner(`main${c}`, TRAVERS, air('main', n + 4))
      this.tourner(`cuisse${c}`, FACE, signe * (melanger(S_ECARTENT, A_PLAT.ecart, ouvre) * part + air('cuisse', n + 6) * 0.4))
      // Ses jambes se croisent lentement : ce que l'une avance, l'autre le recule.
      this.tourner(`cuisse${c}`, TRAVERS, signe * air('cuisse', 7) + air('cuisse', n + 8) * 0.35)
      this.tourner(`mollet${c}`, TRAVERS, melanger(melanger(GENOU[0], A_PLAT.genou[0], ouvre), melanger(GENOU[1], A_PLAT.genou[1], ouvre), 0.5 + signe * 0.5 * Math.sin(TOUR * this.lent * 0.8)) * part * 0.6 + Math.max(-6, air('mollet', n + 9)))
      this.tourner(`pied${c}`, TRAVERS, air('pied', n + 10))
    }
  }

  /** Son propre repère, lu sur son buste : sa gauche, le haut de son dos, son ventre. Ses gestes la penchent os par os, le modèle ne dit rien de son sens. */
  private reperer(): void {
    const ou = (nom: string, dans: THREE.Vector3) => dans.setFromMatrixPosition(this.perso.os(nom).matrixWorld)
    const haut = ou('tete', this.long).sub(ou('bassin', this.ici)).normalize()
    const gauche = ou('brasG', this.axe).sub(ou('brasD', this.ici))
    gauche.addScaledVector(haut, -gauche.dot(haut)).normalize()
    this.sens.setFromRotationMatrix(this.repere.makeBasis(gauche, haut, this.ici.crossVectors(gauche, haut)))
  }

  /** Cet os, qui va jusqu'au suivant, pointe vers là. */
  private porter(nom: string, suivant: string, [lente, aFond]: Vers, [platLente, platFond]: Vers, ouvre: number, signe: number, fond: number, part: number): void {
    const os = this.perso.os(nom)
    const par = (i: 0 | 1 | 2) => melanger(melanger(lente[i], aFond[i], fond), melanger(platLente[i], platFond[i], fond), ouvre)
    const vers = this.axe.set(signe * par(0), par(1), par(2)).normalize().applyQuaternion(this.sens)
    const long = this.long.setFromMatrixPosition(this.perso.os(suivant).matrixWorld).sub(this.ici.setFromMatrixPosition(os.matrixWorld)).normalize()
    const angle = long.angleTo(vers) * part
    if (angle > 1e-3) tourner(os, this.rotation.setFromAxisAngle(this.ici.crossVectors(long, vers).normalize(), angle))
  }

  private tourner(nom: string, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) > 0.01) tourner(this.perso.os(nom), this.rotation.setFromAxisAngle(this.axe.copy(axe).applyQuaternion(this.sens), THREE.MathUtils.degToRad(degres)))
  }
}

const TOUR = 2 * Math.PI
const [TRAVERS, HAUT, FACE] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
