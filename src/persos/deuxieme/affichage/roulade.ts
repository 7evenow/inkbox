import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { palier, Ressort } from '../../../commun/maths'

/**
 * Sa roulade, calculée du premier appui jusqu'à sa course : ses pieds touchent, elle se ramasse en partant en avant, pousse sur ses jambes, ses mains la reçoivent,
 * elle passe sur une épaule, le menton rentré, puis sur le dos, et ses pieds la relèvent. Son bassin tourne d'un tour entier ; ce qui est le plus bas porte sur le sol.
 */

/** Une pose, en degrés : ce qu'a tourné son bassin, le buste plié, la tête rentrée, le corps vrillé vers une épaule ; chaque cuisse vers l'avant, chaque genou, les bras vers l'avant et les coudes. */
interface Cle { t: number; tour: number; buste: number; tete: number; epaule: number; cuisse: readonly [number, number]; genou: readonly [number, number]; bras: number; coude: number; ouvert: number }
const CLES: readonly Cle[] = [
  { t: 0, tour: 8, buste: 26, tete: 0, epaule: 0, cuisse: [52, 34], genou: [62, 58], bras: 38, coude: 45, ouvert: 0.5 },
  { t: 0.07, tour: 38, buste: 52, tete: 26, epaule: 6, cuisse: [98, 84], genou: [108, 112], bras: 84, coude: 22, ouvert: 0.32 },
  { t: 0.14, tour: 88, buste: 70, tete: 62, epaule: 22, cuisse: [84, 66], genou: [46, 34], bras: 128, coude: 26, ouvert: 0.28 },
  { t: 0.21, tour: 158, buste: 78, tete: 74, epaule: 34, cuisse: [86, 70], genou: [46, 40], bras: 112, coude: 62, ouvert: 0.3 },
  { t: 0.29, tour: 236, buste: 70, tete: 62, epaule: 24, cuisse: [118, 108], genou: [112, 104], bras: 62, coude: 84, ouvert: 0.3 },
  { t: 0.37, tour: 308, buste: 62, tete: 30, epaule: 8, cuisse: [126, 112], genou: [134, 128], bras: 52, coude: 78, ouvert: 0.3 },
  { t: 0.45, tour: 366, buste: 52, tete: 2, epaule: 0, cuisse: [112, 84], genou: [112, 112], bras: 34, coude: 72, ouvert: 0.34 },
  { t: 0.56, tour: 372, buste: 26, tete: -6, epaule: 0, cuisse: [70, 22], genou: [72, 50], bras: 12, coude: 72, ouvert: 0.34 },
]
/** Elle prend la pose avec cette vivacité, la rend à sa course entre ces deux moments, et la lâche avec celle-ci si autre chose la prend. En secondes. */
const [PREND, REND, LACHE] = [46, [0.44, 0.6], 30] as const
/** Ce qui peut porter sur le sol, et son épaisseur, en mètres. Puis là où c'est, vu de l'os, dans le sens de son corps. */
const PORTE: readonly (readonly [os: string, rayon: number, ou?: readonly [number, number, number]])[] = [
  ['tete', 0.15, [0, 0.13, 0]], ['torse', 0.1, [0, 0.08, -0.05]], ['brasG', 0.08], ['brasD', 0.08], ['bassin', 0.11, [0, 0.02, -0.06]],
  ['molletG', 0.07], ['molletD', 0.07], ['piedG', 0.09], ['piedD', 0.09], ['pointeG', 0.02], ['pointeD', 0.02], ['mainG', 0.05], ['mainD', 0.05],
]
const RAD = Math.PI / 180

export class Roulade {
  private readonly dose = new Ressort()
  /** Où elle en est, en secondes. Null : elle ne roule pas. */
  private t: number | null = null
  private readonly corps = new THREE.Quaternion()
  private readonly cap = new THREE.Quaternion()
  private readonly q = new THREE.Quaternion()
  private readonly vers = new THREE.Vector3()
  private readonly long = new THREE.Vector3()
  private readonly ici = new THREE.Vector3()

  constructor(private readonly perso: Perso) {}

  /** De 0 à 1 : à quel point elle la montre. */
  get poids(): number {
    return Math.max(0, Math.min(1, this.dose.valeur))
  }

  /** Ses pieds viennent de toucher : le jeu ne la fait rouler qu'à son pas suivant. */
  get part(): boolean {
    return this.t === 0
  }

  /** Ses pieds touchent : elle part. */
  partir(): void {
    if (this.t === null || this.t > 0.1) this.t = 0
  }

  oublier(): void {
    this.t = null
    this.dose.poser(0)
  }

