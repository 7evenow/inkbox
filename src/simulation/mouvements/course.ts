import { angleCourt, approcher, borner, enRadians, melanger, palier } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { freiner, perdreElan, PETITE_VITESSE, pivoter, suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'

/** Gain de vitesse entre la croisière et la vitesse lancée, en m/s². */
const POUSSEE_ELAN = 9
/** Perte de vitesse quand le manche n'est plus poussé à fond, en m/s². */
const RETENUE = 7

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
  const { corps, ordres } = jeu
  const regles = jeu.reglages.course
  let { x, z, force } = ordres

  // Contre un mur, il le longe au lieu de pousser dedans.
  const versLeMur = corps.auMur ? -(x * corps.murX + z * corps.murZ) : 0
  if (versLeMur > 0) {
    x += corps.murX * versLeMur
    z += corps.murZ * versLeMur
    force *= palier(0.05, 0.6, Math.hypot(x, z))
  }

  const voulu = Math.hypot(x, z) > 1e-3 ? Math.atan2(x, z) : corps.cap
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

  const but = melanger(regles.croisiere, regles.lancee, jeu.elan) * force
  if (vitesse < but) {
    const poussee = vitesse < 5 ? regles.depart : vitesse < regles.croisiere ? regles.relance : POUSSEE_ELAN
    vitesse = Math.min(but, vitesse + poussee * dt)
  } else {
    // Au-dessus de sa vitesse lancée, il ralentit à peine. S'il en demande moins, il se range plus vite.
    vitesse = Math.max(but, vitesse - (aFond ? regles.usure : RETENUE) * dt)
  }

  corps.filer(direction, vitesse)
  pivoter(jeu, direction, dt)
}

function ralentir(jeu: Jeu, dt: number): void {
  // Les derniers mètres se freinent un peu plus fort : l'arrêt est net.
  freiner(jeu, jeu.reglages.course.freinage * (jeu.corps.vitesse > 3 ? 1 : 1.25), dt)
}
