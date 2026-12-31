import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'

/**
 * Le buste vivant pendant qu'elle se déplace à pied : ce que les gestes ne disent pas, le jeu l'ajoute.
 * Un ressort suit la hauteur du bassin avec du retard : à chaque choc la poitrine plonge et les épaules restent un instant en haut,
 * à la poussée elle se redresse et se cambre. Les épaules suivent les bras avec un temps de retard, et le buste se tord avec elles.
 * Elle se penche aussi quand elle accélère, et se retient quand elle freine.
 */

/** Le ressort : ses battements par seconde et son amortissement. */
const [BATTEMENTS, AMORTI] = [3.6, 0.35]
/** Les degrés par mètre de retard, pour le pli du buste et la levée des épaules. */
const [PLI, EPAULES] = [165, 150]
/** La torsion : les degrés par mètre d'écart entre les deux mains (l'une devant, l'autre derrière), sa limite, et la vivacité avec laquelle elle suit. */
const [TORSION, TORDU, VIF] = [22, 7, 16]
/** La part de chaque os dans la torsion : le cou et la tête la rendent, elle regarde où elle va. */
const TOURS: Record<string, number> = { dos: 0.35, torse: 0.65, cou: -0.5, tete: -0.5, epauleG: 0.45, epauleD: 0.45 }
/** La part de chaque os dans le pli : la tête et le cou rendent une partie, pour que le regard reste devant. */
const PARTS: [string, number][] = [['dos', 0.45], ['torse', 0.65], ['cou', -0.5], ['tete', -0.55]]

const borner = (v: number, a: number) => Math.max(-a, Math.min(a, v))

export class Buste {
  private readonly mains: THREE.Object3D[]
  private tour = 0
  private readonly os: { nom: string; os: THREE.Object3D; part: number; cote: number; avant: THREE.Quaternion; ecrit: THREE.Quaternion }[]
  private readonly bassin: THREE.Object3D
  private haut = 0
  private elan = 0
  private vitesse = 0
  private allure = 0
  private force = 0
  private neuf = true
  private readonly place = new THREE.Vector3()
  private readonly sens = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()

  constructor(private readonly perso: Perso) {
    const un = (nom: string, part: number, cote: number) => ({ nom, os: perso.os(nom), part, cote, avant: perso.os(nom).quaternion.clone(), ecrit: perso.os(nom).quaternion.clone() })
    this.os = [...PARTS.map(([nom, part]) => un(nom, part, 0)), un('epauleG', 0, 1), un('epauleD', 0, -1)]
    this.bassin = perso.os('bassin')
    this.mains = [perso.os('mainG'), perso.os('mainD')]
  }

  /** Avant d'écrire les gestes : on retire ce qu'on avait ajouté, pour que rien ne s'accumule. */
  retirer(): void {
    for (const { os, avant, ecrit } of this.os) if (os.quaternion.equals(ecrit)) os.quaternion.copy(avant)
  }

  /** La pose écrite et le corps à sa place. `aPied` : elle se tient, marche ou court, au sol. */
  ajouter(aPied: boolean, vitesse: number, dt: number): void {
    for (const o of this.os) o.ecrit.copy(o.avant.copy(o.os.quaternion))
    if (dt <= 0) return
    const y = this.bassin.getWorldPosition(this.place).y - this.perso.place.position.y
    // Un saut de place (retour au départ, chute) n'est pas un choc.
    if (this.neuf || Math.abs(y - this.haut) > 0.25) [this.haut, this.elan, this.neuf, this.vitesse] = [y, 0, false, vitesse]
    const pas = Math.ceil(dt * 120)
    const w = 2 * Math.PI * BATTEMENTS
    for (let i = 0; i < pas; i++) {
      this.elan += (w * w * (y - this.haut) - 2 * AMORTI * w * this.elan) * (dt / pas)
      this.haut += this.elan * (dt / pas)
    }
    const suivre = (de: number, vers: number, vif: number) => de + (vers - de) * (1 - Math.exp(-vif * dt))
    this.allure = suivre(this.allure, borner((vitesse - this.vitesse) / dt, 20), 5)
    this.vitesse = vitesse
    this.force = suivre(this.force, aPied ? Math.min(1, vitesse / 5) : 0, 7)
    const retard = this.haut - y
    // De combien la main gauche est devant la droite, dans son repère à elle.
    const [g, d] = this.mains.map((m) => this.perso.place.worldToLocal(m.getWorldPosition(this.place)).z) as [number, number]
    this.tour = suivre(this.tour, borner((g - d) * TORSION, TORDU) * this.force, VIF)
    const pli = borner(retard * PLI, 9) * this.force
    const levee = borner(retard * EPAULES, 8) * this.force
    const elan = borner(this.allure * 0.7, 9) * (aPied ? 1 : 0)
    this.perso.place.getWorldQuaternion(this.sens)
    for (const o of this.os) {
      // Autour de son travers pour se plier (+ vers l'avant), autour de son avant pour lever une épaule.
      const degres = o.cote ? o.cote * levee : o.part * pli + (o.part > 0 ? o.part * elan : 0)
      this.pivoter(o.os, this.axe.set(o.cote ? 0 : 1, 0, o.cote ? 1 : 0), degres)
      // Debout, pour se tordre : la main gauche devant, l'épaule gauche avance (elle est du côté +x).
      this.pivoter(o.os, this.axe.set(0, 1, 0), -this.tour * TOURS[o.nom]!)
      o.ecrit.copy(o.os.quaternion)
    }
  }

  /** Tourne l'os autour d'un de ses axes à elle. */
  private pivoter(os: THREE.Object3D, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) < 0.01) return
    tourner(os, this.rotation.setFromAxisAngle(axe.applyQuaternion(this.sens), THREE.MathUtils.degToRad(degres)))
  }
}
