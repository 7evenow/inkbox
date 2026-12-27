import * as THREE from 'three'
import { angleCourt, borner, lisser, palier } from '../../commun/maths'
import { RAMASSE } from '../../simulation/mouvements/ramasser'
import type { ChatPerdu } from '../../simulation/rue/chat'
import type { Passant } from '../../simulation/rue/passants'
import type { Loge } from '../loge'
import type { Moule } from '../moule'
import { Perso } from '../perso'
import type { Vue } from '../vue'
import type { Monde } from './incidents'
import { type Attache, suivre, Tenue } from './tenue'

/** Un peu plus grand que nature : on le cherche de loin. */
const TAILLE = 1.15
/** Au-delà, on ne le dessine plus ; et son ombre non plus. En mètres. */
const [LOIN, OMBRE] = [120, 20]
/** Les os de sa queue, du corps jusqu'au bout. */
const QUEUE = ['queue1', 'queue2', 'queue3', 'queue4', 'queue5', 'queue6']
/** Il garde la bouche ouverte ce temps-là quand il miaule, en secondes. */
const OUVRE = 0.75
/** Il tourne la tête jusque-là, en radians. */
const TOURNE = 1.1
/** Il cligne des yeux à ce rythme, et une de ses oreilles tressaille à celui-là. En secondes. */
const [CLIGNE, TRESSAILLE] = [3.7, 2.9]

/** D'un endroit à l'autre, il met ce temps-là, en secondes. */
const PASSE = 0.26
/** Contre une épaule : devant la poitrine, à cette hauteur, à gauche, et tourné un peu vers le cou. En mètres et en radians. */
const EPAULE = { devant: 0.085, haut: 0.99, cote: 0.15, penche: -0.3 }
/** Tenu à deux mains, il pend d'autant sous elles, en mètres. */
const SOUS_LES_PATTES = 0.17
/** Les moments où il passe des mains à l'épaule, et retour, en secondes : quand on le prend, quand on le rend, et quand on le reçoit. */
const [SUR_LEPAULE, QUITTE, CALINE] = [1.14, 0.1, 1.2]

/** Où il est, et chez qui. */
interface Lieu {
  readonly ou: 'sol' | 'mains' | 'epaule'
  readonly qui: Perso | null
  readonly cap: number
}

/** Dans les bras du perso, selon ce qu'il est en train de faire. */
function dansSesBras({ remise, depuisDebut, cap }: Vue, qui: Perso): Lieu {
  if (remise?.quoi !== 'chat') return { ou: 'epaule', qui, cap }
  if (remise.donne) return { ou: depuisDebut < QUITTE ? 'epaule' : 'mains', qui, cap }
  return { ou: depuisDebut < RAMASSE.chat.saisit ? 'sol' : depuisDebut < SUR_LEPAULE ? 'mains' : 'epaule', qui, cap }
}

