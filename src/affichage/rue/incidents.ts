import type * as THREE from 'three'
import { angleCourt } from '../../commun/maths'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import type { Vue } from '../vue'
import { carrosser } from './voitures'

const NUMERO = 32_100

/** Ce qu'on vole et ce qu'on cherche : un sac, et un chat roux. */
export class Incidents {
  private readonly sac: readonly THREE.Object3D[]
  private readonly chat: readonly THREE.Object3D[]

  constructor(loge: Loge) {
    this.sac = loge.porter(carrosser(({ bloc }) => {
      bloc('jaune', [0, 0, 0], [0.16, 0.26, 0.36])
      bloc('encre', [0, 0.05, 0], [0.18, 0.05, 0.37])
      bloc('jaune', [0, 0.19, 0], [0.04, 0.14, 0.18])
    }, NUMERO))
    this.chat = loge.porter(carrosser(({ boule }) => {
      // Assis, la queue dressée.
      boule('corail', [0, 0.15, -0.06], [0.12, 0.15, 0.16])
      boule('corail', [0, 0.24, 0.02], [0.095, 0.15, 0.1], true)
      boule('mur', [0, 0.2, 0.09], [0.06, 0.1, 0.05])
      boule('corail', [0, 0.42, 0.06], [0.125, 0.105, 0.11])
      for (const cote of [-1, 1]) boule('corail', [cote * 0.075, 0.51, 0.05], [0.035, 0.07, 0.025], true)
      boule('mur', [0, 0.385, 0.145], [0.055, 0.035, 0.035])
      for (const cote of [-1, 1]) {
        boule('neonVert', [cote * 0.048, 0.435, 0.15], [0.02, 0.026, 0.016])
        boule('mur', [cote * 0.05, 0.03, 0.12], [0.035, 0.03, 0.05])
      }
      boule('corail', [0.02, 0.2, -0.24], [0.028, 0.16, 0.03])
      boule('corail', [0.05, 0.38, -0.25], [0.028, 0.08, 0.03], true)
    }, NUMERO + 10))
  }

  placer({ vol, chat, eveillee }: Rue, vue: Vue, part: number): void {
    const { voleur: { x, y, z, cap, avant } } = vol
    const cours = avant.cap + angleCourt(cap - avant.cap) * part
    const [vx, vz] = [avant.x + (x - avant.x) * part, avant.z + (z - avant.z) * part]
    // Le voleur le serre sous son bras.
    poser(this.sac, eveillee && vol.aLeSac, vx - Math.cos(cours) * 0.3, y + 0.95, vz + Math.sin(cours) * 0.3, cours)

    const { victime, avec, chat: la } = chat
    const present = eveillee && victime !== null
    if (avec === 'personne') poser(this.chat, present, la.x, la.y, la.z, la.cap)
    // Sur son épaule, ou dans les bras de celui qui le cherchait.
    else if (avec === 'lui') poser(this.chat, present, vue.x + Math.cos(vue.cap) * 0.2, vue.y + 1.28 - vue.bas * 0.6, vue.z - Math.sin(vue.cap) * 0.2, vue.cap)
    else if (victime) poser(this.chat, present, victime.x + Math.sin(victime.cap) * 0.3, victime.y + 0.95, victime.z + Math.cos(victime.cap) * 0.3, victime.cap + 1.2)
  }
}

function poser(objets: readonly THREE.Object3D[], visible: boolean, x: number, y: number, z: number, cap: number): void {
  for (const objet of objets) {
    objet.visible = visible
    if (!visible) continue
    objet.position.set(x, y, z)
    objet.rotation.y = cap
    objet.updateMatrixWorld()
  }
}
