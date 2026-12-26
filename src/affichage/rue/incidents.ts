import type * as THREE from 'three'
import type { EtatDeMannequin } from '../../simulation/adversaires/mannequin'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import type { Moule } from '../moule'
import type { Vue } from '../vue'
import { Chat } from './chat'
import { carrosser } from './voitures'

const NUMERO = 32_100
/** Par terre. */
const COUCHE: readonly EtatDeMannequin[] = ['fauché', 'plaqué', 'écrasé', 'défait']

/** L'alarme clignote à ce rythme, en éclats par seconde. */
const CLIGNOTE = 2.2
/** Les éclats de verre restés dans le cadre : de quel bord ils partent, où, et leur taille. En mètres. */
const ECLATS: readonly (readonly [x: number, y: number, large: number, haut: number])[] = [
  [-0.7, 0.62, 0.42, 1.15], [-0.42, 0.62, 0.4, 0.42], [-0.08, 0.62, 0.36, 0.24], [0.28, 0.62, 0.46, 0.5], [0.66, 0.62, 0.46, 0.86],
  [-0.66, 2.9, 0.5, -0.92], [-0.28, 2.9, 0.42, -0.4], [0.1, 2.9, 0.44, -0.66], [0.44, 2.9, 0.36, -0.34], [0.72, 2.9, 0.36, -1.2],
]

/** Ce qu'on vole et ce qu'on cherche : un sac, un chat, et le butin d'un braquage devant sa vitrine cassée. */
export class Incidents {
  private readonly sac: readonly THREE.Object3D[]
  private readonly chat: Chat
  private readonly butin: readonly THREE.Object3D[]
  /** Un trou de chaque côté du montant de la vitrine. */
  private readonly trous: readonly (readonly THREE.Object3D[])[]
  private readonly boitier: readonly THREE.Object3D[]
  private readonly alarme: readonly THREE.Object3D[]
  private temps = 0

  constructor(loge: Loge, chat: Moule) {
    this.sac = loge.porter(carrosser(({ bloc }) => {
      bloc('jaune', [0, 0, 0], [0.16, 0.26, 0.36])
      bloc('encre', [0, 0.05, 0], [0.18, 0.05, 0.37])
      bloc('jaune', [0, 0.19, 0], [0.04, 0.14, 0.18])
    }, NUMERO))
    this.chat = new Chat(loge, chat)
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

  placer({ vol, chat, braquage, eveillee }: Rue, vue: Vue, dt: number): void {
    this.braquer(braquage, eveillee, vue, dt)
    this.voler(vol, eveillee, vue)

    this.chat.avancer(chat, eveillee, vue, dt)
  }

  private voler({ avec, sac, victime }: Rue['vol'], eveillee: boolean, vue: Vue): void {
    const la = eveillee && victime !== null
    const voleur = vue.mannequins[sac.numero]
    if (avec === 'personne') poser(this.sac, la, sac.x, sac.y + 0.13, sac.z, 0.7)
    // Le voleur le serre sous son bras gauche. Renversé, il ne le lâche pas.
    else if (avec === 'voleur' && voleur) aCote(this.sac, la, voleur, voleur.auSol && COUCHE.includes(voleur.etat) ? 0.2 : 0.95, 0.3, 0)
    // En bandoulière, contre sa hanche. Puis dans les bras de celui à qui il est.
    else if (avec === 'lui') aCote(this.sac, la, vue, 0.92 - vue.bas * 0.4, 0.25, -0.16)
    else if (victime) aCote(this.sac, la, victime, 1, 0, 0.3)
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

/** Porté par quelqu'un : à cette hauteur, et à cette distance à sa gauche et devant lui. */
function aCote(objets: readonly THREE.Object3D[], visible: boolean, { x, y, z, cap }: { x: number; y: number; z: number; cap: number }, haut: number, gauche: number, devant: number): void {
  const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
  poser(objets, visible, x + cos * gauche + sin * devant, y + haut, z - sin * gauche + cos * devant, cap)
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
