import { angleCourt, borner } from '../../commun/maths'
import type { Reglages } from '../../reglages'
import type { GenreDeSaut } from '../evenements'
import type { Jeu } from '../jeu'
import { vaRouler } from './roulade'

/** Vitesse à laquelle le regard suit la trajectoire, en radians par seconde. */
const PIVOT_EN_LAIR = 9
/** Sans direction demandée, la vitesse s'use un peu dans l'air. */
const FROTTEMENT = 0.9
/** Autour du sommet, sous cette vitesse verticale, un saut porté flotte. */
const FLOTTEMENT = 2.3
/** Prévoir sa chute : au plus fin, et pas plus loin que ça, en secondes. */
const [PAS_PREVU, LOIN] = [1 / 60, 8]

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
  jeu.appuiNeuf = false
  jeu.tempsDepuisLeBord = Infinity
  jeu.signaler({ nom: 'saut', genre, bonds: jeu.bonds })
}

/** Le vol d'un saut. `porte` : il va au bout de sa montée, un peu suspendu au sommet. Sinon, elle est coupée court. */
export function monter(jeu: Jeu, dt: number, porte: boolean): string | null {
  const { corps } = jeu
  const suite = jeu.pouvoirs.suiteDuSaut(jeu)
  if (suite) return suite
  const regles = jeu.reglages.saut
  dirigerEnLair(jeu, dt)
  const choc = corps.voler(jeu.terrain, jeu.pouvoirs.pesanteur(jeu, graviteEnVol(regles, corps.vy, porte)), jeu.pouvoirs.chuteAuPlus(jeu), dt)
  if (choc !== null) return seRecevoir(jeu, choc)
  return corps.vy < -FLOTTEMENT ? 'chute' : null
}

export function graviteEnVol(regles: Reglages['saut'], vy: number, porte: boolean): number {
  if (vy > FLOTTEMENT) return regles.montee + (porte ? 0 : regles.appuiCourt)
  return porte ? regles.sommet : regles.chute
}

/** S'il se laisse tomber d'ici à cette vitesse verticale, dans combien de temps il aura descendu de tant, en secondes. */
export function tempsDeChute(jeu: Jeu, vy: number, hauteur: number): number {
  const { chute } = jeu.reglages.saut
  const reste = Math.max(0, hauteur)
  if (jeu.pouvoirs.pesanteur(jeu, chute, 0) === chute) return (vy + Math.sqrt(vy ** 2 + 2 * chute * reste)) / chute
  // Son poids change en chemin : on suit sa courbe pas à pas.
  let [y, temps] = [reste, 0]
  while (temps < LOIN) {
    const pas = Math.max(PAS_PREVU, temps * 0.05)
    const apres = Math.max(vy - jeu.pouvoirs.pesanteur(jeu, graviteEnVol(jeu.reglages.saut, vy, vy > -FLOTTEMENT), vy) * pas, Math.min(vy, -jeu.pouvoirs.chuteAuPlus(jeu)))
    const descend = (-(vy + apres) / 2) * pas
    if (descend >= y) return temps + (pas * y) / (descend || 1)
    y -= descend
    vy = apres
    temps += pas
  }
  return LOIN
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
    const reste = Math.exp(-FROTTEMENT * jeu.pouvoirs.usure(jeu) * dt)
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
  const aSaFacon = jeu.pouvoirs.retombeASaFacon(jeu, hauteur)
  jeu.signaler({ nom: 'reception', choc, amortie: !aSaFacon && vaRouler(jeu, hauteur), aSaFacon })
  return 'course'
}
