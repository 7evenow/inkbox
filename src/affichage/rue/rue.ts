import type * as THREE from 'three'
import { enRadians } from '../../commun/maths'
import type { Couleur } from '../../simulation/rue/feux'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import type { Mannequins } from '../mannequins'
import type { Moule } from '../moule'
import type { Phare } from '../nuit'
import type { Perso } from '../perso'
import type { Vue } from '../vue'
import { Incidents } from './incidents'
import { Mats } from './coins'
import { Passants } from './passants'
import { carrosser, Voitures } from './voitures'

const COULEURS = ['vert', 'orange', 'rouge'] as const satisfies readonly Couleur[]
const NEONS = { vert: 'neonVert', orange: 'neonJaune', rouge: 'neonRouge' } as const
/** Le devant du boîtier, depuis son poteau, en mètres. */
const DEVANT = 0.24
const NUMERO = 32_000
/** Plus loin, l'ampoule d'un feu ne se voit plus. En mètres. */
const FEUX_VUS = 110

/** Ce qui vit dans les rues, à l'image : ses voitures, ses passants, et les ampoules de ses feux. */
export class RueAnimee {
  private readonly voitures: Voitures
  private readonly passants: Passants
  private readonly incidents: Incidents
  private readonly mats: Mats
  /** Là où on a besoin de lui, un signe rouge qui se voit de loin. */
  private readonly alerte: readonly THREE.Object3D[]
  private temps = 0
  private readonly ampoules: { noeud: number; axe: 'x' | 'z'; couleur: Couleur; objets: readonly THREE.Object3D[] }[]

  constructor(
    loge: Loge,
    { pnj, chat }: { pnj: Moule; chat: Moule },
    private readonly rue: Rue,
  ) {
    const { feux, ampoules } = rue.lieu
    this.voitures = new Voitures(loge, rue.voitures.toutes.length)
    this.passants = new Passants(loge, pnj, rue.passants.tous)
    this.incidents = new Incidents(loge, chat)
    this.mats = new Mats(loge, rue.coins)
    this.alerte = loge.porter(carrosser(({ bloc }) => {
      bloc('neonRouge', [0, 0.62, 0], [0.2, 0.62, 0.2])
      bloc('neonRouge', [0, 0.1, 0], [0.2, 0.2, 0.2])
    }, NUMERO + 60)).slice(0, 2)
    this.ampoules = [...new Set(feux.map(({ noeud }) => noeud))].flatMap((noeud) =>
      (['x', 'z'] as const).flatMap((axe) =>
        COULEURS.flatMap((couleur, n) => {
          const siens = feux.filter((feu) => feu.noeud === noeud && feu.axe === axe)
          if (siens.length === 0) return []
          const forme = carrosser(({ bloc }) => {
            for (const { x, z, cap } of siens) {
              const [sin, cos] = [Math.sin(enRadians(cap)), Math.cos(enRadians(cap))]
              const plat = 0.06 + 0.2 * Math.abs(cos)
              bloc(NEONS[couleur], [x + sin * DEVANT, ampoules[n]!, z + cos * DEVANT], [plat, 0.26, 0.32 - plat])
            }
          }, NUMERO + ((axe === 'x' ? 0 : 3) + n) * 4)
          return { noeud, axe, couleur, objets: loge.porter(forme).slice(0, 2) }
        }),
      ),
    )
  }

  get phares(): readonly Phare[] {
    return this.voitures.phares
  }

  /** `lui` : le corps du perso. Tout le monde a déjà sa pose. */
  avancer(vue: Vue, lui: Perso, mannequins: Mannequins, oeil: THREE.Vector3, part: number, dt: number): void {
    const { rue } = this
    this.voitures.placer(rue, oeil, part, dt)
    this.passants.avancer(rue, vue, oeil, part, dt)
    this.incidents.placer(rue, vue, { lui, voyou: (n) => mannequins.corpsDe(n), passant: (passant) => this.passants.corpsDe(rue.passants.tous, passant) }, dt)
    this.mats.placer(rue, oeil, dt)
    const repere = rue.hasards.enCours?.repere ?? null
    this.temps += dt
    for (const objet of this.alerte) {
      objet.visible = repere !== null
      if (!repere) continue
      objet.position.set(repere.x, repere.y + (repere === rue.chat.chat ? 1 : 2.5) + Math.abs(Math.sin(this.temps * 4)) * 0.18, repere.z)
      objet.rotation.y = Math.atan2(oeil.x - repere.x, oeil.z - repere.z)
      objet.updateMatrixWorld()
    }
    for (const { noeud, axe, couleur, objets } of this.ampoules) {
      const { x, z } = rue.lieu.noeuds[noeud]!
      const visible = rue.eveillee && Math.hypot(x - oeil.x, z - oeil.z) < FEUX_VUS && rue.feux[noeud]!.couleur(axe) === couleur
      for (const objet of objets) objet.visible = visible
    }
  }
}
