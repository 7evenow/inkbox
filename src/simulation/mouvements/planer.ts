import { melanger, palier } from '../../commun/maths'
import type { Mouvement } from './contrat'
import { dirigerEnLair, seRecevoir } from './en-lair'

/** Plus près du sol, les jets ne partent pas. */
const HAUTEUR_MIN = 1.3
/** À la fin, les jets faiblissent pendant ce temps, en secondes, jusqu'à cette vitesse de descente. */
const [FAIBLIT, FAIBLE] = [0.35, 9]
/** Vers là où il pousse, ils le portent en avant, en m/s². */
const POUSSEE = 16
/** Sous cette vitesse de descente, sa chute est oubliée : il se pose en douceur. */
const EN_DOUCEUR = 6

/** Espace gardé en l'air : des jets d'encre sortent de ses mains, freinent sa chute et le portent en avant. */
export const planer: Mouvement = {
  nom: 'planer',

  peutCommencer(jeu) {
    const { corps, ordres, reglages } = jeu
    if (corps.auSol || !ordres.sautGarde || ordres.glisseGarde || jeu.jets <= 0 || jeu.sautDemande > 0) return false
    // Juste après le sommet du saut. Lâcher Espace avant laisse le saut tel quel.
    return corps.vy < -reglages.planer.depart && jeu.hauteurDuSol() > HAUTEUR_MIN
  },

  commencer(jeu) {
    jeu.signaler({ nom: 'planer', genre: 'départ' })
  },

  avancer(jeu, dt) {
    const { corps, ordres, reglages } = jeu
    const { descente, frein, allure } = reglages.planer
    if (!ordres.sautGarde || ordres.glisseGarde || jeu.jets <= 0) return 'chute'
    jeu.jets -= dt
    dirigerEnLair(jeu, dt)
    if (ordres.force > 0 && corps.vitesse < allure * ordres.force) corps.filer(corps.direction, Math.min(allure * ordres.force, corps.vitesse + POUSSEE * dt))

    const but = -melanger(descente, Math.max(descente, FAIBLE), palier(FAIBLIT, 0, jeu.jets))
    const pousse = corps.vy < but ? Math.min(frein, (but - corps.vy) / dt) : -Math.min(reglages.saut.chute, (corps.vy - but) / dt)
    const choc = corps.voler(jeu.terrain, -pousse, reglages.saut.chuteMax, dt)
    if (corps.vy > -EN_DOUCEUR) {
      jeu.sommet = corps.y
      jeu.tempsEnLAir = 0
    }
    return choc === null ? null : seRecevoir(jeu, choc)
  },
}
