import { angleCourt, borner } from '../../commun/maths'
import type { Jeu } from '../jeu'

/** Vitesse à laquelle le regard suit la trajectoire, en radians par seconde. */
const PIVOT_EN_LAIR = 9
/** Sans direction demandée, la vitesse s'use un peu dans l'air. */
const FROTTEMENT = 0.9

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
    const ecart = angleCourt(Math.atan2(corps.vx, corps.vz) - corps.cap)
    corps.cap += borner(ecart, -PIVOT_EN_LAIR * dt, PIVOT_EN_LAIR * dt)
  }
}

/** Touche le sol : prévient le reste du jeu et rend la main à la course, sans perdre de vitesse. */
export function seRecevoir(jeu: Jeu, choc: number): string {
  jeu.signaler({ nom: 'reception', choc })
  return 'course'
}
