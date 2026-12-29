/** Les plans écrits d'une partition, dits en prises : ce que l'éditeur ouvre pour les corriger, à l'identique. */
import type { PointDePrise, Prise } from '../film/format'
import type { Partition, Vise } from './partition'

/** Sur qui est posé ce point : on la sonde avec lui loin d'un côté, et elle dix fois plus loin. */
function point(vise: Vise): PointDePrise {
  if (typeof vise !== 'function') return ['monde', ...vise]
  const [a, h, b] = vise({ lui: [1000, 0, 0], elle: [10000, 0, 0] })
  const rond = (v: number): number => Math.round(v * 1000) / 1000
  if (a > 8000) return ['elle', rond(a - 10000), h, b]
  if (a > 4000) return ['deux', rond(a - 5500), h, b]
  if (a > 800) return ['lui', rond(a - 1000), h, b]
  return ['monde', a, h, b]
}

/** Deux prises par plan qui bouge, une par plan fixe, et une coupe d'un plan au suivant. */
export function prisesDesPlans(P: Partition): Prise[] {
  return P.PLANS.flatMap((plan, i) => {
    const vise = point(plan.vise)
    const debut: Prise = { t: plan.de, oeil: point(plan.oeil), vise, champ: plan.champ, ...(i > 0 ? { coupe: true } : {}) }
    return plan.puis ? [debut, { t: P.PLANS[i + 1]?.de ?? P.FIN, oeil: point(plan.puis), vise, champ: plan.champ, allure: 'douce' as const }] : [debut]
  })
}