function chezLui(aQui: Passant, { passant }: Monde): Lieu {
  return { ou: aQui.etat === 'reçoit' && aQui.recu < CALINE ? 'mains' : 'epaule', qui: passant(aQui), cap: aQui.cap }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const [OU, TOURNE_VERS] = [new THREE.Vector3(), new THREE.Quaternion()]
const [TOUR, REPOS] = [new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Quaternion()]

/** Le chat perdu à l'image : il respire, regarde autour de lui, balance la queue, et miaule. */
export class Chat {
  private readonly perso: Perso
  private readonly montrer: ReturnType<Loge['habiter']>
  /** Tous ses os, et comment ils sont tournés au repos. */
  private readonly os: ReadonlyMap<string, { os: THREE.Object3D; repos: THREE.Quaternion }>
  private temps = 0
  private regard = 0
  /** Porté, sa queue pend. De 0 à 1. */
  private porte = 0
  /** Où il est, où il était, et depuis quand il en a changé. */
  private lieu: Lieu | null = null
  private avant: Lieu | null = null
  private depuis = Infinity
  private readonly porteurs = new WeakMap<Perso, { tenue: Tenue; epaule: Attache }>()

  constructor(loge: Loge, moule: Moule) {
    this.perso = new Perso(moule)
    this.perso.etendue.radius = 1
    this.perso.place.scale.setScalar(TAILLE)
    this.montrer = loge.habiter(this.perso)
    this.montrer(false)
    this.os = new Map(['corps', 'poitrine', 'tete', 'oreilleG', 'oreilleD', 'yeux', 'bouche', ...QUEUE].map((nom) => {
      const os = this.perso.os(nom)
      return [nom, { os, repos: os.quaternion.clone() }]
    }))
  }

  /** `aQui` : on le lui a rendu, il s'en va avec. */
  avancer({ victime, avec, chat, miaule }: ChatPerdu, eveillee: boolean, aQui: Passant | null, vue: Vue, monde: Monde, dt: number): void {
    const loin = Math.hypot(chat.x - vue.x, chat.z - vue.z)
    const lieu = aQui ? chezLui(aQui, monde) : avec === 'lui' ? dansSesBras(vue, monde.lui) : { ou: 'sol' as const, qui: null, cap: 0 }
    const visible = eveillee && (aQui !== null || victime !== null) && (lieu.ou === 'sol' ? loin < LOIN : lieu.qui?.visible === true)
    this.montrer(visible, undefined, visible && (lieu.ou !== 'sol' || loin < OMBRE))
    if (!visible) {
      this.lieu = null
      return
    }
    this.placer(lieu, chat, dt)
    const seul = lieu.ou === 'sol'
    // Tout près, c'est le perso qu'il regarde.
    this.vivre(seul && loin < 14 ? angleCourt(Math.atan2(vue.x - chat.x, vue.z - chat.z) - chat.cap) : null, seul ? 0 : 1, aQui ? 1 : miaule, dt)
    const { place, etendue } = this.perso
    place.updateMatrixWorld(true)
    etendue.center.copy(place.position).setY(place.position.y + 0.25)
  }

  /** D'un endroit à l'autre, il passe sans sauter : les deux bougent encore. */
  private placer(lieu: Lieu, chat: ChatPerdu['chat'], dt: number): void {
    if (this.lieu && (this.lieu.ou !== lieu.ou || this.lieu.qui !== lieu.qui)) {
      this.avant = this.lieu
      this.depuis = 0
    }
    this.lieu = lieu
    this.depuis += dt
    const { place } = this.perso
    this.situer(lieu, chat, place.position, place.quaternion)
    if (!this.avant || this.depuis >= PASSE) return
    this.situer(this.avant, chat, OU, TOURNE_VERS)
    const part = palier(0, PASSE, this.depuis)
    place.position.lerp(OU, 1 - part)
    place.quaternion.slerp(TOURNE_VERS, 1 - part)
  }

  private situer({ ou, qui, cap }: Lieu, chat: ChatPerdu['chat'], la: THREE.Vector3, tourne: THREE.Quaternion): void {
    if (ou === 'sol' || !qui) {
      la.set(chat.x, chat.y, chat.z)
      tourne.setFromAxisAngle(HAUT, chat.cap)
      return
    }
    let porte = this.porteurs.get(qui)
    if (!porte) {
      const tenue = new Tenue(qui)
      const { devant, haut, cote, penche } = EPAULE
      porte = { tenue, epaule: tenue.attacher('torse', new THREE.Vector3(cote, haut, tenue.epais(1.2, 0, 1) + devant), Math.PI + penche) }
      this.porteurs.set(qui, porte)
    }
    if (ou === 'epaule') return suivre(porte.epaule, la, tourne)
    // Une main sous chaque patte de devant.
    porte.tenue.main('G', la)
    porte.tenue.main('D', OU)
    la.add(OU).multiplyScalar(0.5)
    la.y -= SOUS_LES_PATTES
    tourne.setFromAxisAngle(HAUT, cap + Math.PI)
  }

  private vivre(vers: number | null, porte: number, miaule: number, dt: number): void {
    this.temps += dt
    this.porte = porte
    const t = this.temps
    // Sinon, il s'arrête sur une chose, puis sur une autre.
    const ailleurs = Math.sin(Math.floor(t / 2.3) * 2.4) * 0.8
    this.regard = lisser(this.regard, borner(vers ?? ailleurs, -TOURNE, TOURNE), 5, dt)
    const souffle = Math.sin(t * 2.6)
    const cri = miaule < OUVRE ? Math.sin(Math.PI * palier(0, 1, miaule / OUVRE)) : 0
    this.tourner('corps', souffle * 0.012, 0, 0)
    this.tourner('poitrine', -souffle * 0.018 - cri * 0.08, this.regard * 0.25, 0)
    this.tourner('tete', 0.04 - cri * 0.3 + souffle * 0.012, this.regard * 0.75, Math.sin(t * 0.7) * 0.07)
    this.os.get('bouche')!.os.scale.set(0.35 + 0.65 * cri, Math.max(0.001, cri), 1)
    const clin = t % CLIGNE
    this.os.get('yeux')!.os.scale.y = Math.min(clin < 0.16 ? Math.max(0.08, Math.abs(clin - 0.08) / 0.08) : 1, 1 - cri * 0.55)
    const secousse = t % TRESSAILLE < 0.24 ? Math.sin((t % TRESSAILLE) * 52) * 0.22 : 0
    const laquelle = Math.floor(t / TRESSAILLE) % 2
    this.tourner('oreilleG', 0, laquelle ? secousse : 0, -cri * 0.25)
    this.tourner('oreilleD', 0, laquelle ? 0 : secousse, cri * 0.25)
    // Une vague qui part du corps et s'amplifie vers le bout.
    QUEUE.forEach((nom, n) => {
      const vague = Math.sin(t * 1.9 - n * 0.75)
      this.tourner(nom, this.porte * (n < 3 ? -0.62 : 0.1), vague * 0.06, vague * (0.05 + n * 0.035))
    })
  }

  /** Autour de ses axes à lui : il baisse la tête, la tourne à gauche, et la penche. */
  private tourner(nom: string, x: number, y: number, z: number): void {
    const { os, repos } = this.os.get(nom)!
    os.quaternion.copy(repos).multiply(REPOS.setFromEuler(TOUR.set(x, y, z)))
  }
}
