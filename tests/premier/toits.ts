import { hasard } from '../../src/commun/maths'
import type { Ville } from '../../src/ville/elements'
import { AXE_RETOUR, AXE_SORTIE, BORD, DEUXIEME, MUR, PANNEAU, PREMIER, TROISIEME, X } from '../../src/ville/toits'
import { Robot } from './robots'

/** Le bord de la terrasse, du côté des toits. */
const TERRASSE = 34.5

/** Un joueur de tous les jours : il vise de travers, saute un peu trop tôt, et dashe à peu près au bon moment. */
export class Joueur extends Robot {
  /** Les mouvements par lesquels il est passé, dans l'ordre. */
  readonly suite: string[] = []
  private readonly tirage: () => number
  private readonly travers: number

  /** `numero` : le même joueur fait toujours les mêmes maladresses. */
  constructor(ville: Ville, numero: number) {
    super(ville)
    this.tirage = hasard(numero)
    this.travers = this.entre(-0.07, 0.07)
  }

  entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }

  vers(x: number, z: number): void {
    const angle = Math.atan2(x - this.corps.x, z - this.corps.z) + this.travers
    this.jeu.diriger(Math.sin(angle), Math.cos(angle))
  }

  espace(): void {
    this.jeu.presser('saut')
    this.jeu.ordres.sautGarde = true
  }

  /** Donne les mêmes ordres jusqu'à ce que ce soit fait. */
  tenir(ordres: () => void, fini: () => boolean, delai = 5): void {
    const debut = this.jeu.temps
    while (!fini()) {
      ordres()
      this.pas()
      const { mouvement, temps } = this.jeu
      if (this.suite.at(-1) !== mouvement) this.suite.push(mouvement)
      if (this.corps.y < -2) throw new Error(`Tombé : ${this.suite.join(', ')}`)
      if (temps - debut > delai) throw new Error(`Bloqué : ${this.suite.join(', ')}`)
    }
  }

  attendre(duree: number, ordres: () => void): void {
    const fin = this.jeu.temps + duree
    this.tenir(ordres, () => this.jeu.temps >= fin)
  }

  /** Il est debout sur un toit de cette hauteur. */
  readonly sur = (hauteur: number) => () => this.corps.auSol && Math.abs(this.corps.y - hauteur) < 0.5
}

/** Les quatre passages de toit en toit, comme il faut les faire. */
export const PASSAGES: readonly ((joueur: Joueur) => void)[] = [
  // Un saut, un dash, et la façade à grimper.
  (joueur) => {
    const { corps, jeu } = joueur
    const devant = () => joueur.vers(X, AXE_SORTIE)
    const bord = TERRASSE - joueur.entre(0.1, 1.5)
    joueur.tenir(devant, () => corps.x > bord)
    joueur.espace()
    joueur.attendre(joueur.entre(0.2, 0.75), devant)
    jeu.presser('dash')
    joueur.tenir(devant, joueur.sur(PREMIER.haut))
  },
  // D'une barre à l'autre, un dash avant chacune.
  (joueur) => {
    const { corps, jeu } = joueur
    const devant = () => joueur.vers(X, corps.z + 14)
    const arrive = joueur.sur(DEUXIEME.haut)
    const bord = PREMIER.a - joueur.entre(0, 1.5)
    joueur.tenir(devant, () => corps.z > bord)
    for (let i = 0; i < 2; i++) {
      joueur.espace()
      joueur.tenir(devant, () => jeu.mouvement !== 'barre')
      const quand = jeu.temps + joueur.entre(0.15, 0.6)
      const avantLeDash = () => jeu.temps < quand
      joueur.tenir(devant, () => jeu.mouvement === 'barre' || !avantLeDash())
      if (jeu.mouvement !== 'barre') jeu.presser('dash')
      joueur.tenir(devant, () => jeu.mouvement === 'barre' || arrive())
      joueur.attendre(joueur.entre(0.02, 0.6), devant)
    }
    joueur.espace()
    joueur.tenir(devant, arrive)
  },
  // Un saut, un dash, puis il court sur le panneau.
  (joueur) => {
    const { corps, jeu } = joueur
    const [x, z] = [PANNEAU.x + joueur.entre(-0.8, 0.4), PANNEAU.de + joueur.entre(2.5, 6.5)]
    const bord = DEUXIEME.a - joueur.entre(0, 1.5)
    joueur.tenir(() => joueur.vers(x, z), () => corps.z > bord)
    joueur.espace()
    joueur.attendre(joueur.entre(0.25, 0.7), () => joueur.vers(x, z))
    jeu.presser('dash')
    joueur.tenir(() => (corps.z < z - 2 ? joueur.vers(x, z) : jeu.diriger(0.3, 1)), () => jeu.mouvement === 'course murale')
    const bout = PANNEAU.a + 0.5 - joueur.entre(0.2, 3)
    joueur.tenir(() => jeu.diriger(0.3, 1), () => corps.z > bout || jeu.mouvement !== 'course murale')
    joueur.espace()
    joueur.tenir(() => joueur.vers(X, corps.z + 14), joueur.sur(TROISIEME.haut))
  },
  // Un saut, un dash à travers le mur violet, et une longue chute.
  (joueur) => {
    const { corps, jeu } = joueur
    const devant = () => joueur.vers(10, AXE_RETOUR)
    const bord = BORD + joueur.entre(0, 1.5)
    joueur.tenir(devant, () => corps.x < bord)
    joueur.espace()
    const ici = MUR.x + 0.3 + joueur.entre(1, 5)
    joueur.tenir(devant, () => corps.x < ici)
    jeu.presser('dash')
    joueur.tenir(devant, () => corps.auSol && corps.x < TERRASSE)
  },
]
