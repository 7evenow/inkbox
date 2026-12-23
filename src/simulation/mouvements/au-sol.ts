import { angleCourt, approcher, borner, enRadians } from '../../commun/maths'
import type { Jeu } from '../jeu'

/** Sous cette vitesse, il part tout de suite dans la direction demandée : ni courbe, ni demi-tour. */
export const PETITE_VITESSE = 2
/** Sans direction demandée, sous cette vitesse, il est en train de s'arrêter. */
const PRESQUE_ARRETE = 4.5
/** Vitesse à laquelle le regard rejoint la direction de la course, en radians par seconde. */
const PIVOT = 26
/** Perte d'élan quand il ralentit ou s'arrête, en secondes. */
const PERTE_ELAN = 0.6

/** Il est arrêté, ou presque, et le joueur ne demande pas à avancer. */
export function surPlace({ corps, ordres }: Jeu): boolean {
  return corps.auSol && ordres.force === 0 && corps.vitesse < PRESQUE_ARRETE
}

/** Tourne le regard vers une direction, au plus vite. */
export function pivoter({ corps }: Jeu, direction: number, dt: number): void {
  corps.cap += borner(angleCourt(direction - corps.cap), -PIVOT * dt, PIVOT * dt)
}

/** Courbe sa course vers la direction demandée, et renvoie sa nouvelle direction. `rotation` : en degrés par seconde. */
export function virer(jeu: Jeu, rotation: number, dt: number): number {
  const { corps, ordres } = jeu
  let { direction } = corps
  if (ordres.force > 0) {
    const ecart = angleCourt(Math.atan2(ordres.x, ordres.z) - direction)
    // Arrêté par un mur, il repart directement du bon côté.
    const limite = corps.vitesse > PETITE_VITESSE ? enRadians(rotation) * ordres.force * dt : Math.PI
    direction += borner(ecart, -limite, limite)
  }
  corps.filer(direction, corps.vitesse)
  pivoter(jeu, direction, dt)
  return direction
}

/** L'angle entre sa course et la direction demandée, en degrés. 0 quand rien n'est demandé. */
export function ecartDemande({ corps, ordres }: Jeu): number {
  if (ordres.force === 0) return 0
  return (Math.abs(angleCourt(Math.atan2(ordres.x, ordres.z) - corps.direction)) * 180) / Math.PI
}

/** Il veut repartir dans l'autre sens. */
export function veutRebrousser(jeu: Jeu): boolean {
  return ecartDemande(jeu) > jeu.reglages.course.angleDemiTour
}

/** Le lance à cette vitesse, sans dépasser la vitesse maximale. Ne le ralentit jamais. */
export function relancer({ corps, reglages }: Jeu, vitesse: number): void {
  corps.filer(corps.direction, Math.max(corps.vitesse, Math.min(vitesse, reglages.course.record)))
}

/** Ralentit sur sa lancée, sans changer de direction. `force` : en m/s². */
export function freiner(jeu: Jeu, force: number, dt: number): void {
  const { corps } = jeu
  perdreElan(jeu, dt)
  corps.filer(corps.direction, Math.max(0, corps.vitesse - force * dt))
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
