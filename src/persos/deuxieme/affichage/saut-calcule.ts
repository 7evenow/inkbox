import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { palier, Ressort } from '../../../commun/maths'

/**
 * Sa montée, son sommet et sa chute, calculés : aucune animation entre son départ et sa réception. Sa vitesse verticale dit à chaque instant combien il y a
 * de chaque pose ci-dessous, et `corps-en-l-air.ts` y ajoute l'air, sa foulée et ses balancements.
 * Et son coup de pied au sol, quand elle quitte d'un saut chargé son vol au ras du sol.
 */

/** Où va chaque os, vu d'elle : vers le dehors, vers le haut, vers l'avant. */
type Sens = readonly [dehors: number, haut: number, avant: number]
interface Jambe { readonly cuisse: Sens; readonly mollet: Sens; readonly pied: Sens }
interface Pose {
  readonly dos: Sens
  readonly tete: Sens
  readonly bras: Sens
  readonly avantbras: Sens
  readonly devant: Jambe
  readonly derriere: Jambe
}

const POSES = {
  /** Elle quitte le sol : un genou monte, l'autre jambe finit de pousser. */
  montee: {
    dos: [0, 1, 0.06], tete: [0, 1, 0], bras: [0.5, -0.85, 0.05], avantbras: [0.34, -0.6, 0.72],
    devant: { cuisse: [0.14, -0.74, 0.66], mollet: [0.04, -0.86, -0.5], pied: [0.04, -0.9, 0.44] },
    derriere: { cuisse: [0.14, -0.98, 0.04], mollet: [0.07, -0.93, -0.36], pied: [0.04, -0.97, 0.22] },
  },
  /** Une explosion l'envoie vers le ciel : tout s'allonge, les bras restent en arrière. */
  fusee: {
    dos: [0, 1, 0.04], tete: [0, 1, -0.1], bras: [0.46, -0.84, -0.3], avantbras: [0.3, -0.93, -0.12],
    devant: { cuisse: [0.12, -0.9, 0.42], mollet: [0.03, -0.88, -0.48], pied: [0.03, -0.97, 0.22] },
    derriere: { cuisse: [0.1, -0.99, -0.1], mollet: [0.05, -0.96, -0.27], pied: [0.03, -0.99, 0.1] },
  },
  /** Tout en haut, elle ne pèse plus rien : ses genoux remontent, ses bras flottent. */
  sommet: {
    dos: [0, 0.99, 0.13], tete: [0, 0.99, 0.1], bras: [0.8, -0.56, 0.14], avantbras: [0.82, -0.28, 0.46],
    devant: { cuisse: [0.2, -0.56, 0.8], mollet: [0.03, -0.78, -0.62], pied: [0.05, -0.86, 0.5] },
    derriere: { cuisse: [0.22, -0.84, 0.48], mollet: [0.05, -0.66, -0.75], pied: [0.05, -0.95, 0.3] },
  },
  /** Elle tombe : ses jambes redescendent vers le sol, à peine pliées. */
  chute: {
    dos: [0, 0.99, 0.08], tete: [0, 0.99, 0.13], bras: [0.8, -0.58, 0.08], avantbras: [0.86, -0.1, 0.42],
    devant: { cuisse: [0.24, -0.8, 0.55], mollet: [0.09, -0.86, -0.5], pied: [0.05, -0.88, 0.46] },
    derriere: { cuisse: [0.27, -0.94, 0.22], mollet: [0.12, -0.95, -0.28], pied: [0.1, -0.91, 0.4] },
  },
  /** Le coup de pied : la jambe de derrière se plante toute droite, l'autre genou monte. */
  frappe: {
    dos: [0, 0.97, 0.24], tete: [0, 1, 0.05], bras: [0.5, -0.6, -0.62], avantbras: [0.4, -0.7, -0.55],
    devant: { cuisse: [0.12, -0.3, 0.95], mollet: [0.04, -0.9, -0.43], pied: [0.03, -0.75, 0.66] },
    derriere: { cuisse: [0.07, -1, 0.06], mollet: [0.03, -1, -0.04], pied: [0, -0.5, 0.86] },
  },
} as const satisfies Record<string, Pose>
type Nom = keyof typeof POSES
const NOMS = Object.keys(POSES) as Nom[]

