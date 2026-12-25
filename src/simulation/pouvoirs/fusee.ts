import { melanger, palier } from '../../commun/maths'
import type { Mouvement } from '../mouvements/contrat'
import { appuiGarde, dirigerEnLair, seRecevoir } from '../mouvements/en-lair'

/** L'air le ramène vers cette vitesse, en m/s, à cette vivacité : le départ claque, puis il file. */
const [FILE, FREIN] = [18, 2]
/** Emporté, il ne pèse presque rien, en m/s². Il se remet à tomber entre ces deux moments, en secondes. */
const [PESE, PORTE, RETOMBE] = [7, 0.4, 1.1]

/** Il vient de se propulser d'un bord : il file droit devant, presque à plat. Tout ce qu'il croise peut encore lui servir de prise. */
export const fusee: Mouvement = {
  nom: 'fusée',

  peutCommencer: () => false,

  commencer() {},

  avancer(jeu, dt) {
    const { corps, ordres, reglages, terrain, depuisDebut } = jeu
    if (appuiGarde(jeu)) return 'planer'
    if (corps.vitesse > FILE) corps.filer(corps.direction, FILE + (corps.vitesse - FILE) * Math.exp(-FREIN * dt))
    // Sans rien demander, il garde son élan.
    if (ordres.force > 0) dirigerEnLair(jeu, dt)
    else jeu.tournerVers(corps.vx, corps.vz, dt)
    const { chute, chuteMax } = reglages.saut
    const choc = corps.voler(terrain, melanger(PESE, chute, palier(PORTE, RETOMBE, depuisDebut)), chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    return depuisDebut > RETOMBE ? 'chute' : null
  },
}