  /** À appeler quand tout son corps est à sa place. `suit` : rien d'autre ne la prend. `duree` : celle que le jeu donne à sa roulade, en parts de l'ordinaire. */
  avancer(suit: boolean, cap: number, duree: number, dt: number): void {
    if (this.t !== null) this.t += dt / duree
    if (!suit || (this.t !== null && this.t > REND[1])) {
      if (suit) this.dose.poser(0)
      this.t = null
    }
    if (this.t === null) this.dose.avancer(0, LACHE, dt)
    else if (this.t > REND[0]) this.dose.poser(palier(REND[1], REND[0], this.t))
    else this.dose.avancer(1, PREND, dt)
    const { perso, poids } = this
    if (poids < 0.005) return
    const la = lire(this.t ?? CLES[CLES.length - 1]!.t)

    perso.place.updateMatrixWorld(true)
    this.cap.setFromAxisAngle(HAUT, cap)
    this.corps.copy(this.cap).multiply(this.q.setFromAxisAngle(GAUCHE, la.tour * RAD)).multiply(this.q.setFromAxisAngle(HAUT, la.epaule * RAD))
    const bassin = perso.os('bassin')
    const porteur = bassin.parent!
    porteur.getWorldQuaternion(this.q).invert()
    bassin.quaternion.slerp(this.q.multiply(this.corps), poids)
    bassin.updateMatrixWorld(true)

    // Son dos s'enroule d'un os au suivant.
    this.porter('dos', 'torse', 0, 180 - la.buste * 0.4)
    this.porter('torse', 'cou', 0, 180 - la.buste)
    this.porter('cou', 'tete', 0, 180 - la.buste - la.tete * 0.5)
    this.tenirLaTete(la.buste + la.tete)
    for (const [c, signe, i] of [['G', 1, 0], ['D', -1, 1]] as const) {
      const bras = la.bras - la.buste * 0.5
      this.porter(`bras${c}`, `avantbras${c}`, signe * la.ouvert, bras)
      this.porter(`avantbras${c}`, `main${c}`, signe * la.ouvert * 0.4, bras + la.coude)
      const [cuisse, genou] = [la.cuisse[i], la.genou[i]]
      this.porter(`cuisse${c}`, `mollet${c}`, signe * 0.14, cuisse)
      this.porter(`mollet${c}`, `pied${c}`, signe * 0.06, cuisse - genou)
      // À plat au sol, ou tendu derrière elle quand elle pousse.
      this.porter(`pied${c}`, `pointe${c}`, signe * 0.05, cuisse - genou + 62)
    }

    // Ce qui est le plus bas porte sur le sol.
    const sol = perso.place.position.y
    let bas = Infinity
    for (const [nom, rayon, ou] of PORTE) {
      const os = perso.os(nom)
      this.ici.setFromMatrixPosition(os.matrixWorld)
      if (ou) this.ici.add(this.vers.set(...ou).applyQuaternion(nom === 'bassin' ? this.corps : os.getWorldQuaternion(this.q)))
      bas = Math.min(bas, this.ici.y - rayon)
    }
    const but = this.ici.setFromMatrixPosition(bassin.matrixWorld)
    but.y += (sol - bas) * poids
    bassin.position.copy(porteur.worldToLocal(but))
    bassin.updateMatrixWorld(true)
  }

  /** Cet os, qui va jusqu'au suivant, part vers là, vu de son bassin : `dehors`, et tant de degrés vers l'avant depuis le bas. */
  private porter(nom: string, suivant: string, dehors: number, avant: number): void {
    const os = this.perso.os(nom)
    const vers = this.vers.set(dehors, -Math.cos(avant * RAD), Math.sin(avant * RAD)).normalize().applyQuaternion(this.corps)
    const long = this.long.setFromMatrixPosition(this.perso.os(suivant).matrixWorld).sub(this.ici.setFromMatrixPosition(os.matrixWorld)).normalize()
    const angle = long.angleTo(vers) * this.poids
    if (angle > 1e-4) tourner(os, this.q.setFromAxisAngle(this.ici.crossVectors(long, vers).normalize(), angle))
  }

  /** Sa tête suit son dos, le menton rentré. Au repos, elle est droite dans le sens de son corps. */
  private tenirLaTete(plie: number): void {
    const tete = this.perso.os('tete')
    tete.parent!.getWorldQuaternion(this.q).invert()
    this.q.multiply(this.corps).multiply(TETE.setFromAxisAngle(GAUCHE, plie * RAD))
    tete.quaternion.slerp(this.q, this.poids)
    tete.updateMatrixWorld(true)
  }
}

const TETE = new THREE.Quaternion()
const [GAUCHE, HAUT] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]

/** Sa pose à ce moment, sans angle dans le mouvement d'une clé à la suivante. */
function lire(t: number): Cle {
  const fin = CLES.length - 1
  let i = 0
  while (i < fin - 1 && t > CLES[i + 1]!.t) i++
  const de = (lu: (cle: Cle) => number): number => {
    const [a, b] = [CLES[i]!, CLES[i + 1]!]
    const pente = (k: number): number => {
      const [avant, apres] = [CLES[Math.max(0, k - 1)]!, CLES[Math.min(fin, k + 1)]!]
      return k === 0 || k === fin ? 0 : (lu(apres) - lu(avant)) / (apres.t - avant.t)
    }
    const h = b.t - a.t
    const u = Math.min(1, Math.max(0, (t - a.t) / h))
    const [u2, u3] = [u * u, u * u * u]
    return lu(a) * (2 * u3 - 3 * u2 + 1) + pente(i) * h * (u3 - 2 * u2 + u) + lu(b) * (3 * u2 - 2 * u3) + pente(i + 1) * h * (u3 - u2)
  }
  return {
    t, tour: de((c) => c.tour), buste: de((c) => c.buste), tete: de((c) => c.tete), epaule: de((c) => c.epaule),
    cuisse: [de((c) => c.cuisse[0]), de((c) => c.cuisse[1])], genou: [de((c) => c.genou[0]), de((c) => c.genou[1])],
    bras: de((c) => c.bras), coude: de((c) => c.coude), ouvert: de((c) => c.ouvert),
  }
}
