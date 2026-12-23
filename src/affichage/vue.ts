import { angleCourt, melanger } from '../commun/maths'
import type { Jeu } from '../simulation/jeu'
import { vaRouler } from '../simulation/mouvements/roulade'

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
  /** La direction demandée, en radians. */
  demande = 0
  /** Le nom du mouvement en cours. */
  mouvement = 'course'
  /** De combien il se fait petit : 1 en glissade ou en roulade. Accroupi, autant que sa force. */
  bas = 0
  /** De 0 à 1 : la force qu'il a ramassée, accroupi. */
  charge = 0
  /** Mètres gagnés par mètre parcouru, dans le sens de la course. */
  montee = 0
  /** Temps qu'il lui reste avant de toucher le sol, quand il retombe. */
  avantLeSol = Infinity
  /** Il va rouler en touchant le sol. */
  vaRouler = false

  private avantX = 0
  private avantY = 0
  private avantZ = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0

  /** À appeler avant chaque pas de calcul. */
  retenir({ corps }: Jeu): void {
    this.avantX = corps.x
    this.avantY = corps.y + corps.retard
    this.avantZ = corps.z
    this.avantCap = corps.cap
    this.avantVx = corps.vx
    this.avantVz = corps.vz
  }

  /** `part` : où tombe l'image entre les deux derniers pas, de 0 à 1. */
  placer(jeu: Jeu, part: number): void {
    const { corps, ordres } = jeu
    this.x = melanger(this.avantX, corps.x, part)
    this.y = melanger(this.avantY, corps.y + corps.retard, part)
    this.z = melanger(this.avantZ, corps.z, part)
    this.cap = this.avantCap + angleCourt(corps.cap - this.avantCap) * part
    this.vx = melanger(this.avantVx, corps.vx, part)
    this.vy = corps.vy
    this.vz = melanger(this.avantVz, corps.vz, part)
    this.vitesse = Math.hypot(this.vx, this.vz)
    this.auSol = corps.auSol
    this.force = ordres.force
    this.demande = Math.atan2(ordres.x, ordres.z)
    this.mouvement = jeu.mouvement
    this.charge = jeu.charge
    if (!corps.auSol || !corps.bas) this.bas = 0
    else this.bas = jeu.mouvement === 'accroupi' ? jeu.charge : 1
    this.montee = corps.auSol && corps.vitesse > 0.1 ? corps.vy / corps.vitesse : 0
    this.prevoir(jeu)
  }

  /** Quand touchera-t-il le sol, et comment ? Il s'y prépare un peu avant. */
  private prevoir(jeu: Jeu): void {
    this.avantLeSol = Infinity
    this.vaRouler = false
    if (this.auSol || this.vy > -1) return
    const sol = jeu.terrain.sol(this.x, this.z, 0.2, this.y + 0.3)
    if (!sol) return
    const gravite = jeu.reglages.saut.chute
    const choc = Math.sqrt(this.vy ** 2 + 2 * gravite * Math.max(0, this.y - sol.hauteur))
    this.avantLeSol = (choc + this.vy) / gravite
    this.vaRouler = vaRouler(jeu, jeu.sommet - sol.hauteur, this.avantLeSol)
  }
}
