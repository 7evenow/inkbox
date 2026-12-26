/** Temps du vert, de l'orange, et du rouge partout avant que l'autre rue passe, en secondes. */
const [VERT, ORANGE, VIDE] = [11, 1.6, 1.4]
const TOUR = VERT + ORANGE + VIDE

/** `z` : la rue qui va du nord au sud. `x` : l'autre. */
export type Axe = 'x' | 'z'
export type Couleur = 'vert' | 'orange' | 'rouge'

/** Les feux du croisement : une rue passe pendant que l'autre attend. */
export class Feux {
  private temps = 0

  avancer(dt: number): void {
    this.temps = (this.temps + dt) % (2 * TOUR)
  }

  couleur(axe: Axe): Couleur {
    const temps = axe === 'z' ? this.temps : (this.temps + TOUR) % (2 * TOUR)
    return temps < VERT ? 'vert' : temps < VERT + ORANGE ? 'orange' : 'rouge'
  }

  /** Un piéton peut-il s'engager devant les voitures de cette rue ? Il lui faut le temps d'arriver en face. */
  laissePasser(axe: Axe, duree: number): boolean {
    const temps = axe === 'z' ? this.temps : (this.temps + TOUR) % (2 * TOUR)
    return temps > VERT + ORANGE && 2 * TOUR - temps > duree
  }
}
