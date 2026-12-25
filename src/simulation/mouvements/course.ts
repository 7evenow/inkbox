import { angleCourt, approcher, borner, enRadians, melanger } from '../../commun/maths'
import { enGlissant } from '../combat/flaque'
import type { Jeu } from '../jeu'
import { freiner, perdreElan, PETITE_VITESSE, pivoter, routeVoulue, suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'

/** Gain de vitesse entre la croisière et la vitesse lancée, en m/s². */
const POUSSEE_ELAN = 9
/** Perte de vitesse quand le manche n'est plus poussé à fond, en m/s². */
const RETENUE = 7
/** Bien plus vite que sa course normale, il freine plus fort d'autant pour s'arrêter. */
const FREINE_L_ENCRE = 2.2

/** Courir, tourner, s'arrêter. */
export const course: Mouvement = {
  nom: 'course',

  peutCommencer: (jeu) => jeu.corps.auSol,

  commencer() {},

  avancer(jeu, dt) {
    if (jeu.ordres.force > 0) courir(jeu, dt)
    else ralentir(jeu, dt)
    return suivreLeSol(jeu, dt)
  },
}

function courir(jeu: Jeu, dt: number): void {
  const { corps } = jeu
  const regles = jeu.reglages.course
  const { voulu, force } = routeVoulue(jeu)
  const glisse = enGlissant(jeu)
  let vitesse = corps.vitesse
  let direction = vitesse > PETITE_VITESSE ? corps.direction : voulu

  // Plus il va vite, plus ses courbes sont larges.
  const lancement = borner((vitesse - PETITE_VITESSE) / Math.max(1, regles.lancee - PETITE_VITESSE), 0, 1)
  const rotation = enRadians(melanger(regles.virageLent, regles.virageLance, lancement))
  const virage = borner(angleCourt(voulu - direction), -rotation * dt, rotation * dt)
  direction += virage
  vitesse *= 1 - (regles.perteVirage / 100) * (Math.abs(virage) / (Math.PI / 2))

  // L'élan monte tant qu'il court à fond. La vitesse gagnée ailleurs, en glissant par exemple, en fait partie.
  const aFond = force > 0.9
  if (aFond && vitesse > regles.croisiere * 0.92) {
    const gagne = (vitesse - regles.croisiere) / Math.max(0.1, regles.lancee - regles.croisiere)
    jeu.elan = approcher(Math.max(jeu.elan, borner(gagne, 0, 1)), 1, dt / regles.dureeElan)
  } else perdreElan(jeu, dt)

  const but = melanger(regles.croisiere, regles.lancee, jeu.elan) * force * glisse
  if (vitesse < but) {
    const poussee = vitesse < 5 ? regles.depart : vitesse < regles.croisiere ? regles.relance : POUSSEE_ELAN * glisse ** 3
    vitesse = Math.min(but, vitesse + poussee * dt)
  } else {
    // Au-dessus de sa vitesse lancée, il ralentit à peine. S'il en demande moins, il se range plus vite.
    // Sorti de sa course d'encre, il revient plus vite à la sienne.
    const usure = vitesse > regles.record ? jeu.reglages.pouvoirs.encreFrein : regles.usure
    vitesse = Math.max(but, vitesse - (aFond ? usure : Math.max(usure, RETENUE)) * dt)
  }

  corps.filer(direction, vitesse)
  pivoter(jeu, direction, dt)
}

function ralentir(jeu: Jeu, dt: number): void {
  // Les derniers mètres se freinent un peu plus fort : l'arrêt est net.
  const { freinage, record } = jeu.reglages.course
  const { vitesse } = jeu.corps
  freiner(jeu, freinage * (vitesse > record ? FREINE_L_ENCRE : vitesse > 3 ? 1 : 1.25), dt)
}
