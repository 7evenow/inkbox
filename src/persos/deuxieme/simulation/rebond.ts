import { melanger, palier } from '../../../commun/maths'
import { dirigerEnLair, seRecevoir } from '../../../simulation/mouvements/en-lair'
import type { Mouvement } from './jeu'
import { veutVoler } from './vol'

/** Elle se ramasse d'abord sur le bord, ce temps-là, et n'y garde que cette part de sa vitesse : l'explosion n'en claque que plus. */
const [SE_RAMASSE, RETENU] = [0.1, 0.3]
/** Dans son arc, l'air la ramène vers cette vitesse, en m/s, à cette vivacité. */
const [FILE, FREIN] = [18, 2]
/** En montant, elle pèse moitié moins qu'en tombant, en m/s². Elle se remet à tomber entre ces deux moments, en secondes. */
const [PESE, PORTE, RETOMBE] = [15, 0.8, 1.25]

/** Espace en touchant le bord, un peu avant ou juste après : elle se ramasse, et une explosion la relance de plus belle. */
export const rebond: Mouvement = {
  nom: 'rebond',
  tient: true,
  coupe: true,

  peutCommencer: ({ appuiNeuf, sautDemande, pouvoirs }) => appuiNeuf && sautDemande > 0 && pouvoirs.depuisLeBord < pouvoirs.reglages.propulsion.enRetard,

  commencer(jeu) {
    const { corps, ordres, pouvoirs } = jeu
    // Là où il pousse. Sans direction, droit devant.
    corps.filer(ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : corps.direction, corps.vitesse * RETENU)
    corps.vy = 0
    corps.quitterLeSol()
    pouvoirs.depuisLeBord = Infinity
    pouvoirs.neRienCharger()
    jeu.depuisLacher = 0
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.rendreLesSauts()
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    jeu.tournerVers(corps.vx, corps.vz, dt)
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
    if (jeu.depuisDebut < SE_RAMASSE) return null
    const { rebondVite, rebondHaut } = pouvoirs.reglages.propulsion
    pouvoirs.exploser(jeu, corps.direction, rebondVite, rebondHaut)
    return 'arc'
  },
}

/** Le grand arc qui suit. Tout ce qu'elle croise peut encore lui servir de prise. */
export const arc: Mouvement = {
  nom: 'arc',
  peutCommencer: () => false,
  commencer() {},

  avancer(jeu, dt) {
    const { corps, ordres, reglages: { saut }, terrain, depuisDebut } = jeu
    if (veutVoler(jeu)) return 'vol'
    if (corps.vitesse > FILE) corps.filer(corps.direction, FILE + (corps.vitesse - FILE) * Math.exp(-FREIN * dt))
    // Sans rien demander, elle garde son élan.
    if (ordres.force > 0) dirigerEnLair(jeu, dt)
    else jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, melanger(PESE, saut.chute, palier(PORTE, RETOMBE, depuisDebut)), saut.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    return depuisDebut > RETOMBE ? 'chute' : null
  },
}
