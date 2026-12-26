import { FICHES_DU_PREMIER } from '../src/persos/premier/reglages'
import type { Evenement, EvenementDuPremier } from '../src/persos/premier/simulation/evenements'
import { Premier } from '../src/persos/premier/simulation/premier'
import { type Reglages, reglagesDeDepart, valeursDeDepart } from '../src/reglages'
import { Horloge, PAS } from '../src/simulation/horloge'
import { Jeu } from '../src/simulation/jeu'
import { Mesures } from '../src/simulation/mesures'
import type { Element, Ville } from '../src/ville/elements'

/** Un grand sol vide, avec les éléments voulus posés dessus. */
export function terrainVague(...elements: Element[]): Ville {
  return {
    nom: 'Terrain vague',
    elements: [
      { forme: 'boite', x: 0, y: -1, z: 0, largeur: 800, hauteur: 1, profondeur: 800, matiere: 'sol' },
      ...elements,
    ],
    peintures: [],
    depart: { x: 0, y: 0, z: 0, cap: 0 },
    fond: -30,
    brume: -30,
  }
}

/** Un robot joue sans écran : il donne ses ordres à chaque pas, et on regarde le résultat. */
export class Robot {
  readonly reglages: Reglages = reglagesDeDepart()
  readonly jeu: Jeu<Premier, EvenementDuPremier>
  readonly mesures = new Mesures()

  constructor(ville: Ville = terrainVague()) {
    this.jeu = new Jeu(ville, this.reglages, new Premier(valeursDeDepart(FICHES_DU_PREMIER)))
  }

  /** Ce qui est arrivé depuis la dernière fois, avec ce qui n'arrive qu'à ce perso. */
  relever(): readonly Evenement[] {
    return this.jeu.relever() as readonly Evenement[]
  }

  get corps() {
    return this.jeu.corps
  }

  pas(): void {
    this.jeu.pas()
    this.mesures.suivre(this.jeu)
  }

  /** Un appui bref sur Espace. Gardé en l'air, il planerait. */
  presser(): void {
    this.jeu.presser('saut')
    this.jeu.ordres.sautGarde = false
  }

  /** Joue pendant une durée, en secondes. `ordres` est appelé avant chaque pas. */
  jouer(duree: number, ordres: (temps: number) => void = () => {}): this {
    const pas = Math.round(duree / PAS)
    for (let i = 0; i < pas; i++) {
      ordres(i * PAS)
      this.pas()
    }
    return this
  }

  /** Joue jusqu'à ce qu'une condition soit vraie. Renvoie le temps passé. */
  jusqua(condition: () => boolean, delai = 10): number {
    let temps = 0
    while (!condition()) {
      if (temps > delai) throw new Error(`Rien ne s'est passé en ${delai} s`)
      this.pas()
      temps += PAS
    }
    return temps
  }

  /** Saute en gardant Espace pendant `appui` secondes, au plus jusqu'au sommet pour ne pas planer, et attend de retomber. */
  sauter(appui: number) {
    this.jeu.presser('saut')
    this.jeu.ordres.sautGarde = true
    const precedent = this.mesures.dernier
    let temps = 0
    while (this.mesures.dernier === precedent) {
      if (temps >= appui || this.corps.vy < -2.3) this.jeu.ordres.sautGarde = false
      if (temps > 10) throw new Error('Il ne retombe pas')
      this.pas()
      temps += PAS
    }
    this.jeu.ordres.sautGarde = false
    return this.mesures.dernier!
  }

  /** Joue comme sur un écran à `parSeconde` images : les pas se font par paquets inégaux. */
  jouerEnImages(duree: number, parSeconde: number, ordres: (temps: number) => void): void {
    const horloge = new Horloge()
    for (let i = 0; i < Math.round(duree * parSeconde); i++) {
      horloge.avancer(1 / parSeconde, () => {
        ordres(this.jeu.temps)
        this.pas()
      })
    }
  }
}
