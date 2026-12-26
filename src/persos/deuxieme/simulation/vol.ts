import { approcher } from '../../../commun/maths'
import { dirigerEnLair, seRecevoir } from '../../../simulation/mouvements/en-lair'
import type { Jeu, Mouvement } from './jeu'

/** Ses paumes crépitent sans arrêt, et claquent plus fort tous les tant à peu près, en secondes. */
const CADENCE = 0.32
/** Vers là où il pousse, elles la portent en avant, en m/s². */
const POUSSEE = 26
/** Trop près du sol, sans monter, un appui attend plutôt de le toucher. */
const [RAS_DU_SOL, MONTE] = [0.2, 2]

/** Espace pressé en l'air et encore enfoncé : un appui bref sera un second saut, un appui gardé la fait voler. */
export function appuiPourVoler(jeu: Jeu): boolean {
  const { corps, ordres, pouvoirs } = jeu
  if (!jeu.appuiNeuf || !ordres.sautGarde || ordres.glisseGarde || corps.auSol || pouvoirs.resteDeVol <= 0) return false
  return corps.vy > MONTE || jeu.hauteurDuSol() > RAS_DU_SOL
}

/** Il l'a gardé assez longtemps : elle vole. */
export const veutVoler = (jeu: Jeu): boolean => jeu.sautDemande <= 0 && appuiPourVoler(jeu)

/** Espace gardé en l'air : des explosions sous ses paumes la portent et la font monter, le temps que dure sa réserve. */
export const vol: Mouvement = {
  nom: 'vol',
  vol: true,
  peutCommencer: veutVoler,

  commencer(jeu) {
    jeu.appuiNeuf = false
    jeu.pouvoirs.avantUnCoup = 0
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs, reglages } = jeu
    const { montee, force: poussee, allure } = pouvoirs.reglages.vol
    if (!ordres.sautGarde || ordres.glisseGarde || pouvoirs.resteDeVol <= 0) return corps.vy > 0 ? 'envol' : 'chute'
    pouvoirs.resteDeVol -= dt
    const force = pouvoirs.claquer(CADENCE, dt)
    if (force !== null) {
      const penche = Math.min(0.6, corps.vitesse * 0.035)
      jeu.signaler({ nom: 'explosion', genre: 'vol', dx: Math.sin(corps.direction) * penche, dy: Math.sqrt(1 - penche ** 2), dz: Math.cos(corps.direction) * penche, force, tour: 0 })
    }
    dirigerEnLair(jeu, dt)
    if (ordres.force > 0 && corps.vitesse < allure * ordres.force) corps.filer(corps.direction, Math.min(allure * ordres.force, corps.vitesse + POUSSEE * dt))
    // Plus vite que son vol, elle ne perd que ce que lui prend son poids.
    const but = approcher(corps.vy, montee, (corps.vy > montee ? reglages.saut.montee : poussee) * dt)
    const choc = corps.voler(jeu.terrain, (corps.vy - but) / dt, reglages.saut.chuteMax, dt)
    // Tant qu'elles la portent, elle ne tombe plus.
    if (corps.vy >= 0) jeu.tempsEnLAir = 0
    return choc === null ? null : seRecevoir(jeu, choc)
  },
}
