import { angleCourt, borner } from '../../commun/maths'
import type { GenreDeSaut, Jeu } from '../jeu'
import { vaRouler } from './roulade'

/** Vitesse à laquelle le regard suit la trajectoire, en radians par seconde. */
const PIVOT_EN_LAIR = 9
/** Sans direction demandée, la vitesse s'use un peu dans l'air. */
const FROTTEMENT = 0.9
/** Autour du sommet, sous cette vitesse verticale, il flotte si Espace est gardé. */
const FLOTTEMENT = 2.3

/** Espace vient d'être pressé, et il touche le sol ou vient de quitter un bord. Sous un plafond bas, il attend. */
export function peutSauter({ corps, terrain, reglages, sautDemande, tempsDepuisLeBord }: Jeu): boolean {
  const auBord = tempsDepuisLeBord <= reglages.saut.tolApres
  return sautDemande > 0 && (corps.auSol || auBord) && corps.peutSeRelever(terrain)
}

/** Quitte le sol. Sauter sur une montée porte plus haut. */
export function decoller(jeu: Jeu, impulsion: number, genre: GenreDeSaut): void {
  const { corps } = jeu
  const elan = corps.auSol ? Math.max(0, corps.vy) * (jeu.reglages.saut.elanPente / 100) : 0
  corps.vy = impulsion + elan
  corps.quitterLeSol()
  jeu.sautDemande = 0
  jeu.tempsDepuisLeBord = Infinity
  jeu.signaler({ nom: 'saut', genre, bonds: jeu.bonds })
}

/** Le vol d'un saut : plus haut si Espace est gardé, et un peu suspendu au sommet. `coupe` : ce qui freine la montée sinon. */
export function monter(jeu: Jeu, dt: number, coupe = jeu.reglages.saut.appuiCourt): string | null {
  const { corps, ordres } = jeu
  const regles = jeu.reglages.saut
  dirigerEnLair(jeu, dt)
  let gravite: number
  if (corps.vy > FLOTTEMENT) gravite = regles.montee + (ordres.sautGarde ? 0 : coupe)
  else gravite = ordres.sautGarde ? regles.sommet : regles.chute
  const choc = corps.voler(jeu.terrain, gravite, regles.chuteMax, dt)
  if (choc !== null) return seRecevoir(jeu, choc)
  return corps.vy < -FLOTTEMENT ? 'chute' : null
}

/** Corrige la trajectoire en l'air, sans faire perdre la vitesse déjà prise. */
export function dirigerEnLair(jeu: Jeu, dt: number): void {
  const { corps, ordres } = jeu
  if (ordres.force > 0) {
    const but = Math.max(corps.vitesse, jeu.reglages.course.croisiere * ordres.force)
    const ex = ordres.x * but - corps.vx
    const ez = ordres.z * but - corps.vz
    const ecart = Math.hypot(ex, ez)
    if (ecart > 0) {
      const pas = Math.min(1, (jeu.reglages.saut.controle * dt) / ecart)
      corps.vx += ex * pas
      corps.vz += ez * pas
    }
  } else {
    const reste = Math.exp(-FROTTEMENT * dt)
    corps.vx *= reste
    corps.vz *= reste
  }
  if (corps.vitesse > 1) {
    const ecart = angleCourt(corps.direction - corps.cap)
    corps.cap += borner(ecart, -PIVOT_EN_LAIR * dt, PIVOT_EN_LAIR * dt)
  }
}

/** Touche le sol : prévient le reste du jeu et rend la main à la course, sans perdre de vitesse. */
export function seRecevoir(jeu: Jeu, choc: number): string {
  jeu.choc = choc
  jeu.depuisReception = 0
  jeu.signaler({ nom: 'reception', choc, amortie: vaRouler(jeu, choc) })
  return 'course'
}
