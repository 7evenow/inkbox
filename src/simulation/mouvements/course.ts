import { angleCourt, approcher, borner, enRadians, melanger, palier } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mouvement } from './contrat'

/** Sous cette vitesse, il part tout de suite dans la direction demandée. */
const PRESQUE_ARRETE = 0.6
/** Sous cette vitesse, il pivote sur place sans décrire de courbe. */
const PETITE_VITESSE = 2
/** Vitesse à laquelle le regard rejoint la direction de la course, en radians par seconde. */
const PIVOT = 26
/** Gain de vitesse entre la croisière et la vitesse lancée, en m/s². */
const POUSSEE_ELAN = 9
/** Perte d'élan quand il ralentit ou s'arrête, en secondes. */
const PERTE_ELAN = 0.6

/** Courir, tourner, s'arrêter. */
export const course: Mouvement = {
  nom: 'course',

  peutCommencer: (jeu) => jeu.corps.auSol,

  commencer() {},

  avancer(jeu, dt) {
    if (jeu.ordres.force > 0) courir(jeu, dt)
    else ralentir(jeu, dt)
    if (jeu.corps.suivreLeSol(jeu.terrain, dt)) return null
    jeu.tempsDepuisLeBord = 0
    return 'chute'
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
  let direction = vitesse > PRESQUE_ARRETE ? Math.atan2(corps.vx, corps.vz) : voulu

  // Plus il va vite, plus ses courbes sont larges.
  const lancement = borner((vitesse - PETITE_VITESSE) / Math.max(1, regles.lancee - PETITE_VITESSE), 0, 1)
  const rotation = vitesse < PETITE_VITESSE ? PIVOT : enRadians(melanger(regles.virageLent, regles.virageLance, lancement))
  const virage = borner(angleCourt(voulu - direction), -rotation * dt, rotation * dt)
  direction += virage
  vitesse *= 1 - (regles.perteVirage / 100) * (Math.abs(virage) / (Math.PI / 2))

  // L'élan monte tant qu'il court à fond.
  const aFond = force > 0.9 && vitesse > regles.croisiere * 0.92
  jeu.elan = approcher(jeu.elan, aFond ? 1 : 0, dt / (aFond ? regles.dureeElan : PERTE_ELAN))

  const but = melanger(regles.croisiere, regles.lancee, jeu.elan) * force
  if (vitesse < but) {
    const poussee = vitesse < 5 ? regles.depart : vitesse < regles.croisiere ? regles.relance : POUSSEE_ELAN
    vitesse = Math.min(but, vitesse + poussee * dt)
  } else {
    // Trop vite pour la demande : la vitesse gagnée ailleurs s'use lentement.
    vitesse = Math.max(but, vitesse - (vitesse > but + 2 ? 4.5 : 7) * dt)
  }

  corps.vx = Math.sin(direction) * vitesse
  corps.vz = Math.cos(direction) * vitesse
  corps.cap += borner(angleCourt(direction - corps.cap), -PIVOT * dt, PIVOT * dt)
}

function ralentir(jeu: Jeu, dt: number): void {
  const { corps } = jeu
  const avant = corps.vitesse
  jeu.elan = approcher(jeu.elan, 0, dt / PERTE_ELAN)
  if (avant === 0) return
  // Les derniers mètres se freinent un peu plus fort : l'arrêt est net.
  const freinage = jeu.reglages.course.freinage * (avant > 3 ? 1 : 1.25)
  const reste = Math.max(0, avant - freinage * dt) / avant
  corps.vx *= reste
  corps.vz *= reste
}
