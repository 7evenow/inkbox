import { cote } from '../../../affichage/animations'
import { hasard } from '../../../commun/maths'

/** Une figure qu'elle fait en plein vol, quand une grande explosion l'a jetée. */
interface Figure {
  readonly nom: string
  /** Elle la fait aussi de l'autre côté. */
  readonly deux: boolean
  /** Les pentes où elle va : -1 tout droit vers le bas, 1 tout droit vers le haut. */
  readonly pentes: readonly [number, number]
  /** Le vol le plus court et le plus long où elle la fait, en secondes. */
  readonly temps: readonly [number, number]
  /** Une main y claque encore en route : à quel moment, de 0 à 1, et laquelle, 1 la gauche, -1 la droite. */
  readonly claque?: readonly [place: number, main: number]
}

const FIGURES: readonly Figure[] = [
  { nom: 'Bond', deux: true, pentes: [-0.8, 0.78], temps: [0, 0.55] },
  { nom: 'Flanc', deux: true, pentes: [-0.8, 0.78], temps: [0, 0.55] },
  { nom: 'Une main', deux: true, pentes: [-0.6, 0.78], temps: [0.42, 2] },
  { nom: 'Jetee', deux: true, pentes: [-0.7, 0.78], temps: [0.55, 2] },
  { nom: 'Boulet', deux: false, pentes: [-0.8, 0.7], temps: [0.55, 2] },
  { nom: 'Tonneau', deux: true, pentes: [-0.6, 0.7], temps: [0.55, 2], claque: [0.42, 1] },
  { nom: 'Soufflee', deux: true, pentes: [-0.5, 0.78], temps: [0.55, 2] },
  { nom: 'Montee', deux: true, pentes: [0.62, 1], temps: [0, 2] },
  { nom: 'Chandelle', deux: false, pentes: [0.72, 1], temps: [0.55, 2] },
  { nom: 'Plongee', deux: false, pentes: [-1, -0.42], temps: [0.55, 2] },
]
/** En changeant de route d'au moins cet angle, en radians, elle se retourne : ces deux-là le montrent le mieux. */
const [SE_RETOURNE, EN_SE_RETOURNANT] = [0.9, ['Soufflee', 'Une main']]
/** Ses rebonds, les mains posées sur le bord. */
const REBONDS: readonly string[] = ['Saut de mains', 'Roue', cote('Roue', true), 'Balle', cote('Balle', true)]

/** Son super saut. */
const FUSEES: readonly string[] = ['Fusee', cote('Fusee', true), 'Fusee cambree']
/** Celles qu'elle enchaîne quand il lui reste du ciel, plus lentes : sans explosion, juste son élan. */
const SUITES: readonly string[] = ['Renversee', 'Enroulee', cote('Enroulee', true)]

/** Toutes ses figures, des deux côtés. */
export const LES_FIGURES: readonly string[] = [...FIGURES.flatMap(({ nom, deux }) => (deux ? [nom, cote(nom, true)] : [nom])), ...REBONDS, ...FUSEES, ...SUITES]

/** Choisit la prochaine : une qui va avec son vol, et jamais une des dernières qu'elle a faites. */
export class Repertoire {
  private readonly tirage = hasard(29)
  private avant: string[] = []
  private readonly derniers = new Map<readonly string[], string>()

  /** `pente` : de -1 à 1. `temps` : combien dure son vol. `tour` : de combien elle change de route, positif vers sa gauche. */
  prendre(pente: number, temps: number, tour: number): { nom: string; claque: Figure['claque'] } {
    const possibles = FIGURES.filter((figure) => pente >= figure.pentes[0] && pente <= figure.pentes[1] && temps >= figure.temps[0] && temps <= figure.temps[1])
    const neuves = possibles.filter(({ nom }) => !this.avant.includes(nom))
    const tourne = Math.abs(tour) > SE_RETOURNE
    const choix = [neuves.filter(({ nom }) => tourne && EN_SE_RETOURNANT.includes(nom)), neuves, possibles, FIGURES].find((liste) => liste.length > 0)!
    const { nom, deux, claque } = this.tirer(choix)
    this.avant = [nom, ...this.avant].slice(0, 2)
    const miroir = deux && (tourne ? tour < 0 : this.tirage() < 0.5)
    return { nom: cote(nom, miroir), claque: claque && miroir ? [claque[0], -claque[1]] : claque }
  }

  rebondir = (): string => this.uneAutre(REBONDS)
  decoller = (): string => this.uneAutre(FUSEES)
  suivre = (): string => this.uneAutre(SUITES)

  /** Une de cette liste, mais pas la dernière qu'elle y a prise. */
  private uneAutre(liste: readonly string[]): string {
    const nom = this.tirer(liste.filter((autre) => autre !== this.derniers.get(liste)))
    this.derniers.set(liste, nom)
    return nom
  }

  private tirer<T>(liste: readonly T[]): T {
    return liste[Math.floor(this.tirage() * liste.length)]!
  }
}
