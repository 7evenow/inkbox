import { describe } from 'vitest'
import type { FicheDePerso } from '../src/persos/contrat'
import { PERSOS, QUI, type Qui } from '../src/persos/tous'
import { type Reglages, reglagesDeDepart, valeursDeDepart } from '../src/reglages'
import type { Signal } from '../src/simulation/evenements'
import { Horloge, PAS } from '../src/simulation/horloge'
import { Jeu } from '../src/simulation/jeu'
import { Mesures } from '../src/simulation/mesures'
import { Pouvoirs } from '../src/simulation/pouvoirs'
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

/**
 * Les valeurs avec lesquelles ces épreuves ont été mesurées : ses sauts, ses prises et ses parcours y ont leurs distances et leurs temps.
 * Les réglages de départ du jeu, eux, suivent le goût de Théo : `tests/reglages-de-theo.test.ts` les vérifie.
 */
export function reglagesDEpreuve(): Reglages {
  const reglages = reglagesDeDepart()
  Object.assign(reglages.course, { croisiere: 8.8, lancee: 12.2, dureeElan: 1.55, freinage: 25, demiTour: 45 })
  Object.assign(reglages.saut, { impulsion: 9.3, enLAir: 1 })
  reglages.perso.fondu = 0.09
  return reglages
}

/** Un robot joue sans écran : il donne ses ordres à chaque pas, et on regarde le résultat. `P` et `E` : les pouvoirs du perso qu'il joue, et ce qui n'arrive qu'à lui. */
export class RobotDe<P extends Pouvoirs = Pouvoirs, E extends Signal = never> {
  readonly reglages: Reglages = reglagesDEpreuve()
  readonly jeu: Jeu<P, E>
  readonly mesures = new Mesures()

  constructor(pouvoirs: P, ville: Ville = terrainVague()) {
    this.jeu = new Jeu(ville, this.reglages, pouvoirs)
  }

  /** Ce qui est arrivé depuis la dernière fois. */
  relever() {
    return this.jeu.relever()
  }

  get corps() {
    return this.jeu.corps
  }

  pas(): void {
    this.jeu.pas()
    this.mesures.suivre(this.jeu)
  }

  /** Un appui bref sur Espace. */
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

  /** Saute en gardant Espace pendant `appui` secondes, au plus jusqu'au sommet, et attend de retomber. */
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

/** Ce qu'un perso fait autrement que tous, et qu'un réglage lui retire : la base se joue sans. Le reste se teste dans `tests/<nom>/`. */
const COMME_TOUS: Partial<Record<Qui, Record<string, Record<string, number>>>> = {
  // Elle saute en lâchant Espace, pas en le pressant, et vole en le gardant.
  deuxieme: { superSaut: { temps: 0 }, vol: { duree: 0 } },
}

/** Des pouvoirs tout neufs pour ce perso, avec ses réglages de départ. Ceux de la base, s'il n'en a pas. */
export function neufs(qui: Qui): Pouvoirs {
  const { pouvoirs, reglages = {} }: FicheDePerso = PERSOS[qui]
  const valeurs = valeursDeDepart(reglages) as Record<string, Record<string, number>>
  for (const [groupe, siennes] of Object.entries(COMME_TOUS[qui] ?? {})) Object.assign(valeurs[groupe]!, siennes)
  return pouvoirs?.(valeurs) ?? new Pouvoirs()
}

/** Rejoue ces tests avec chaque perso : ce qui est à tous doit marcher pour tous, et de la même façon. Un perso ajouté au registre y passe tout seul. */
export function pourChaquePerso(tests: (Robot: new (ville?: Ville) => RobotDe, qui: Qui) => void): void {
  for (const qui of QUI) {
    class Robot extends RobotDe {
      constructor(ville?: Ville) {
        super(neufs(qui), ville)
      }
    }
    describe(PERSOS[qui].nom, () => tests(Robot, qui))
  }
}
