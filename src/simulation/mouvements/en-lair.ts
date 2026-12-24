import { angleCourt, borner } from '../../commun/maths'
import type { Reglages } from '../../reglages'
import type { GenreDeSaut, Jeu } from '../jeu'
import { vaCasser } from './jambes'
import { vaRouler } from './roulade'

/** Vitesse à laquelle le regard suit la trajectoire, en radians par seconde. */
const PIVOT_EN_LAIR = 9
/** Sans direction demandée, la vitesse s'use un peu dans l'air. */
const FROTTEMENT = 0.9
/** Autour du sommet, sous cette vitesse verticale, un saut porté flotte. */
const FLOTTEMENT = 2.3
/** Un appui gardé en l'air le fait planer, sauf s'il est déjà plus près du sol que ça sans monter à cette vitesse. */
const [RAS_DU_SOL, MONTE] = [0.2, 2]

/** Espace vient d'être pressé, et il touche le sol ou vient de quitter un bord. Sous un plafond bas, il attend. */
export function peutSauter({ corps, terrain, reglages, sautDemande, tempsDepuisLeBord }: Jeu): boolean {
  const auBord = tempsDepuisLeBord <= reglages.saut.tolApres
  return sautDemande > 0 && (corps.auSol || auBord) && corps.peutSeRelever(terrain)
}

/** Espace pressé en l'air et encore enfoncé : un appui bref sera un second saut, un appui gardé le fait planer. */
export function appuiPourPlaner(jeu: Jeu): boolean {
  const { corps, ordres } = jeu
  if (!jeu.appuiNeuf || !ordres.sautGarde || ordres.glisseGarde || corps.auSol || jeu.jets <= 0) return false
  return corps.vy > MONTE || jeu.hauteurDuSol() > RAS_DU_SOL
}

/** Il l'a gardé assez longtemps : il veut planer. */
export const appuiGarde = (jeu: Jeu): boolean => jeu.sautDemande <= 0 && appuiPourPlaner(jeu)

/** Quitte le sol. Sauter sur une montée porte plus haut. */
export function decoller(jeu: Jeu, impulsion: number, genre: GenreDeSaut): void {
  const { corps } = jeu
  const elan = corps.auSol ? Math.max(0, corps.vy) * (jeu.reglages.saut.elanPente / 100) : 0
  corps.vy = impulsion + elan
  corps.quitterLeSol()
  jeu.sautDemande = 0
  jeu.appuiNeuf = false
  jeu.tempsDepuisLeBord = Infinity
  jeu.signaler({ nom: 'saut', genre, bonds: jeu.bonds })
}

/** Le vol d'un saut. `porte` : il va au bout de sa montée, un peu suspendu au sommet. Sinon, elle est coupée court. */
export function monter(jeu: Jeu, dt: number, porte: boolean): string | null {
  const { corps } = jeu
  if (appuiGarde(jeu)) return 'planer'
  const regles = jeu.reglages.saut
  dirigerEnLair(jeu, dt)
  const choc = corps.voler(jeu.terrain, graviteEnVol(regles, corps.vy, porte), regles.chuteMax, dt)
  if (choc !== null) return seRecevoir(jeu, choc)
  return corps.vy < -FLOTTEMENT ? 'chute' : null
}

export function graviteEnVol(regles: Reglages['saut'], vy: number, porte: boolean): number {
  if (vy > FLOTTEMENT) return regles.montee + (porte ? 0 : regles.appuiCourt)
  return porte ? regles.sommet : regles.chute
}

/** Corrige la trajectoire en l'air, sans faire perdre la vitesse déjà prise. */
export function dirigerEnLair(jeu: Jeu, dt: number): void {
  const { corps, ordres } = jeu
  if (jeu.verrou > 0) {
    // Il vient d'être lancé : il file droit.
  } else if (ordres.force > 0) {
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
  const hauteur = jeu.hauteurDeChute
  const casse = vaCasser(jeu, hauteur)
  jeu.signaler({ nom: 'reception', choc, amortie: !casse && vaRouler(jeu, hauteur), casse })
  return 'course'
}
