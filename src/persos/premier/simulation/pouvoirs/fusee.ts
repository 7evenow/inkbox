import { melanger, palier } from '../../../../commun/maths'
import { dirigerEnLair, seRecevoir } from '../../../../simulation/mouvements/en-lair'
import type { Mouvement } from '../jeu'
import { appuiGarde } from './planer'

/** L'air le ramène vers cette vitesse, en m/s, à cette vivacité : le départ claque, puis il file. */
const [FILE, FREIN] = [18, 2]
/** En montant, il pèse moitié moins qu'en tombant, en m/s² : il flotte en haut de son arc. Il se remet à tomber entre ces deux moments, en secondes. */
const [PESE, PORTE, RETOMBE] = [15, 0.8, 1.25]

/** Il vient de se propulser d'un bord : un grand arc vers l'avant, comme Spider-Man d'un perchoir. Tout ce qu'il croise peut encore lui servir de prise. */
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
