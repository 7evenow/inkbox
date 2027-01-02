import { borner } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { relancer, suivreLeSol, veutRebrousser, virer } from './au-sol'
import type { Mouvement } from './contrat'

/** Il faut courir pour se laisser glisser. En dessous de cette vitesse, la glissade s'arrête. */
export const VITESSE_DE_GLISSE = 3.5
/** Elle le lance au moins à cette vitesse, même s'il vient de partir. */
const ENTREE = 8.4
/** Sous un plafond trop bas pour se relever, il avance toujours : il ne reste jamais coincé. */
const SOUS_UN_PLAFOND = 4

/** Ctrl en courant : il file au ras du sol, et passe sous les obstacles. */
export const glissade: Mouvement = {
  nom: 'glissade',
  bas: true,

  peutCommencer(jeu) {
    const { corps, ordres } = jeu
    if (!corps.auSol || corps.vitesse < VITESSE_DE_GLISSE) return false
    // Ctrl gardé en l'air : il se reçoit en glissant.
    return (jeu.glisseDemandee > 0 || (ordres.glisseGarde && (jeu.vientDeSeRecevoir || jeu.pouvoirs.passeEnGlissant(jeu)))) && jeu.pouvoirs.peutGlisser(jeu)
  },

  commencer(jeu) {
    if (jeu.glisseDemandee > 0) {
      jeu.glisseDemandee = 0
      relancer(jeu, Math.max(ENTREE, jeu.corps.vitesse * (1 + jeu.reglages.glisse.gain / 100)))
    }
    jeu.signaler({ nom: 'glissade' })
  },

  avancer(jeu, dt) {
    const { corps, ordres, reglages } = jeu
    const regles = reglages.glisse
    const libre = corps.peutSeRelever(jeu.terrain)
    // Un appui sur Espace sous un obstacle compte à la sortie.
    if (!libre && jeu.sautDemande > 0) jeu.sautDemande += dt

    const direction = virer(jeu, regles.virage, dt)
    const vitesse = libre ? glisser(jeu, dt) : Math.max(SOUS_UN_PLAFOND, glisser(jeu, dt))
    corps.filer(direction, vitesse)

    const lache = !ordres.glisseGarde || veutRebrousser(jeu)
    const fini = vitesse < VITESSE_DE_GLISSE || (lache && jeu.depuisDebut >= regles.dureeMin)
    return suivreLeSol(jeu, dt) ?? (libre && fini ? 'course' : null)
  },
}

/** Sa vitesse au pas suivant : le sol le ralentit après un moment, une descente le relance. */
function glisser({ corps, depuisDebut, reglages }: Jeu, dt: number): number {
  const { elan, frottement, pente } = reglages.glisse
  const { vitesse } = corps
  const descente = vitesse > 0 ? -corps.vy / vitesse : 0
  const frein = depuisDebut < elan ? 0 : frottement * (1 - borner(descente * 4, 0, 1))
  return Math.max(0, vitesse + (descente * pente - frein) * dt)
}
