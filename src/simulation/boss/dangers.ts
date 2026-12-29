import { angleCourt } from '../../commun/maths'

/**
 * Les grosses attaques d'un boss : des bandes, des disques ou des arcs au sol, qui s'annoncent, puis partent d'un bout vers l'autre.
 * Tant qu'elle n'est pas figée, une attaque suit le perso. Ce qui est dessiné au sol, c'est exactement ce qui touche.
 */

/** La moitié de la largeur du perso : il en faut autant pour être hors d'une bande. En mètres. */
export const RAYON_DU_PERSO = 0.28
/** Derrière lui, la bande porte encore sur cette longueur, en mètres. */
const DERRIERE = 0.6

/**
 * `cercle` : tout d'un coup autour d'un point, sur un rayon de `long` : autour de lui, ou sous le perso (`sous`).
 * `arc` : un balayage autour de lui. Son rayon est `large`, en mètres ; il part de la direction `dx`, `dz` et tourne de `long` radians, du côté de `sens` ; `vite` en radians par seconde.
 * Les autres sont des bandes droites.
 */
export type GenreDeDanger = 'vague' | 'pieux' | 'ruee' | 'cercle' | 'arc' | 'javelot' | 'saisie'

export interface Danger {
  readonly genre: GenreDeDanger
  /** D'où elle part, et vers où, de longueur 1. */
  x: number
  readonly y: number
  z: number
  dx: number
  dz: number
  /** Sa largeur, sa longueur, et jusqu'à quelle hauteur elle touche, en mètres. */
  readonly large: number
  long: number
  readonly haut: number
  readonly degats: number
  /** De combien elle repousse, en nombre de fois un coup ordinaire. */
  readonly force: number
  /** Elle s'annonce ce temps-là avant de partir, et sa direction se fige ce temps-là avant. En secondes. */
  readonly annonce: number
  readonly fige: number
  /** La vitesse à laquelle elle avance, en m/s. */
  readonly vite: number
  /** D'où elle part, quand ce n'est pas du boss : d'un de ses doubles. */
  readonly de?: { x: number; z: number }
  /** Elle vise à cet angle à côté du perso, en radians. */
  readonly ecart: number
  /** Un cercle qui naît sous le perso, et non autour du boss. */
  readonly sous?: boolean
  /** Elle vise où le perso sera dans ce temps-là s'il garde son allure, en secondes. */
  readonly devance?: number
  /** Ce qui crève le sol là est un de ses grands tentacules, et non des pics. Pour l'image. */
  readonly surgit?: boolean
  /** De quel côté un arc balaie : 1 vers sa gauche, -1 vers sa droite. */
  readonly sens?: number
  /** Temps depuis qu'elle s'annonce. */
  age: number
  /** Elle a déjà eu son mot à dire : touché, ou évité. */
  passee: boolean
}

export type NouveauDanger = Pick<Danger, 'genre' | 'large' | 'haut' | 'degats' | 'force' | 'annonce' | 'fige' | 'vite' | 'sous' | 'sens' | 'devance' | 'surgit' | 'de'> & { ecart?: number }

/** Jusqu'où elle est arrivée, en mètres. Négatif : elle n'est pas encore partie. */
export const front = ({ age, annonce, vite }: Danger): number => (age - annonce) * vite

/** Sa direction ne changera plus. */
export const estFigee = ({ age, annonce, fige }: Danger): boolean => age >= annonce - fige

/** Elle est arrivée au bout. */
export const estFinie = (danger: Danger): boolean => front(danger) > danger.long

/** À quelle distance du départ est ce point, s'il est dans la bande. Null sinon. `marge` : ce qu'il faut de plus de chaque côté. D'un arc, c'est l'angle depuis son départ. */
export function dansLaBande({ genre, x, z, dx, dz, large, long, sens = 1 }: Danger, px: number, pz: number, marge = RAYON_DU_PERSO): number | null {
  const [ex, ez] = [px - x, pz - z]
  if (genre === 'arc') {
    const rayon = Math.hypot(ex, ez)
    if (rayon > large + marge) return null
    const jeu = marge / Math.max(1, rayon)
    let tourne = sens * angleCourt(Math.atan2(ex, ez) - Math.atan2(dx, dz))
    if (tourne < -jeu) tourne += 2 * Math.PI
    return tourne > long + jeu ? null : Math.max(0, tourne)
  }
  if (genre === 'cercle') {
    const rayon = Math.hypot(ex, ez)
    return rayon > long + marge ? null : rayon
  }
  const loin = ex * dx + ez * dz
  const cote = ex * dz - ez * dx
  return loin < -DERRIERE || loin > long + marge || Math.abs(cote) > large / 2 + marge ? null : loin
}

/** Dans combien de temps elle arrive sur ce point, en secondes. Infini si elle le manque, ou si elle est déjà passée. */
export function tempsAvant(danger: Danger, px: number, pz: number, marge = RAYON_DU_PERSO): number {
  if (danger.passee) return Infinity
  const loin = dansLaBande(danger, px, pz, marge)
  if (loin === null) return Infinity
  const temps = danger.annonce - danger.age + Math.max(0, loin) / danger.vite
  return temps < 0 ? Infinity : temps
}
