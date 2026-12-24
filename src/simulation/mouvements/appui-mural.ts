import type { Jeu } from '../jeu'
import type { Mur } from '../terrain'
import { faceDe, memeFace, murAPortee, pousseVers } from './au-mur'
import type { Mouvement } from './contrat'
import { monter } from './en-lair'

/** Il s'appuie sur un mur à cette distance au plus. */
const PORTEE = 0.5
/** Depuis une course murale, il s'écarte moins et garde sa vitesse. */
const [DEHORS_LANCE, GARDE] = [0.87, 0.95]
/** Ce que la direction demandée ajoute le long du mur, en m/s. */
const LE_LONG = 5
/** Le temps où il file droit après l'appui, pour ne pas revenir tout de suite contre le même mur. */
const VERROU_MIN = 0.16
const VERROU_MAX = 0.5
/** Avant ce temps, un deuxième appui ne compte pas encore. */
const ELOIGNEMENT = 0.12

/** Espace contre un mur, en l'air : il le repousse des pieds et repart de l'autre côté. */
export const appuiMural: Mouvement = {
  nom: 'appui mural',
  rend: true,
  mur: true,

  peutCommencer: (jeu) =>
    jeu.sautDemande > 0 && !jeu.corps.auSol && jeu.tempsDepuisLeBord > jeu.reglages.saut.tolApres && murARepousser(jeu) !== null,

  commencer(jeu) {
    const { corps, appui, ordres, reglages } = jeu
    const mur = murARepousser(jeu)
    if (mur) {
      appui.nx = mur.x
      appui.nz = mur.z
      jeu.murGrimpe = memeFace(jeu, jeu.murGrimpe, mur) ? jeu.murGrimpe : null
      jeu.murCouru = faceDe(jeu, mur)
    }
    const { nx, nz } = appui
    const lance = jeu.precedent === 'course murale'
    const dehors = reglages.parkour.rebondLoin * (lance ? DEHORS_LANCE : 1)
    // Le long du mur : la vitesse qu'il a déjà, ou celle qu'il demande.
    const [tx, tz] = [nz, -nx]
    const vitesse = corps.vx * tx + corps.vz * tz
    const voulu = ordres.force > 0 ? (ordres.x * tx + ordres.z * tz) * LE_LONG : 0
    const leLong = lance ? vitesse * GARDE : Math.abs(vitesse) > Math.abs(voulu) ? vitesse : voulu
    corps.vx = nx * dehors + tx * leLong
    corps.vz = nz * dehors + tz * leLong
    corps.vy = reglages.parkour.rebondHaut
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.verrouiller(VERROU_MIN, pousseVers(jeu, nx, nz) > -0.2 ? VERROU_MAX : VERROU_MIN)
    jeu.rebondit = true
    jeu.signaler({ nom: 'rebond' })
  },

  avancer(jeu, dt) {
    if (jeu.sautDemande > 0 && jeu.depuisDebut > ELOIGNEMENT && murARepousser(jeu)) return 'appui mural'
    return monter(jeu, dt, true)
  },
}

function murARepousser(jeu: Jeu): Mur | null {
  return murAPortee(jeu, PORTEE)
}
