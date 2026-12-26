import type * as THREE from 'three'
import { DEMI_RAME, HAUTEURS, type Metro, PORTES, RAME, type Rame, VOITURES } from '../simulation/metro'
import type { Loge } from './loge'
import type { Phare } from './nuit'
import { carrosser } from './rue/voitures'

const NUMERO = 32_300
/** On ne les voit que d'en bas, ou du haut d'un escalier. En mètres. */
const [LOIN, PROFOND] = [130, 6]

interface Dessin {
  readonly rame: Rame
  /** La caisse, puis les battants des portes : une moitié part de chaque côté. */
  readonly caisse: readonly THREE.Object3D[]
  readonly battants: readonly { objets: readonly THREE.Object3D[]; sens: number }[]
  readonly phare: Phare
}

/** Les rames du métro à l'image. */
export class Rames {
  private readonly dessins: Dessin[]

  constructor(loge: Loge, private readonly metro: Metro) {
    this.dessins = metro.rames.map((rame, n) => ({
      rame,
      caisse: loge.porter(batir(rame.quai, NUMERO + n * 250)),
      battants: [-1, 1].map((sens) => ({ sens, objets: loge.porter(battre(rame.quai, sens, NUMERO + 200 + n * 250 + (sens + 1) * 10)) })),
      phare: { x: rame.x, y: metro.ligne.bas + 1.3, z: 0, cap: rame.sens > 0 ? 0 : Math.PI, allume: false },
    }))
  }

  get phares(): readonly Phare[] {
    return this.dessins.map(({ phare }) => phare)
  }

  placer(oeil: THREE.Vector3, part: number): void {
    const { bas } = this.metro.ligne
    for (const { rame, caisse, battants, phare } of this.dessins) {
      const z = rame.avant + (rame.z - rame.avant) * part
      const visible = rame.presente && oeil.y < PROFOND && Math.hypot(oeil.x - rame.x, Math.max(0, Math.abs(oeil.z - z) - DEMI_RAME)) < LOIN
      phare.allume = visible
      phare.z = z + rame.sens * (DEMI_RAME + 0.3)
      const poser = (objets: readonly THREE.Object3D[], decalage: number) => {
        for (const objet of objets) {
          objet.visible = visible
          if (!visible) continue
          objet.position.set(rame.x, bas, z + decalage)
          objet.updateMatrixWorld()
        }
      }
      poser(caisse, 0)
      for (const { objets, sens } of battants) poser(objets, sens * rame.portes * (PORTES.large / 2 - 0.08))
    }
  }
}

/** Ses trois voitures d'un seul tenant : caisse, bandes de néon, fenêtres, banquettes et barres. */
function batir(quai: 1 | -1, premier: number): THREE.BufferGeometry {
  const { long, large } = RAME
  const { dessous, plancher, plafond, toit } = HAUTEURS
  const demi = PORTES.large / 2
  return carrosser(({ bloc }) => {
    for (const milieu of VOITURES) {
      const plein = (matiere: Parameters<typeof bloc>[0], dx: number, y1: number, y2: number, dz: number, l: number, p: number) => bloc(matiere, [dx, (y1 + y2) / 2, milieu + dz], [l, y2 - y1, p])
      plein('encre', 0, 0.2, dessous, 0, large - 0.7, long - 1.6)
      plein('metal', 0, dessous, plancher, 0, large, long)
      plein('grisAuto', 0, plafond, toit, 0, large, long)
      plein('neonBlanc', 0, plafond - 0.05, plafond, 0, 0.5, long - 1)
      // Un côté plein, l'autre percé de portes : des panneaux en bas, des vitres au milieu.
      for (const cote of [1, -1]) {
        const x = (cote * (large - 0.14)) / 2
        const [p1, p2] = PORTES.places as [number, number]
        const pans = cote === quai ? [[-long / 2, p1 - demi], [p1 + demi, p2 - demi], [p2 + demi, long / 2]] : [[-long / 2, long / 2]]
        for (const [de, a] of pans as [number, number][]) {
          const [place, taille] = [(de + a) / 2, a - de]
          plein('grisAuto', x, plancher, plancher + 0.85, place, 0.14, taille)
          plein('corail', x, plancher + 0.85, plancher + 1.02, place, 0.17, taille)
          plein('grisAuto', x, plafond - 0.36, plafond, place, 0.14, taille)
          const montants = Math.max(1, Math.round(taille / 2.2))
          for (let i = 0; i <= montants; i++) plein('grisAuto', x, plancher + 1.02, plafond - 0.36, de + 0.07 + (i / montants) * (taille - 0.14), 0.14, 0.14)
          if (taille > 2.4) plein('violet', x - cote * 0.34, plancher, plancher + 0.45, place, 0.5, taille - 0.5)
        }
      }
      for (const bout of [-1, 1]) for (const cote of [-1, 1]) plein('grisAuto', (cote * (large - 0.7)) / 2, plancher, plafond, bout * (long / 2 - 0.07), 0.7, 0.14)
      // Les barres sont du côté fermé : au milieu, elles cacheraient le perso.
      for (const place of PORTES.places) for (const d of [-1.5, 1.5]) plein('jaune', -quai * 0.72, plancher, plafond, place + d, 0.05, 0.05)
    }
    // Les deux faces : un pare-brise, des feux blancs devant, rouges derrière.
    for (const bout of [-1, 1]) {
      const z = bout * DEMI_RAME
      bloc('corail', [0, plancher + 0.35, z + bout * 0.05], [large, 0.8, 0.12])
      bloc('vitreAuto', [0, plancher + 1.5, z + bout * 0.03], [1.3, 1.3, 0.06])
      for (const cote of [-1, 1]) bloc('neonBlanc', [cote * 0.95, plancher + 0.3, z + bout * 0.12], [0.3, 0.18, 0.06])
    }
  }, premier)
}

/** Les battants de toutes ses portes, d'un même côté. */
function battre(quai: 1 | -1, sens: number, premier: number): THREE.BufferGeometry {
  const { large } = RAME
  const { plancher, plafond } = HAUTEURS
  const moitie = PORTES.large / 2
  return carrosser(({ bloc }) => {
    for (const milieu of VOITURES) for (const place of PORTES.places) {
      const [x, z] = [quai * (large / 2 - 0.02), milieu + place + (sens * moitie) / 2]
      bloc('mur', [x, plancher + 0.5, z], [0.07, 1, moitie])
      bloc('mur', [x, plafond - 0.2, z], [0.07, 0.4, moitie])
      for (const bord of [-1, 1]) bloc('mur', [x, (plancher + plafond) / 2, z + bord * (moitie / 2 - 0.08)], [0.07, plafond - plancher, 0.16])
    }
  }, premier)
}