/** Ses deux bras ne font jamais la même chose : celui du côté de la jambe de devant reste plus bas et plus en arrière. */
const DECALE = { bras: [-0.04, 0, -0.22], avantbras: [-0.16, -0.12, -0.12] } as const
/** Elle monte ou tombe tout à fait à partir de cette part de la vitesse d'un saut ordinaire. Et une explosion l'allonge entre ces deux vitesses, en m/s. */
const [PLEINE, ALLONGE] = [0.85, [8, 20]] as const
/** La vivacité de ses poses, celle avec laquelle le calcul prend la main, et la rend. */
const [VIENT, PREND, REND] = [15, 26, 34]
/** Ce que son avant-bras tourne pour placer sa paume ; son poignet tourne le reste. */
const PAR_L_AVANT_BRAS = 0.6
/** Et celle de ses bras après le coup de pied. */
const SUIVENT = 16
/** Après le départ, le coup de pied reste entier ce temps-là, puis s'efface jusqu'à celui-ci, en secondes. */
const FRAPPE = [0.07, 0.3] as const

export class SautCalcule {
  private readonly parts = Object.fromEntries(NOMS.map((nom) => [nom, new Ressort()])) as Record<Nom, Ressort>
  private readonly part = new Ressort()
  /** De combien le coup de pied la descend vers le sol, en mètres. */
  private readonly descend = new Ressort()
  private readonly cheville: number
  private depuisLaFrappe = Infinity
  /** À quel point ses bras sont calculés avec le reste. */
  private readonly bras = new Ressort(1)
  /** Sa jambe gauche est devant : choisi en quittant le sol, et gardé jusqu'à la réception. */
  gaucheDevant = true

  private readonly sens = new THREE.Quaternion()
  private readonly vers = new THREE.Vector3()
  private readonly long = new THREE.Vector3()
  private readonly ici = new THREE.Vector3()
  private readonly pouce = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()

  /** À créer tant qu'elle est au repos. */
  constructor(private readonly perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    this.cheville = perso.os('piedG').getWorldPosition(this.ici).y
  }

  /** De 0 à 1 : à quel point sa pose est calculée. */
  get poids(): number {
    return Math.max(0, Math.min(1, this.part.valeur))
  }

  oublier(): void {
    for (const ressort of [...Object.values(this.parts), this.part, this.descend]) ressort.poser(0)
    this.depuisLaFrappe = Infinity
  }

  /** Elle quitte le sol sur son coup de pied. */
  decoller(): void {
    this.depuisLaFrappe = 0
  }

  /**
   * À appeler une fois la pose écrite. `but` : à quel point elle doit être calculée. `frappe` : où en est le coup de pied qu'elle donne encore au sol, de 0 à 1.
   * `ordinaire` : la vitesse où retombe un saut ordinaire, en m/s.
   */
  avancer(but: number, frappe: number, vy: number, ordinaire: number, gaucheDevant: boolean, auSol: boolean, dt: number): void {
    this.depuisLaFrappe += dt
    const avant = this.part.valeur
    const suite = auSol ? 0 : 1 - palier(...FRAPPE, this.depuisLaFrappe)
    const coup = Math.max(palier(0, 1, frappe), suite)
    // Le coup de pied claque : rien ne le retarde.
    if (coup > 0 && coup >= avant) this.part.poser(coup)
    else this.part.avancer(Math.max(but, suite), but > avant ? PREND : REND, dt)
    if (avant < 0.02) this.gaucheDevant = gaucheDevant

    const plein = ordinaire * PLEINE
    const fusee = palier(...ALLONGE, vy)
    const montee = palier(0, plein, vy)
    const chute = palier(0, plein, -vy)
    const buts: Record<Nom, number> = { fusee, montee: montee * (1 - fusee), chute, sommet: (1 - montee) * (1 - chute), frappe: 0 }
    for (const nom of NOMS) {
      const cible = nom === 'frappe' ? coup : buts[nom] * (1 - coup)
      if (avant < 0.02 || nom === 'frappe') this.parts[nom].poser(cible)
      else this.parts[nom].avancer(cible, VIENT, dt)
    }
    const { poids } = this
    if (poids < 0.005) {
      this.descend.poser(0)
      return
    }

    // Au ras du sol, ses bras restent ceux de son vol : ils la portent encore. Puis ils suivent, sans sauter.
    if (auSol && frappe > 0) this.bras.poser(0)
    else if (avant < 0.02) this.bras.poser(1)
    else this.bras.avancer(1, SUIVENT, dt)

    const { perso } = this
    perso.place.updateMatrixWorld(true)
    perso.modele.getWorldQuaternion(this.sens)
    this.porter('dos', 'torse', 1, (pose) => pose.dos)
    this.porter('torse', 'tete', 1, (pose) => pose.tete)
    for (const [c, signe] of [['G', 1], ['D', -1]] as const) {
      const suit = (c === 'G') === this.gaucheDevant
      const jambe = (pose: Pose): Jambe => (suit ? pose.devant : pose.derriere)
      this.porter(`bras${c}`, `avantbras${c}`, signe, (pose) => pose.bras, suit ? DECALE.bras : undefined, this.bras.valeur)
      this.porter(`avantbras${c}`, `main${c}`, signe, (pose) => pose.avantbras, suit ? DECALE.avantbras : undefined, this.bras.valeur)
      this.porter(`cuisse${c}`, `mollet${c}`, signe, (pose) => jambe(pose).cuisse)
      this.porter(`mollet${c}`, `pied${c}`, signe, (pose) => jambe(pose).mollet)
      this.porter(`pied${c}`, `pointe${c}`, signe, (pose) => jambe(pose).pied)
    }
    // Son pied touche vraiment le sol : tout son corps descend avec lui.
    if (auSol && frappe > 0) {
      const pied = perso.os(`pied${this.gaucheDevant ? 'D' : 'G'}`)
      const haut = this.ici.setFromMatrixPosition(pied.matrixWorld).y - perso.place.position.y - this.cheville
      this.descend.poser(Math.max(0, haut) * frappe)
    } else this.descend.avancer(0, PREND, dt)
    if (this.descend.valeur > 1e-3) {
      const bassin = perso.os('bassin')
      const porteur = bassin.parent!
      const point = this.ici.setFromMatrixPosition(bassin.matrixWorld)
      point.y -= this.descend.valeur
      bassin.position.copy(porteur.worldToLocal(point))
      bassin.updateMatrixWorld(true)
    }
  }

