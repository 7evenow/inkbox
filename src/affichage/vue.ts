import { angleCourt, melanger } from '../commun/maths'
import type { Jeu } from '../simulation/jeu'

/**
 * Ce que l'image montre du jeu. Le jeu avance par pas réguliers ;
 * l'image tombe entre deux pas, et se place exactement à cet endroit.
 */
export class Vue {
  x = 0
  y = 0
  z = 0
  cap = 0
  vx = 0
  vy = 0
  vz = 0
  vitesse = 0
  auSol = true
  /** Le joueur demande-t-il à avancer ? De 0 à 1. */
  force = 0
  /** Mètres gagnés par mètre parcouru, dans le sens de la course. */
  montee = 0
  /** Hauteur au-dessus du sol, en l'air. */
  hauteur = 0

  private avantX = 0
  private avantY = 0
  private avantZ = 0
  private avantCap = 0

  /** À appeler avant chaque pas de calcul. */
  retenir({ corps }: Jeu): void {
    this.avantX = corps.x
    this.avantY = corps.y + corps.retard
    this.avantZ = corps.z
    this.avantCap = corps.cap
  }

  /** `part` : où tombe l'image entre les deux derniers pas, de 0 à 1. */
  placer({ corps, ordres, terrain }: Jeu, part: number): void {
    this.x = melanger(this.avantX, corps.x, part)
    this.y = melanger(this.avantY, corps.y + corps.retard, part)
    this.z = melanger(this.avantZ, corps.z, part)
    this.cap = this.avantCap + angleCourt(corps.cap - this.avantCap) * part
    this.vx = corps.vx
    this.vy = corps.vy
    this.vz = corps.vz
    this.vitesse = corps.vitesse
    this.auSol = corps.auSol
    this.force = ordres.force
    this.montee = corps.auSol && corps.vitesse > 0.1 ? corps.vy / corps.vitesse : 0
    const sol = corps.auSol ? null : terrain.sol(this.x, this.z, 0.2, this.y + 0.3)
    this.hauteur = corps.auSol ? 0 : sol ? Math.max(0, this.y - sol.hauteur) : Infinity
  }
}
