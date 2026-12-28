import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { FRAPPE } from '../../../../simulation/boss/final'
import { ATTEND } from '../../../../simulation/boss/voiture-lancee'
import type { Mouvement } from '../jeu'

/**
 * La voiture qu'il lui jette, elle la lui renvoie : une explosion la porte jusqu'à elle, une seconde, à bout portant, la retourne sur lui,
 * et le recul la repose au sec, près de lui.
 */

/** Elle va jusqu'à la voiture en ce temps, puis retombe en celui-ci, en secondes. */
export const [BONDIT, RETOMBE] = [ATTEND, 0.5]
/** Elle la frappe de cette distance, en mètres. */
const A_BOUT_PORTANT = 1.3

interface Point {
  x: number
  y: number
  z: number
}

export interface Renvoi {
  readonly depuis: Point
  /** Contre la voiture. */
  readonly contre: Point
  /** Où elle repose. */
  readonly vers: Point
  age: number
  partie: boolean
}

export const renvoiDeVoiture: Mouvement = {
  nom: 'renvoi de voiture',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    const { corps, pouvoirs, pouvoirs: { combat } } = jeu
    const boss = jeu.boss!
    const voiture = boss.voiture!.ou
    // Du côté opposé à lui : la voiture part entre eux.
    const [ex, ez] = [voiture.x - boss.boss.x, voiture.z - boss.boss.z]
    const long = Math.hypot(ex, ez) || 1
    const contre = { x: voiture.x + (ex / long) * A_BOUT_PORTANT, y: Math.max(boss.definition.arene.y, voiture.y - 0.9), z: voiture.z + (ez / long) * A_BOUT_PORTANT }
    combat.renvoi = { depuis: { x: corps.x, y: corps.y, z: corps.z }, contre, vers: boss.reception(contre.x, contre.z), age: 0, partie: false }
    combat.tenirLaSuite()
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    corps.quitterLeSol()
    const d = Math.hypot(contre.x - corps.x, contre.z - corps.z) || 1
    jeu.signaler({ nom: 'explosion', genre: 'bond', dx: (contre.x - corps.x) / d, dy: 0.5, dz: (contre.z - corps.z) / d, force: 1, tour: 0 })
  },

  finir({ pouvoirs }) {
    pouvoirs.combat.renvoi = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs: { combat } } = jeu
    const renvoi = combat.renvoi!
    const { depuis, contre, vers } = renvoi
    renvoi.age += dt
    combat.tenirLaSuite()
    const monte = renvoi.age < BONDIT
    const part = Math.min(1, monte ? renvoi.age / BONDIT : (renvoi.age - BONDIT) / RETOMBE)
    const [a, b] = monte ? [depuis, contre] : [contre, vers]
    // Elle jaillit, puis plane un peu en retombant.
    const va = monte ? 1 - (1 - part) ** 2.4 : part
    const haut = monte ? a.y + (b.y - a.y) * va : a.y + (b.y - a.y) * part ** 2 + 1.1 * Math.sin(Math.PI * part)
    corps.porter(a.x + (b.x - a.x) * va, haut, a.z + (b.z - a.z) * va, dt)
    const lui = jeu.boss?.boss
    if (lui) jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt * 8)
    if (!renvoi.partie && !monte) {
      renvoi.partie = true
      if (lui) jeu.signaler({ nom: 'saisie retournée éclate', x: contre.x, y: contre.y + 1.1, z: contre.z, vx: lui.x, vy: lui.y + 1.1, vz: lui.z })
    }
    if (renvoi.age < BONDIT + RETOMBE) return null
    corps.filer(corps.cap, 0)
    const tombe = suivreLeSol(jeu, dt)
    return tombe ?? 'course'
  },
}

/** La fin du combat : la scène la mène de voiture en voiture. Elle bondit, puis détone contre chacune. */
export const volDuFinal: Mouvement = {
  nom: 'vol du final',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer({ corps, pouvoirs, pouvoirs: { combat } }) {
    const ici = { x: corps.x, y: corps.y, z: corps.z }
    combat.renvoi = { depuis: ici, contre: ici, vers: ici, age: 0, partie: true }
    combat.tenirLaSuite()
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    corps.quitterLeSol()
  },

  finir({ pouvoirs }) {
    pouvoirs.combat.renvoi = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs: { combat } } = jeu
    const final = jeu.boss?.final
    if (!final) {
      corps.filer(corps.cap, 0)
      return suivreLeSol(jeu, dt) ?? 'course'
    }
    combat.tenirLaSuite()
    const { elle, temps, age } = final
    corps.porter(elle.x, elle.y, elle.z, dt)
    // Son geste : ramassée pendant qu'elle jaillit et qu'elle attend, puis l'explosion.
    combat.renvoi!.age = temps === 'frappe' || temps === 'retour' ? BONDIT + (temps === 'retour' ? FRAPPE + age : age) * 0.8 : BONDIT * Math.min(1, temps === 'fenetre' ? 0.7 + age * 0.2 : age / 0.45)
    const vers = final.voiture.ou
    jeu.tournerVers(vers.x - corps.x, vers.z - corps.z, dt * 14)
    return null
  },
}
