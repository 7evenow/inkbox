import type * as THREE from 'three'
import { SAC_A_MAIN, SAC_DE_SPORT, sacAMain, sacDeSport } from '../../objets/sacs'
import type { EtatDeMannequin } from '../../simulation/adversaires/mannequin'
import { DONNE } from '../../simulation/mouvements/donner'
import { RAMASSE } from '../../simulation/mouvements/ramasser'
import type { Passant } from '../../simulation/rue/passants'
import type { Rue } from '../../simulation/rue/rue'
import { Calque } from '../animations'
import { CUEILLI } from '../fardeau'
import type { Loge } from '../loge'
import type { Moule } from '../moule'
import type { Perso } from '../perso'
import type { Vue } from '../vue'
import { Chat } from './chat'
import { type Lieu, Sac } from './sac'
import { carrosser } from './voitures'

const NUMERO = 32_100
/** Il a encore les bras à lui : il serre ce qu'il a volé. */
const TIENT_ENCORE: readonly EtatDeMannequin[] = ['garde', 'encaisse', 'sonné', 'relève', 'fauché', 'projeté', 'écrasé', 'plaqué']
/** Les moments où le sac passe d'un endroit à l'autre, en secondes. Il le ramasse, puis il le rend. Celui à qui il est le serre contre lui, puis passe la sangle à son épaule. */
const [EN_MAIN, SUR_LUI, OTE, TENDU, SERRE, REPREND, REMET] = [RAMASSE.sac.saisit, 0.68, 0.16, 0.44, 1.24, 4.02, 4.2]
/** Il est là-dedans, à cette image : le perso, ceux de la bande, et les passants. Null : on ne le voit pas. */
export interface Monde {
  readonly lui: Perso
  readonly voyou: (n: number) => Perso
  readonly passant: (passant: Passant) => Perso | null
}

/** L'alarme clignote à ce rythme, en éclats par seconde. */
const CLIGNOTE = 2.2
/** Les éclats de verre restés dans le cadre : de quel bord ils partent, où, et leur taille. En mètres. */
const ECLATS: readonly (readonly [x: number, y: number, large: number, haut: number])[] = [
  [-0.7, 0.62, 0.42, 1.15], [-0.42, 0.62, 0.4, 0.42], [-0.08, 0.62, 0.36, 0.24], [0.28, 0.62, 0.46, 0.5], [0.66, 0.62, 0.46, 0.86],
  [-0.66, 2.9, 0.5, -0.92], [-0.28, 2.9, 0.42, -0.4], [0.1, 2.9, 0.44, -0.66], [0.44, 2.9, 0.36, -0.34], [0.72, 2.9, 0.36, -1.2],
]

/** Ce qu'on vole et ce qu'on cherche : un sac, un chat, et le butin d'un braquage devant sa vitrine cassée. */
export class Incidents {
  private readonly sac: Sac
  /** Le bras du voleur, serré sur ce qu'il a pris. */
  private serre: { readonly qui: Perso; readonly calque: Calque } | null = null
  private readonly chat: Chat
  private readonly butin: Sac
  /** Un trou de chaque côté du montant de la vitrine. */
  private readonly trous: readonly (readonly THREE.Object3D[])[]
  private readonly boitier: readonly THREE.Object3D[]
  private readonly alarme: readonly THREE.Object3D[]
  private temps = 0

  constructor(loge: Loge, chat: Moule) {
    this.sac = new Sac(loge, {
      forme: sacAMain(NUMERO),
      ...SAC_A_MAIN,
      sangle: { matiere: 'cuirSombre', numero: NUMERO + 38, large: 0.032 },
      porte: { os: 'bassin', haut: 0.93, vers: 2.2, roulis: 0.1 },
      couche: -1.36,
    })
    this.chat = new Chat(loge, chat)
    this.butin = new Sac(loge, {
      forme: sacDeSport(NUMERO + 200),
      ...SAC_DE_SPORT,
      sangle: { matiere: 'sangle', numero: NUMERO + 239, large: 0.045 },
      porte: { os: 'torse', haut: 1.12, vers: Math.PI, roulis: 0.42 },
      couche: 0,
    })
    this.trous = [0, 1].map((n) => loge.porter(carrosser(({ bloc, pointe }) => {
      bloc('encre', [0, 1.76, 0.1], [1.62, 2.3, 0.02])
      for (const [x, y, large, haut] of ECLATS) pointe('verre', [n ? x : -x, y, 0.13], large, haut)
      for (const [x, z, taille] of [[-0.5, 0.5, 0.16], [-0.1, 0.9, 0.1], [0.3, 0.6, 0.2], [0.62, 1.1, 0.12], [0.05, 0.42, 0.13], [-0.7, 1.2, 0.09]] as const) bloc('verre', [n ? x : -x, 0.015, z], [taille, 0.02, taille * 0.7])
    }, NUMERO + 60 + n * 40)))
    this.boitier = loge.porter(carrosser(({ bloc }) => bloc('metal', [0, 0, 0.08], [0.34, 0.44, 0.16]), NUMERO + 150))
    this.alarme = loge.porter(carrosser(({ boule }) => boule('neonRouge', [0, 0.02, 0.18], [0.13, 0.15, 0.1]), NUMERO + 154))
  }

