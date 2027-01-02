import { melanger, palier } from '../../../commun/maths'
import { dirigerEnLair, graviteEnVol, seRecevoir } from '../../../simulation/mouvements/en-lair'
import type { Mouvement } from './jeu'
import { choisirLeRenvoi, prendreCroix, RENVOIS, suivreCroix } from './renvois'
import { veutVoler } from './vol'

/** Dans son arc, l'air la ramène vers cette vitesse, en m/s, à cette vivacité. */
const [FILE, FREIN] = [24, 1.6]
/** En montant, elle pèse moitié moins qu'en tombant, en m/s². Elle se remet à tomber entre ces deux moments, en secondes. */
const [PESE, PORTE, RETOMBE] = [15, 0.8, 1.25]

/** Elle attend, sans perdre sa direction, en m/s. */
const SUR_PLACE = 0.01

/** Espace en touchant le bord, un peu avant ou juste après : elle s'y tasse, et pousse, à sa façon du moment (`renvois.ts`). Elle repart au moins aussi vite qu'elle arrivait. */
export const rebond: Mouvement = {
  nom: 'rebond',
  tient: true,
  coupe: true,

  peutCommencer: ({ appuiNeuf, sautDemande, pouvoirs }) => appuiNeuf && sautDemande > 0 && pouvoirs.depuisLeBord < pouvoirs.reglages.propulsion.enRetard,

  commencer(jeu) {
    const { corps, ordres, pouvoirs } = jeu
    // Après le bord, c'est ici que l'appui est pris.
    if (jeu.appuiNeuf) prendreCroix(jeu)
    // Là où il pousse. Sans direction, droit devant.
    pouvoirs.arrivait = corps.vitesse
    const { genre } = (pouvoirs.renvoi ??= choisirLeRenvoi(jeu))
    const { avance, temps } = RENVOIS[genre]
    pouvoirs.repart = ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : corps.direction
    corps.filer(pouvoirs.repart, Math.min(corps.vitesse, avance / temps))
    if (genre === 'demi-tour') corps.cap = pouvoirs.repart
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
    suivreCroix(jeu, dt)
    const { genre, aGauche } = pouvoirs.renvoi!
    const { temps, avance, vite, haut } = RENVOIS[genre]
    // Ses appuis ne glissent pas, même quand elle change pour le ciel, ou attend de savoir s'il garde Espace.
    corps.filer(pouvoirs.repart, Math.min(corps.vitesse, jeu.depuisDebut < temps || pouvoirs.croix === null ? avance / temps : SUR_PLACE))
    jeu.tournerVers(Math.sin(pouvoirs.repart), Math.cos(pouvoirs.repart), dt)
    // Une barre ou un poteau est au-dessus d'elle : elle passe par-dessus en tirant sur ses bras.
    const { bordTouche } = pouvoirs
    corps.vy = bordTouche && bordTouche.genre !== 'bord' ? Math.max(0, bordTouche.y - corps.y) / Math.max(dt, temps - jeu.depuisDebut) : 0
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
    if (jeu.depuisDebut < temps || pouvoirs.croix !== null) return null
    const { rebondVite, rebondHaut } = pouvoirs.reglages.propulsion
    // D'une main, c'est l'autre qui la pousse. D'une foulée, celle qui revient en arrière.
    const mains = genre === 'mains' ? undefined : genre === 'main' || genre === 'foulee' ? [aGauche ? -1 : 1] : [1, -1]
    pouvoirs.exploser(jeu, pouvoirs.repart, Math.max(rebondVite, pouvoirs.arrivait) * vite, rebondHaut * haut, 'rebond', mains)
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
    if (jeu.pouvoirs.subir(jeu, dt)) return null
    if (veutVoler(jeu)) return 'vol'
    if (corps.vitesse > FILE) corps.filer(corps.direction, FILE + (corps.vitesse - FILE) * Math.exp(-FREIN * jeu.pouvoirs.usure() * dt))
    // Sans rien demander, elle garde son élan.
    if (ordres.force > 0) dirigerEnLair(jeu, dt)
    else jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, Math.min(melanger(PESE, saut.chute, palier(PORTE, RETOMBE, depuisDebut)), jeu.pouvoirs.pesanteur(jeu, graviteEnVol(saut, corps.vy, corps.vy > 0))), jeu.pouvoirs.chuteAuPlus(jeu), dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    return depuisDebut > RETOMBE ? 'chute' : null
  },

  finir({ pouvoirs }) {
    pouvoirs.frappe = null
  },
}
