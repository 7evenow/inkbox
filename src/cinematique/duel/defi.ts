import { lireLesMouvements, type Mouvements } from '../../affichage/moule'
import type { AFaire } from '../../simulation/pouvoirs'
import { TOUCHE } from '../rendez-vous'
import { ARENE } from './partition'

/** Assez près du milieu du toit, et presque arrêté, pour le défier. En mètres, et en mètres par seconde. */
const [PRES, LENT] = [12, 2]

/** Tout ce qu'ils jouent sur le toit : les mouvements de la scène, ceux de la première cinématique, et ce que font les mannequins quand on les frappe. */
export async function lireLesGestesDuDuel(): Promise<Mouvements> {
  const tous = await Promise.all([
    lireLesMouvements(() => import('../../affichage/mannequin.glb?inline')),
    lireLesMouvements(() => import('../gestes.glb?inline')),
    lireLesMouvements(() => import('./gestes.glb?inline')),
    // Ce qui se rejoue sur le même toit à la fin de la seconde phase : la mue.
    lireLesMouvements(() => import('../mue/gestes.glb?inline')),
    lireLesMouvements(() => import('../final/gestes.glb?inline')),
    lireLesMouvements(() => import('../fuite/gestes.glb?inline')),
  ])
  return { animations: new Map(tous.flatMap(({ animations }) => [...animations])), infos: Object.assign({}, ...tous.map(({ infos }) => infos)) }
}

/** La touche à montrer quand il est sur le toit, là où la scène se joue. Null partout ailleurs. */
export function defier(lui: { x: number; y: number; z: number; auSol: boolean; vitesse: number }): AFaire | null {
  const sur = lui.auSol && lui.vitesse < LENT && Math.abs(lui.y - ARENE.y) < 0.6 && Math.hypot(lui.x - ARENE.x, lui.z - ARENE.z) < PRES
  return sur ? { x: lui.x, y: lui.y + 2.2, z: lui.z, manette: TOUCHE.manette, clavier: 'F' } : null
}
