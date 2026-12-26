import { melanger, palier } from '../../../../commun/maths'
import { dirigerEnLair, seRecevoir } from '../../../../simulation/mouvements/en-lair'
import type { Jeu, Mouvement } from '../jeu'

/** Dans la foulée d'un saut, les jets ne partent pas plus près du sol. */
const HAUTEUR_MIN = 1.3
/** À la fin, les jets faiblissent pendant ce temps, en secondes, jusqu'à cette vitesse de descente. */
const [FAIBLIT, FAIBLE] = [0.35, 9]
/** Vers là où il pousse, ils le portent en avant, en m/s². */
const POUSSEE = 16
/** Sous cette vitesse de descente, sa chute est oubliée : il se pose en douceur. */
const EN_DOUCEUR = 6

/** Un appui gardé en l'air le fait planer, sauf s'il est déjà plus près du sol que ça sans monter à cette vitesse. */
const [RAS_DU_SOL, MONTE] = [0.2, 2]

/** Espace pressé en l'air et encore enfoncé : un appui bref sera un second saut, un appui gardé le fait planer. */
export function appuiPourPlaner(jeu: Jeu): boolean {
  const { corps, ordres } = jeu
  if (!jeu.appuiNeuf || !ordres.sautGarde || ordres.glisseGarde || corps.auSol || jeu.pouvoirs.jets <= 0) return false
  return corps.vy > MONTE || jeu.hauteurDuSol() > RAS_DU_SOL
}

/** Il l'a gardé assez longtemps : il veut planer. */
export const appuiGarde = (jeu: Jeu): boolean => jeu.sautDemande <= 0 && appuiPourPlaner(jeu)

/** Espace gardé en l'air : des jets d'encre sortent de ses mains, freinent sa chute et le portent en avant. */
export const planer: Mouvement = {
  nom: 'planer',
  vol: true,

  peutCommencer(jeu) {
    const { corps, ordres } = jeu
    const { reglages } = jeu.pouvoirs
    if (corps.auSol || !ordres.sautGarde || ordres.glisseGarde || jeu.pouvoirs.jets <= 0 || jeu.sautDemande > 0) return false
    if (appuiGarde(jeu)) return true
    // Juste après le sommet du saut. Lâcher Espace avant laisse le saut tel quel.
    return corps.vy < -reglages.planer.depart && jeu.hauteurDuSol() > HAUTEUR_MIN
  },

  commencer(jeu) {
    jeu.appuiNeuf = false
    jeu.signaler({ nom: 'planer', genre: 'départ' })
  },

  finir(jeu) {
    jeu.signaler({ nom: 'planer', genre: 'fin' })
  },

  avancer(jeu, dt) {
    const { corps, ordres, reglages, pouvoirs } = jeu
    const { descente, frein, allure } = pouvoirs.reglages.planer
    if (!ordres.sautGarde || ordres.glisseGarde || jeu.pouvoirs.jets <= 0) return 'chute'
    const monte = corps.vy > 0
    if (!monte) jeu.pouvoirs.jets -= dt
    dirigerEnLair(jeu, dt)
    if (ordres.force > 0 && corps.vitesse < allure * ordres.force) corps.filer(corps.direction, Math.min(allure * ordres.force, corps.vitesse + POUSSEE * dt))

    const but = -melanger(descente, Math.max(descente, FAIBLE), palier(FAIBLIT, 0, jeu.pouvoirs.jets))
    const pousse = corps.vy < but ? Math.min(frein, (but - corps.vy) / dt) : -Math.min(monte ? reglages.saut.montee : reglages.saut.chute, (corps.vy - but) / dt)
    const choc = corps.voler(jeu.terrain, -pousse, reglages.saut.chuteMax, dt)
    if (corps.vy > -EN_DOUCEUR) {
      jeu.sommet = corps.y
      jeu.tempsEnLAir = 0
    }
    return choc === null ? null : seRecevoir(jeu, choc)
  },
}
