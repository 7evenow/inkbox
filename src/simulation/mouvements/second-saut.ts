import { angleCourt } from '../../commun/maths'
import { PAS } from '../horloge'
import type { Jeu } from '../jeu'
import { appuiMural } from './appui-mural'
import { barreAPortee } from './barre'
import type { Mouvement } from './contrat'
import { appuiPourPlaner, monter } from './en-lair'

/** Vers une direction, il repart au moins à cette vitesse, en m/s. */
const ALLURE_MIN = 6

/** Espace encore une fois, en l'air, d'un appui bref : il repart vers le haut, et là où il pousse, même dans l'autre sens. */
export const secondSaut: Mouvement = {
  nom: 'second saut',

  peutCommencer: peutRepartir,

  commencer(jeu) {
    const { corps, ordres, reglages } = jeu
    let tour = 0
    if (ordres.force > 0) {
      const direction = Math.atan2(ordres.x, ordres.z)
      tour = angleCourt(direction - corps.cap)
      corps.filer(direction, Math.max(corps.vitesse, ALLURE_MIN * ordres.force))
    }
    corps.vy = reglages.saut.second
    // Une nouvelle chute commence : l'ancienne ne casse plus ses jambes.
    jeu.sommet = corps.y
    jeu.sautsEnLAir--
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.verrou = 0
    jeu.signaler({ nom: 'second saut', tour })
  },

  avancer(jeu, dt) {
    if (peutRepartir(jeu)) return 'second saut'
    if (jeu.corps.vitesse > 1) jeu.tournerVers(jeu.corps.vx, jeu.corps.vz, dt)
    // L'appui est déjà fini : ce saut monte toujours en entier.
    return monter(jeu, dt, true)
  },
}

function peutRepartir(jeu: Jeu): boolean {
  const { corps, reglages, terrain } = jeu
  if (jeu.sautDemande <= 0 || jeu.sautsEnLAir < 1 || corps.auSol || jeu.tempsDepuisLeBord <= reglages.saut.tolApres) return false
  // Touche encore enfoncée : il attend de savoir s'il veut planer.
  if (appuiPourPlaner(jeu)) return false
  // Contre un mur, Espace le repousse. Son second saut lui reste.
  return !appuiMural.peutCommencer(jeu) && !attendre(jeu) && corps.peutSeRelever(terrain)
}

/** Il va toucher le sol ou une barre : son appui les attend, pour bondir ou se lancer. Au dernier moment, il saute quand même. */
function attendre(jeu: Jeu): boolean {
  const { corps, sautDemande } = jeu
  if (sautDemande <= PAS) return false
  if (corps.vy < 0 && jeu.hauteurDuSol() < -corps.vy * sautDemande) return true
  return [0.5, 1].some((part) => barreAPortee(jeu, sautDemande * part) !== null)
}
