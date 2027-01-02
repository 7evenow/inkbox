import { lireLesMouvements, type Mouvements } from '../../affichage/moule'
import CORRECTIONS_DU_MANNEQUIN from '../../affichage/mannequin.corrections.json'
import type { AFaire } from '../../simulation/pouvoirs'
import CORRECTIONS from '../corrections.json'
import { TOUCHE } from '../rendez-vous'
import { ARENE } from './partition'

/** Assez près du milieu du toit, et presque arrêté, pour le défier. En mètres, et en mètres par seconde. */
const [PRES, LENT] = [12, 2]

/** Tout ce qu'ils jouent sur le toit : les mouvements de la scène, ceux de la première cinématique, et ce que font les mannequins quand on les frappe. */
export async function lireLesGestesDuDuel(): Promise<Mouvements> {
  const tous = await Promise.all([
    lireLesMouvements(() => import('../../affichage/mannequin-gestes.glb?inline'), CORRECTIONS_DU_MANNEQUIN),
    lireLesMouvements(() => import('../gestes.glb?inline'), CORRECTIONS),
    lireLesMouvements(() => import('./gestes.glb?inline'), CORRECTIONS),
    // Ce qui se rejoue sur le même toit à la fin de la seconde phase : la mue.
    lireLesMouvements(() => import('../mue/gestes.glb?inline'), CORRECTIONS),
    lireLesMouvements(() => import('../final/gestes.glb?inline'), CORRECTIONS),
    lireLesMouvements(() => import('../fuite/gestes.glb?inline'), CORRECTIONS),
  ])
  return { animations: new Map(tous.flatMap(({ animations }) => [...animations])), infos: Object.assign({}, ...tous.map(({ infos }) => infos)) }
}

/** La boîte au-dessus du toit : y entrer jusqu’à cette hauteur lance la scène, même en plein vol. En mètres. */
const HAUTEUR = 15

/** Le sol de cette boîte : d’un bord à l’autre du toit, et la hauteur de sa dalle. */
interface Toit {
  readonly x: readonly [number, number]
  readonly z: readonly [number, number]
  readonly y: number
}

/** Guette le moment où il entre dans la boîte : là, la scène part sans qu’on presse rien. */
export class Arrivee {
  private dedans = false
  /** Le traître a été battu : la scène ne part plus toute seule. */
  private battu = false

  vaincu(): void {
    this.battu = true
  }

  /** À appeler à chaque image. Vrai à celle où il entre. Resté dedans, il faut ressortir pour qu’elle reparte. */
  franchie(lui: { x: number; y: number; z: number }, { x, y, z }: Toit): boolean {
    const dedans = lui.x > x[0] && lui.x < x[1] && lui.z > z[0] && lui.z < z[1] && lui.y > y - 0.6 && lui.y < y + HAUTEUR
    const entre = dedans && !this.dedans
    this.dedans = dedans
    return entre && !this.battu
  }
}

/** La touche à montrer pour la rejouer, quand il est arrêté au milieu du toit sans combat. Null partout ailleurs. */
export function defier(lui: { x: number; y: number; z: number; auSol: boolean; vitesse: number }): AFaire | null {
  const sur = lui.auSol && lui.vitesse < LENT && Math.abs(lui.y - ARENE.y) < 0.6 && Math.hypot(lui.x - ARENE.x, lui.z - ARENE.z) < PRES
  return sur ? { x: lui.x, y: lui.y + 2.2, z: lui.z, manette: TOUCHE.manette, clavier: 'F' } : null
}
