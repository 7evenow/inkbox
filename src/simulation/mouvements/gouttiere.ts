import { approcher } from '../../commun/maths'
import { RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import type { PriseDroite } from '../prises'
import { pousseVers, rebordVoulu } from './au-mur'
import type { Mouvement } from './contrat'

/** Il l'attrape à cette distance sur le côté, et devant. */
const DE_COTE = 0.75
const DEVANT = 0.42
/** Son corps se tient à cette distance du tuyau. */
const ECART = 0.27
/** Il lui faut du tuyau au-dessus de la tête pour s'y accrocher. */
const MAINS = 1.5
/** Il descend un peu plus vite qu'il ne monte. */
const DESCENTE = 1.35
const REACTION = 70

/** Une gouttière contre un mur : il y grimpe tant qu'il pousse vers elle. */
export const gouttiere: Mouvement = {
  nom: 'gouttière',
  tient: true,

  peutCommencer: (jeu) => gouttiereAPortee(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    const { x, z, nx, nz, bas, haut, rayon } = gouttiereAPortee(jeu)!
    Object.assign(appui, { x: x + nx * (rayon + ECART), z: z + nz * (rayon + ECART), nx, nz, bas, haut, allure: corps.vitesse })
    corps.quitterLeSol()
    jeu.signaler({ nom: 'prise', genre: 'gouttiere' })
  },

  avancer(jeu, dt) {
    const { corps, appui, terrain, reglages } = jeu
    if (jeu.sautDemande > 0) return 'appui mural'
    if (jeu.lache) return 'chute'
    const pousse = pousseVers(jeu, appui.nx, appui.nz)
    const vitesse = reglages.parkour.gouttiere
    const voulue = pousse > 0.3 ? vitesse : pousse < -0.3 ? -vitesse * DESCENTE : 0
    const montee = approcher(corps.vy, voulue, REACTION * dt)
    const y = Math.min(corps.y + montee * dt, Math.max(corps.y, appui.haut - MAINS))
    corps.tenir(appui.x, y, appui.z, 0, y - corps.y, 0, dt)
    jeu.tournerVers(-appui.nx, -appui.nz, dt)
    if (rebordVoulu(jeu, 2.25)) return 'hisser'
    const sol = montee < 0 ? terrain.sol(corps.x, corps.z, RAYON_PIEDS, y + 0.1) : null
    if (sol && sol.hauteur >= y) {
      corps.prendrePied(sol)
      return 'course'
    }
    return y + MAINS < appui.bas ? 'chute' : null
  },
}

function gouttiereAPortee(jeu: Jeu): PriseDroite | null {
  const { corps, prises, ordres } = jeu
  if (ordres.force === 0 || jeu.lache || (corps.auSol && jeu.sautDemande > 0)) return null
  for (const prise of prises.gouttieres) {
    const { x, z, nx, nz, bas, haut } = prise
    if (corps.y + MAINS < bas || corps.y + MAINS + 0.3 > haut) continue
    const [ex, ez] = [corps.x - x, corps.z - z]
    const devant = ex * nx + ez * nz
    if (devant < 0 || devant > DEVANT + corps.vitesse * 0.03 || Math.abs(ex * nz - ez * nx) > DE_COTE) continue
    if (pousseVers(jeu, nx, nz) > 0.6) return prise
  }
  return null
}
