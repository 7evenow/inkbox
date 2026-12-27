import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { angleCourt, melanger, palier } from '../../../commun/maths'
import { type Ruban, Trainee } from './trainee'
import type { VueDuDeuxieme } from './vue'

/** Un ruban au bout de ses mains, l'autre à ses épaules : à quelle distance du milieu de son corps, et à quelle hauteur, en mètres. */
const RUBANS: readonly (Ruban & { readonly loin: number; readonly haut: number })[] = [
  { loin: 1.05, haut: 0.62, large: 0.2, reste: 0.3 },
  { loin: 0.5, haut: 0.95, large: 0.09, reste: 0.24 },
]
/** Un point tous les tant de tours : ils restent ronds, même à peu d'images par seconde. */
const FINESSE = 0.03
/** Ils s'ouvrent à mesure qu'il va plus vite, entre ces deux moments après qu'elle l'a soulevé, en secondes. */
const S_OUVRENT = [0.14, 0.42] as const

/** Elle le fait tourner à bout de bras : le bout de son corps à lui laisse un cercle de lumière tout autour d'elle. */
export class Fronde {
  private readonly rubans: readonly Trainee[]
  /** Où il en était à l'image d'avant : son angle autour d'elle, à quelle distance, et sa hauteur. Null : elle ne le tenait pas. */
  private etait: { angle: number; loin: number; y: number } | null = null
  private depuis = 0

  constructor(loge: Loge) {
    this.rubans = RUBANS.map(() => new Trainee(loge, 80))
  }

  oublier(): void {
    this.etait = null
    for (const ruban of this.rubans) ruban.oublier()
  }

  avancer({ x, z, scene, mannequins, victime }: VueDuDeuxieme, dt: number): void {
    const tenu = scene?.fronde ? mannequins[victime] : undefined
    const ici = tenu && { angle: Math.atan2(tenu.x - x, tenu.z - z), loin: Math.hypot(tenu.x - x, tenu.z - z), y: tenu.y }
    const avant = this.etait ?? ici
    const tours = ici && avant ? angleCourt(ici.angle - avant.angle) / (2 * Math.PI) : 0
    this.depuis = ici ? this.depuis + dt : 0
    const pas = Math.max(1, Math.ceil(Math.abs(tours) / FINESSE))
    for (let i = 1; i <= pas; i++) {
      this.rubans.forEach((ruban, n) => {
        const { loin, haut, ...allure } = RUBANS[n]!
        if (ici && avant) {
          const angle = avant.angle + (tours * 2 * Math.PI * i) / pas
          const rayon = melanger(avant.loin, ici.loin, i / pas) + loin
          OU.set(x + Math.sin(angle) * rayon, melanger(avant.y, ici.y, i / pas) + haut, z + Math.cos(angle) * rayon)
        }
        ruban.avancer(OU, palier(...S_OUVRENT, this.depuis), dt / pas, allure)
      })
    }
    this.etait = ici ?? null
  }
}

const OU = new THREE.Vector3()
