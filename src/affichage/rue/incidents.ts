import type * as THREE from 'three'
import { angleCourt } from '../../commun/maths'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import type { Vue } from '../vue'
import { carrosser } from './voitures'

const NUMERO = 32_100

/** L'alarme clignote à ce rythme, en éclats par seconde. */
const CLIGNOTE = 2.2
/** Les éclats de verre restés dans le cadre : de quel bord ils partent, où, et leur taille. En mètres. */
const ECLATS: readonly (readonly [x: number, y: number, large: number, haut: number])[] = [
  [-0.7, 0.62, 0.42, 1.15], [-0.42, 0.62, 0.4, 0.42], [-0.08, 0.62, 0.36, 0.24], [0.28, 0.62, 0.46, 0.5], [0.66, 0.62, 0.46, 0.86],
  [-0.66, 2.9, 0.5, -0.92], [-0.28, 2.9, 0.42, -0.4], [0.1, 2.9, 0.44, -0.66], [0.44, 2.9, 0.36, -0.34], [0.72, 2.9, 0.36, -1.2],
]

/** Ce qu'on vole et ce qu'on cherche : un sac, un chat roux, et le butin d'un braquage devant sa vitrine cassée. */
export class Incidents {
  private readonly sac: readonly THREE.Object3D[]
  private readonly chat: readonly THREE.Object3D[]
  private readonly butin: readonly THREE.Object3D[]
  /** Un trou de chaque côté du montant de la vitrine. */
  private readonly trous: readonly (readonly THREE.Object3D[])[]
  private readonly boitier: readonly THREE.Object3D[]
  private readonly alarme: readonly THREE.Object3D[]
  private temps = 0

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
    this.butin = loge.porter(carrosser(({ bloc, boule }) => {
      // Un gros sac de sport, plein à craquer.
      boule('violet', [0, 0.2, 0], [0.36, 0.21, 0.2])
      for (const cote of [-1, 1]) bloc('encre', [cote * 0.16, 0.2, 0], [0.045, 0.43, 0.42])
      bloc('jaune', [0, 0.4, 0], [0.4, 0.035, 0.05])
      boule('jaune', [0.1, 0.4, 0.05], [0.09, 0.07, 0.07])
      boule('corail', [-0.09, 0.4, -0.03], [0.08, 0.08, 0.07])
    }, NUMERO + 40))
    this.trous = [0, 1].map((n) => loge.porter(carrosser(({ bloc, pointe }) => {
      bloc('encre', [0, 1.76, 0.1], [1.62, 2.3, 0.02])
      for (const [x, y, large, haut] of ECLATS) pointe('verre', [n ? x : -x, y, 0.13], large, haut)
      for (const [x, z, taille] of [[-0.5, 0.5, 0.16], [-0.1, 0.9, 0.1], [0.3, 0.6, 0.2], [0.62, 1.1, 0.12], [0.05, 0.42, 0.13], [-0.7, 1.2, 0.09]] as const) bloc('verre', [n ? x : -x, 0.015, z], [taille, 0.02, taille * 0.7])
    }, NUMERO + 60 + n * 40)))
    this.boitier = loge.porter(carrosser(({ bloc }) => bloc('metal', [0, 0, 0.08], [0.34, 0.44, 0.16]), NUMERO + 150))
    this.alarme = loge.porter(carrosser(({ boule }) => boule('neonRouge', [0, 0.02, 0.18], [0.13, 0.15, 0.1]), NUMERO + 154))
  }

  placer({ vol, chat, braquage, eveillee }: Rue, vue: Vue, part: number, dt: number): void {
    this.braquer(braquage, eveillee, vue, dt)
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

  private braquer({ boutique, butin, sac, alarme, commercant }: Rue['braquage'], eveillee: boolean, { mannequins }: Vue, dt: number): void {
    this.temps += dt
    const la = eveillee && boutique !== null
    const { x, z, cap, large } = boutique ?? { x: 0, z: 0, cap: 0, large: 0 }
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    const bas = commercant.y
    this.trous.forEach((trou, n) => {
      const cote = ((n ? 1 : -1) * large) / 4
      poser(trou, la, x + cos * cote, bas, z - sin * cote, cap)
    })
    const bord = large / 2 + 0.65
    poser(this.boitier, la, x + cos * bord, bas + 2.7, z - sin * bord, cap)
    poser(this.alarme, la && alarme && (this.temps * CLIGNOTE) % 1 < 0.55, x + cos * bord, bas + 2.7, z - sin * bord, cap)

    // Par terre entre eux tant qu'ils le remplissent, puis en travers de son dos.
    const porteur = sac.porteur && mannequins[sac.numero]!
    const present = la && butin !== 'rien' && butin !== 'perdu'
    if (!porteur) poser(this.butin, present, sac.x, sac.y, sac.z, cap)
    else if (porteur.humeur === 'vide') poser(this.butin, present, porteur.x + Math.cos(porteur.cap) * 0.42 + Math.sin(porteur.cap) * 0.1, porteur.y, porteur.z - Math.sin(porteur.cap) * 0.42 + Math.cos(porteur.cap) * 0.1, porteur.cap + 1.4)
    else {
      poser(this.butin, present, porteur.x - Math.sin(porteur.cap) * 0.32, porteur.y + 0.95, porteur.z - Math.cos(porteur.cap) * 0.32, porteur.cap)
    }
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
