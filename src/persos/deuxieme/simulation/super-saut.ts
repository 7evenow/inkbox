import { melanger } from '../../../commun/maths'
import { decoller, monter } from '../../../simulation/mouvements/en-lair'
import { saut } from '../../../simulation/mouvements/saut'
import type { Jeu, Mouvement } from './jeu'

/** En dessous de cette charge, elle saute comme tout le monde. */
const SUPER = 0.35
/** Au plus petit super saut, elle quitte le sol à cette vitesse, en m/s. */
const AU_MOINS = 13
/** À l'arrêt, une direction la fait partir à cette vitesse. */
const DE_COTE = 7
/** Au-dessus de cette vitesse, elle part en courant. */
const ELAN = 3

const lachee = ({ pouvoirs, ordres, corps, terrain }: Jeu): boolean => pouvoirs.seCharge && !ordres.sautGarde && corps.peutSeRelever(terrain)

/** Espace gardé au sol, puis lâché : une grande explosion sous elle, et elle décolle comme une fusée, avec tout son élan. */
export const superSaut: Mouvement = {
  nom: 'super saut',
  vol: true,

  peutCommencer: (jeu) => lachee(jeu) && jeu.pouvoirs.charge > SUPER,

  commencer(jeu) {
    const { corps, ordres, pouvoirs } = jeu
    const { charge } = pouvoirs
    pouvoirs.neRienCharger()
    jeu.bonds = 0
    jeu.verrou = 0
    if (ordres.force > 0 && corps.vitesse < DE_COTE) corps.filer(Math.atan2(ordres.x, ordres.z), DE_COTE * ordres.force)
    if (corps.vitesse >= ELAN) pouvoirs.partirEnCourant()
    decoller(jeu, melanger(AU_MOINS, pouvoirs.reglages.superSaut.force, (charge - SUPER) / (1 - SUPER)), 'super')
    jeu.signaler({ nom: 'explosion', genre: 'super saut', dx: 0, dy: 1, dz: 0, force: charge, tour: 0 })
  },

  avancer: (jeu, dt) => monter(jeu, dt, true),
}

/** Espace lâché tout de suite : le saut de tout le monde, à sa pleine hauteur. */
export const sautLache: Mouvement = {
  nom: 'saut lâché',
  vol: true,
  peutCommencer: lachee,

  commencer(jeu) {
    jeu.pouvoirs.neRienCharger()
    saut.commencer(jeu)
  },

  avancer: (jeu, dt) => monter(jeu, dt, true),
}
