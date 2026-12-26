import * as THREE from 'three'
import { angleCourt, borner, lisser, palier } from '../../commun/maths'
import type { ChatPerdu } from '../../simulation/rue/chat'
import type { Loge } from '../loge'
import type { Moule } from '../moule'
import { Perso } from '../perso'
import type { Vue } from '../vue'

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

  avancer({ victime, avec, chat, miaule }: ChatPerdu, eveillee: boolean, vue: Vue, dt: number): void {
    const loin = Math.hypot(chat.x - vue.x, chat.z - vue.z)
    const visible = eveillee && victime !== null && (avec !== 'personne' || loin < LOIN)
    this.montrer(visible, undefined, visible && (avec !== 'personne' || loin < OMBRE))
    if (!visible || !victime) return
    const { place } = this.perso
    if (avec === 'personne') poser(place, chat.x, chat.y, chat.z, chat.cap)
    // Sur son épaule, ou dans les bras de celui qui le cherchait.
    else if (avec === 'lui') poser(place, vue.x + Math.cos(vue.cap) * 0.2, vue.y + 1.3 - vue.bas * 0.6, vue.z - Math.sin(vue.cap) * 0.2, vue.cap)
    else poser(place, victime.x + Math.sin(victime.cap) * 0.27, victime.y + 0.92, victime.z + Math.cos(victime.cap) * 0.27, victime.cap + 1.2)
    // Tout près, c'est le perso qu'il regarde.
    const vers = avec === 'personne' && loin < 14 ? angleCourt(Math.atan2(vue.x - chat.x, vue.z - chat.z) - chat.cap) : null
    this.vivre(vers, avec === 'personne' ? 0 : 1, miaule, dt)
    place.updateMatrixWorld(true)
    this.perso.etendue.center.copy(place.position).setY(place.position.y + 0.25)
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

function poser(place: THREE.Object3D, x: number, y: number, z: number, cap: number): void {
  place.position.set(x, y, z)
  place.rotation.y = cap
}
