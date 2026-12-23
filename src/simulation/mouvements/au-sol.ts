import { angleCourt, approcher, borner } from '../../commun/maths'
import type { Jeu } from '../jeu'

/** Sous cette vitesse, il part tout de suite dans la direction demandée : ni courbe, ni demi-tour. */
export const PETITE_VITESSE = 2
/** Vitesse à laquelle le regard rejoint la direction de la course, en radians par seconde. */
const PIVOT = 26
/** Perte d'élan quand il ralentit ou s'arrête, en secondes. */
const PERTE_ELAN = 0.6

/** Tourne le regard vers une direction, au plus vite. */
export function pivoter({ corps }: Jeu, direction: number, dt: number): void {
  corps.cap += borner(angleCourt(direction - corps.cap), -PIVOT * dt, PIVOT * dt)
}

/** Ralentit sur sa lancée, sans changer de direction. `force` : en m/s². */
export function freiner(jeu: Jeu, force: number, dt: number): void {
  const { corps } = jeu
  perdreElan(jeu, dt)
  const avant = corps.vitesse
  if (avant === 0) return
  const reste = Math.max(0, avant - force * dt) / avant
  corps.vx *= reste
  corps.vz *= reste
}

export function perdreElan(jeu: Jeu, dt: number): void {
  jeu.elan = approcher(jeu.elan, 0, dt / PERTE_ELAN)
}

/** Avance en suivant le sol. Renvoie « chute » quand il n'y a plus rien sous ses pieds. */
export function suivreLeSol(jeu: Jeu, dt: number): string | null {
  if (jeu.corps.suivreLeSol(jeu.terrain, dt)) return null
  jeu.tempsDepuisLeBord = 0
  return 'chute'
}