  placer({ vol, chat, braquage, passants, eveillee }: Rue, vue: Vue, monde: Monde, dt: number): void {
    this.braquer(braquage, eveillee, vue, monde, dt)
    const [aLui, leChat] = (['sac', 'chat'] as const).map((quoi) => passants.tous.find(({ porte }) => porte === quoi) ?? null)
    this.voler(vol, eveillee, aLui!, vue, monde, dt)
    this.chat.avancer(chat, eveillee, leChat!, vue, monde, dt)
  }

  private voler({ avec, sac, victime, depuis, auPassage }: Rue['vol'], eveillee: boolean, aLui: Passant | null, vue: Vue, { lui, voyou, passant }: Monde, dt: number): void {
    const poser = (lieu: Lieu, qui: Perso | null, { x, y, z, cap }: { x: number; y: number; z: number; cap: number }) => (qui === null || qui.visible ? this.sac.poser({ lieu, qui, x, y, z, cap }, dt) : this.sac.cacher())
    if (!eveillee) return this.sac.cacher()
    // Rendu, il s'en va avec celui à qui il est.
    if (aLui) {
      const corps = passant(aLui)
      const temps = aLui.etat === 'reçoit' ? aLui.recu : Infinity
      return corps ? poser(temps < SERRE ? 'mains' : temps < REPREND ? 'poitrine' : temps < REMET ? 'main' : 'bandoulière', corps, aLui) : this.sac.cacher()
    }
    if (!victime) return this.sac.cacher()
    if (avec === 'voleur') {
      const [voleur, corps] = [vue.mannequins[sac.numero]!, voyou(sac.numero)]
      if (corps.visible && TIENT_ENCORE.includes(voleur.etat)) this.serrer(corps)
      return poser('bras', corps, voleur)
    }
    const parTerre = { ...sac, cap: 0.7 }
    if (avec === 'personne') return poser('sol', null, parTerre)
    const { remise } = vue
    if (remise?.quoi === 'sac') {
      const temps = vue.depuisDebut
      if (!remise.donne) return temps < EN_MAIN ? poser('sol', null, parTerre) : poser(temps < SUR_LUI ? 'main' : 'bandoulière', lui, vue)
      return poser(temps < OTE ? 'bandoulière' : temps < TENDU || temps > DONNE.change ? 'main' : 'mains', lui, vue)
    }
    if (auPassage && depuis < CUEILLI.passe) return depuis < CUEILLI.saisit ? poser('sol', null, parTerre) : poser('main', lui, vue)
    poser('bandoulière', lui, vue)
  }

  /** Son bras gauche se referme sur le sac, quoi que fasse le reste de son corps. */
  private serrer(corps: Perso): void {
    if (this.serre?.qui !== corps) this.serre = { qui: corps, calque: new Calque(corps, 'Serre un sac', (os) => /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)G$/.test(os)) }
    this.serre.calque.poser(0, 1)
    corps.place.updateMatrixWorld(true)
  }

  private braquer({ boutique, butin, sac, alarme, commercant }: Rue['braquage'], eveillee: boolean, { mannequins }: Vue, { voyou }: Monde, dt: number): void {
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

    // Ouvert à ses pieds tant qu'il le remplit, puis en travers de son dos.
    const porteur = sac.porteur && mannequins[sac.numero]!
    if (!la || butin === 'rien' || butin === 'perdu') return this.butin.cacher()
    if (!porteur) return this.butin.poser({ lieu: 'sol', qui: null, x: sac.x, y: sac.y, z: sac.z, cap: cap + 0.5 }, dt)
    if (porteur.humeur === 'vide') {
      const [s, c] = [Math.sin(porteur.cap), Math.cos(porteur.cap)]
      return this.butin.poser({ lieu: 'debout', qui: null, x: porteur.x + c * 0.5 + s * 0.12, y: porteur.y, z: porteur.z - s * 0.5 + c * 0.12, cap: porteur.cap + 1.3 }, dt)
    }
    const corps = voyou(sac.numero)
    if (corps.visible) this.butin.poser({ lieu: 'bandoulière', qui: corps, x: porteur.x, y: porteur.y, z: porteur.z, cap: porteur.cap }, dt)
    else this.butin.cacher()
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
