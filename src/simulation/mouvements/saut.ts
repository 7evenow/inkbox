import type { Mouvement } from './contrat'
import { dirigerEnLair, seRecevoir } from './en-lair'

/** Autour du sommet, sous cette vitesse verticale, il flotte si Espace est gardé. */
const FLOTTEMENT = 2.3

/** De l'impulsion jusqu'à la retombée. */
export const saut: Mouvement = {
  nom: 'saut',

  peutCommencer(jeu) {
    const auBord = jeu.tempsDepuisLeBord <= jeu.reglages.saut.tolApres
    return jeu.sautDemande > 0 && (jeu.corps.auSol || auBord)
  },

  commencer(jeu) {
    const { corps } = jeu
    const regles = jeu.reglages.saut
    const elan = corps.auSol ? Math.max(0, corps.vy) * (regles.elanPente / 100) : 0
    corps.vy = regles.impulsion + elan
    corps.quitterLeSol()
    jeu.sautDemande = 0
    jeu.tempsDepuisLeBord = Infinity
    jeu.signaler({ nom: 'saut' })
  },

  avancer(jeu, dt) {
    const { corps, ordres } = jeu
    const regles = jeu.reglages.saut
    dirigerEnLair(jeu, dt)
    let gravite: number
    if (corps.vy > FLOTTEMENT) gravite = regles.montee + (ordres.sautGarde ? 0 : regles.appuiCourt)
    else gravite = ordres.sautGarde ? regles.sommet : regles.chute
    const choc = corps.voler(jeu.terrain, gravite, regles.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    return corps.vy < -FLOTTEMENT ? 'chute' : null
  },
}
