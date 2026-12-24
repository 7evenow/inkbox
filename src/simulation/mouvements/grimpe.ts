import type { Mur } from '../terrain'
import type { Jeu } from '../jeu'
import { chercherMur } from '../abords'
import { faceDe, memeFace, pousseVers, rebordVoulu, vaVers } from './au-mur'
import type { Mouvement } from './contrat'

/** Face au mur, à cet angle près. Plus de biais, il court le long. */
const DE_FACE = 0.75
/** Il pose le pied sur le mur à cette distance, un peu plus tôt s'il arrive vite. */
const PORTEE = 0.08
const AVANCE = 0.02
/** Au sol, il faut arriver avec cet élan. En l'air, il suffit de pousser vers le mur. */
const ELAN_MIN = 3
/** Ce que ses mains atteignent en grimpant. */
const ALLONGE = 2.25
/** Sa vitesse de montée : forte au départ, puis elle s'épuise. */
const DEPART = 8.8
const FIN = 1.2
/** Ce qu'il lui reste d'élan le long du mur s'use, par seconde. */
const USURE = 6

const portee = (vitesse: number): number => PORTEE + vitesse * AVANCE

/** Un grand mur en face : il fait quelques pas à la verticale, jusqu'au rebord s'il est à portée. */
export const grimpe: Mouvement = {
  nom: 'grimpe',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => murAGrimper(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    const mur = murAGrimper(jeu)!
    jeu.murGrimpe = faceDe(jeu, mur)
    appui.nx = mur.x
    appui.nz = mur.z
    appui.allure = corps.vitesse
    corps.quitterLeSol()
    jeu.signaler({ nom: 'prise', genre: 'mur' })
  },

  avancer(jeu, dt) {
    const { corps, appui, terrain, depuisDebut, reglages } = jeu
    const { nx, nz } = appui
    if (jeu.sautDemande > 0) return 'appui mural'
    if (jeu.lache || pousseVers(jeu, nx, nz) <= 0) return 'chute'

    // La durée donne la hauteur : une montée de plus en plus lente, dont on connaît le total.
    const duree = (2 * reglages.parkour.grimpe) / (DEPART + FIN)
    if (depuisDebut >= duree) return 'contre le mur'
    const montee = DEPART + ((FIN - DEPART) * depuisDebut) / duree
    const leLong = (corps.vx * nz - corps.vz * nx) * Math.exp(-USURE * dt)
    // Il finit de rejoindre le mur sur sa lancée, puis s'y plaque.
    const versLeMur = corps.auMur ? 1 : Math.max(1, appui.allure)
    corps.vx = nz * leLong - nx * versLeMur
    corps.vz = -nx * leLong - nz * versLeMur
    corps.vy = montee
    corps.voler(terrain, 0, reglages.saut.chuteMax, dt)
    jeu.tournerVers(-nx, -nz, dt)
    if (corps.vy < montee) return 'chute'
    if (rebordVoulu(jeu, ALLONGE)) return 'hisser'
    return chercherMur(terrain, corps, portee(appui.allure) + 0.1) ? null : 'chute'
  },
}

function murAGrimper(jeu: Jeu): Mur | null {
  const { corps, terrain, ordres } = jeu
  if (ordres.force === 0 || jeu.lache || (corps.auSol && jeu.sautDemande > 0)) return null
  const mur = chercherMur(terrain, corps, portee(corps.vitesse), (nx, nz) => pousseVers(jeu, nx, nz) > DE_FACE)
  if (!mur || mur.coin || memeFace(jeu, jeu.murGrimpe, mur)) return null
  return vaVers(jeu, mur.x, mur.z) > (corps.auSol ? ELAN_MIN : 0) ? mur : null
}
