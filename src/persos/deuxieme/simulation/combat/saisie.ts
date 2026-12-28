import { AVANT_LE_RETOUR } from '../../../../simulation/boss/combat'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { borner } from '../../../../commun/maths'
import type { Jeu, Mouvement } from '../jeu'

/**
 * La saisie retournée : un bras de boss, esquivé au dernier moment, est resté tendu. Elle se jette dessus, y colle sa paume,
 * et son explosion remonte le long du bras jusqu'à lui. Rien ne la touche pendant ce temps-là.
 */

/** Elle y est en ce temps, et s'en remet en celui-ci après l'explosion, en secondes. */
export const [Y_VA, S_EN_REMET] = [0.18, 0.5]
/** Elle le saisit au plus près de ce qu'elle peut, mais à cette distance de lui au moins, et à côté du bras. En mètres. */
const [PAS_TROP_PRES, A_COTE] = [2.6, 0.55]
/** Le temps ralentit pendant qu'elle le tient. */
const SUSPENDU = { lent: 0.45, tient: 0.3, revient: 0.12 } as const

interface Point {
  x: number
  y: number
  z: number
}

export interface Retour {
  readonly depuis: Point
  /** Là où elle se tient, et là où elle pose sa paume. */
  readonly vers: Point
  readonly prise: Point
  /** Le bras est à sa gauche. */
  readonly aGauche: boolean
  age: number
  partie: boolean
}

/** Là où elle irait le saisir : sur le bras, au plus près d'elle. */
export function preparerLeRetour(jeu: Jeu, { x, y, z, dx, dz, long }: Point & { dx: number; dz: number; long: number }): Retour {
  const { corps } = jeu
  // Le long du bras, depuis son épaule à lui.
  const loin = borner((corps.x - x) * dx + (corps.z - z) * dz, PAS_TROP_PRES, Math.max(PAS_TROP_PRES, long - 0.5))
  const prise = { x: x + dx * loin, y, z: z + dz * loin }
  // Du côté du bras où elle est déjà.
  const cote = (corps.x - x) * dz - (corps.z - z) * dx >= 0 ? 1 : -1
  const vers = { x: prise.x + dz * cote * A_COTE, y: corps.y, z: prise.z - dx * cote * A_COTE }
  // Face à lui : le bras qu'elle longe est du côté opposé à celui où elle se tient.
  return { depuis: { x: corps.x, y: corps.y, z: corps.z }, vers, prise, aGauche: cote > 0, age: 0, partie: false }
}

export const saisieRetournee: Mouvement = {
  nom: 'saisie retournée',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    const { corps, pouvoirs, pouvoirs: { combat } } = jeu
    const retour = combat.retour!
    combat.tenirLaSuite()
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    const long = Math.hypot(retour.vers.x - corps.x, retour.vers.z - corps.z) || 1
    jeu.signaler({ nom: 'explosion', genre: 'esquive', dx: (retour.vers.x - corps.x) / long, dy: 0, dz: (retour.vers.z - corps.z) / long, force: 0.8, tour: 0, mains: [1, -1] })
    jeu.signaler({ nom: 'saisie retournée', ...retour.prise })
    jeu.signaler({ nom: 'ralenti', ...SUSPENDU, ...retour.prise })
  },

  finir({ pouvoirs }) {
    pouvoirs.combat.retour = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs: { combat } } = jeu
    const retour = combat.retour!
    const lui = jeu.boss?.boss
    if (!lui) return 'course'
    retour.age += dt
    combat.tenirLaSuite()
    const { depuis, vers } = retour
    const part = 1 - (1 - Math.min(1, retour.age / Y_VA)) ** 3
    const [x, z] = [depuis.x + (vers.x - depuis.x) * part, depuis.z + (vers.z - depuis.z) * part]
    corps.porter(x, corps.y, z, dt)
    corps.sortirDesMurs(jeu.terrain)
    corps.filer(corps.cap, 0)
    jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt * 3)
    if (corps.auSol) {
      const tombe = suivreLeSol(jeu, dt)
      if (tombe) return tombe
    }
    if (!retour.partie && retour.age >= AVANT_LE_RETOUR) {
      retour.partie = true
      jeu.signaler({ nom: 'saisie retournée éclate', ...retour.prise, vx: lui.x, vy: lui.y + 1.1, vz: lui.z })
    }
    if (retour.age < AVANT_LE_RETOUR + S_EN_REMET) return null
    return corps.auSol ? 'course' : 'chute'
  },
}
