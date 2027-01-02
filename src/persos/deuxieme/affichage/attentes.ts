/**
 * Laissée tranquille, elle ne reste pas plantée : déhanchée, elle attend, puis s'occupe. Un geste après l'autre, chacun son tour.
 * Les gestes sont dans `sources-perso/deuxieme/attentes.py` : les moments où ça claque sont les mêmes ici.
 */

/** Son attente de base, qui tourne en boucle. */
export const ATTENTE = 'Son attente'

/** Une petite explosion dans sa main : à quel moment du geste, de 0 à 1, dans quelle main (1 la gauche, -1 la droite, 0 entre les deux), et sa taille. */
export interface Claquement {
  readonly a: number
  readonly main: number
  readonly taille: number
}

interface Occupation {
  readonly nom: string
  readonly claquements: readonly Claquement[]
}

const OCCUPATIONS: readonly Occupation[] = [
  { nom: 'Son poing dans la paume', claquements: [{ a: 0.4, main: 0, taille: 0.22 }, { a: 0.64, main: 0, taille: 0.3 }] },
  {
    nom: 'Ses petards',
    claquements: [{ a: 0.23, main: -1, taille: 0.1 }, { a: 0.33, main: -1, taille: 0.13 }, { a: 0.43, main: -1, taille: 0.1 }, { a: 0.53, main: -1, taille: 0.15 }, { a: 0.575, main: -1, taille: 0.32 }],
  },
  { nom: 'Son baillement', claquements: [] },
]

const SUR_LA_HANCHE: Occupation = { nom: ATTENTE, claquements: [] }

export const SES_ATTENTES = [ATTENTE, ...OCCUPATIONS.map(({ nom }) => nom)]

/** Elle s'occupe après ce temps sans bouger, puis attend ce temps-là avant de recommencer. En secondes. */
const [PATIENCE, PAUSE] = [4, 5.5]

/** Ce qu'elle fait pour passer le temps. */
export class Attentes {
  private calme = 0
  private rang = 0
  private debut: number | null = null
  private prochaine = PATIENCE
  /** Sa forme de base est neutre : poser la main sur la hanche devient une occupation comme une autre, la première. */
  neutre = false

  /** Elle n'est plus tranquille. Le geste suivant sera un autre. */
  oublier(): void {
    this.calme = 0
    this.debut = null
    this.prochaine = PATIENCE
  }

  /** Le geste qu'elle fait en ce moment et où elle en est, de 0 à 1, et ce qui claque à cette image. `durees` : celle de chaque geste, en secondes. */
  avancer(dt: number, durees: (nom: string) => number, claque: (claquement: Claquement) => void): { nom: string; place: number } | null {
    this.calme += dt
    if (this.debut === null) {
      if (this.calme < this.prochaine) return null
      this.debut = this.calme
    }
    const faire = this.neutre ? [SUR_LA_HANCHE, ...OCCUPATIONS] : OCCUPATIONS
    const { nom, claquements } = faire[this.rang % faire.length]!
    const duree = durees(nom)
    const depuis = this.calme - this.debut
    for (const claquement of claquements) {
      const quand = claquement.a * duree
      if (quand <= depuis && quand > depuis - dt) claque(claquement)
    }
    if (depuis < duree) return { nom, place: depuis / duree }
    this.debut = null
    this.prochaine = this.calme + PAUSE
    this.rang = (this.rang + 1) % faire.length
    return null
  }
}
