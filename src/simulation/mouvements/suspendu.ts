import { chercherRebord, type Rebord } from '../abords'
import { MAINS_LEVEES, RAYON } from '../corps'
import type { Jeu } from '../jeu'
import { DECOLLE, pousseVers } from './au-mur'
import type { Mouvement } from './contrat'

/** Il attrape un rebord quand ses mains en sont à cette hauteur-là, au-dessus de ses pieds. */
const [PLUS_BAS, PLUS_HAUT] = [1.35, 2.1]
/** Il monte encore trop vite pour s'accrocher. */
const TROP_VITE = 1
const PORTEE = 0.3

/** En l'air, sans rien demander, il se rattrape au rebord qui lui fait face. */
export const suspendu: Mouvement = {
  nom: 'suspendu',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => rebordDevant(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    Object.assign(appui, rebordDevant(jeu)!)
    appui.allure = corps.vitesse
    corps.quitterLeSol()
    jeu.signaler({ nom: 'prise', genre: 'rebord' })
  },

  avancer(jeu, dt) {
    const { corps, appui } = jeu
    const { x, y, z, nx, nz } = appui
    const pousse = pousseVers(jeu, nx, nz)
    if (jeu.lache) return 'chute'
    if (jeu.sautDemande > 0 && (pousse < -0.3 || !appui.libre)) return 'appui mural'
    if (appui.libre && (pousse > 0.4 || jeu.sautDemande > 0)) return 'hisser'
    corps.tenir(x + nx * RAYON, y - MAINS_LEVEES, z + nz * RAYON, 0, 0, 0, dt)
    jeu.tournerVers(-nx, -nz, dt)
    return null
  },
}

function rebordDevant(jeu: Jeu): Rebord | null {
  const { corps, terrain, ordres } = jeu
  if (corps.auSol || corps.vy > TROP_VITE || jeu.lache) return null
  const rebord = chercherRebord(terrain, corps, Math.sin(corps.cap), Math.cos(corps.cap), PORTEE, PLUS_BAS, PLUS_HAUT)
  if (!rebord) return null
  // S'il demande à aller ailleurs, il passe son chemin.
  if (ordres.force > 0 && pousseVers(jeu, rebord.nx, rebord.nz) < 0.4) return null
  return jeu.hauteurDuSol() > DECOLLE ? rebord : null
}