  /**
   * Ses bras ouverts, ses paumes regardent le sol et devant elle, jamais le ciel : ses pouces restent vers l'avant. À appeler une fois ses bras placés.
   * Son avant-bras en fait une part, son poignet le reste.
   */
  paumes(): void {
    const dose = this.poids * Math.max(0, this.bras.valeur) * Math.min(1, Math.max(0, this.parts.sommet.valeur) + Math.max(0, this.parts.chute.valeur))
    if (dose < 0.01) return
    this.perso.modele.getWorldQuaternion(this.sens)
    for (const c of ['G', 'D'] as const) {
      const main = this.perso.os(`main${c}`)
      const la = this.ici.setFromMatrixPosition(main.matrixWorld)
      const axe = this.long.copy(la).sub(this.vers.setFromMatrixPosition(this.perso.os(`avantbras${c}`).matrixWorld)).normalize()
      const pouce = this.pouce.setFromMatrixPosition(this.perso.os(`pouce2${c}`).matrixWorld).sub(la).projectOnPlane(axe)
      const but = this.vers.set(0, 0.2, 1).applyQuaternion(this.sens).projectOnPlane(axe)
      if (pouce.lengthSq() < 1e-8 || but.lengthSq() < 0.02) continue
      const angle = pouce.angleTo(but) * Math.sign(this.ici.crossVectors(pouce, but).dot(axe)) * dose
      tourner(this.perso.os(`avantbras${c}`), this.rotation.setFromAxisAngle(axe, angle * PAR_L_AVANT_BRAS))
      tourner(main, this.rotation.setFromAxisAngle(axe, angle * (1 - PAR_L_AVANT_BRAS)))
    }
  }

  /** Tourne cet os, qui va jusqu'au suivant, vers là où ses poses le veulent, à leur dose. */
  private porter(nom: string, suivant: string, signe: number, lire: (pose: Pose) => Sens, [x, y, z]: Sens = [0, 0, 0], dose = 1): void {
    const vers = this.vers.set(x * signe, y, z)
    for (const une of NOMS) {
      const part = Math.max(0, this.parts[une].valeur)
      if (part === 0) continue
      const [dehors, haut, avant] = lire(POSES[une])
      vers.x += dehors * signe * part
      vers.y += haut * part
      vers.z += avant * part
    }
    if (vers.lengthSq() < 1e-6) return
    vers.normalize().applyQuaternion(this.sens)
    const os = this.perso.os(nom)
    const long = this.long.setFromMatrixPosition(this.perso.os(suivant).matrixWorld).sub(this.ici.setFromMatrixPosition(os.matrixWorld)).normalize()
    const angle = long.angleTo(vers) * this.poids * dose
    if (angle > 1e-4) tourner(os, this.rotation.setFromAxisAngle(this.ici.crossVectors(long, vers).normalize(), angle))
  }
}
