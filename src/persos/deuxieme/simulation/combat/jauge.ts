import { borner } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import type { Attaque } from './coups'
import type { Partition } from './partition'
import { aLaPlace } from './placement'
import { preparer, type Scene } from './scene'
import { DES_PIEDS } from './scenes-des-pieds'
import { DES_POINGS } from './scenes-des-poings'

/** Ce que rapporte chaque chose, en coups. `leger` : un petit coup d'avant le vrai. Attendre les coups des autres rapporte peu : c'est en allant les donner qu'elle se remplit. */
export const RAPPORTE = { coup: 1, leger: 0.25, contre: 1, parfaite: 2, acheve: 2 } as const
/** Elle ne va pas chercher sa victime plus loin que ça, ni plus haut ou plus bas. En mètres. */
const [PORTEE, HAUTEUR] = [7, 1]
/** Elle peut lâcher ces mouvements-là pour en faire un. */
const LACHE: readonly string[] = ['coup', 'bond', 'esquive', 'encaisser']

/** Ses scènes : celles des poings, et celles des pieds. Chacune son tour. Leur caméra est dans `affichage/mise-en-scene.ts`. */
export const SCENES: Readonly<Record<Attaque, readonly Partition[]>> = { poings: DES_POINGS, pieds: DES_PIEDS }

/** Sa jauge : une mèche qui brûle à mesure qu'elle se bat. Au bout, elle peut en finir. */
export class Jauge {
  /** De 0 à 1. */
  part = 0
  /** Celle qu'elle joue, jusqu'à la fin de son dernier geste. */
  scene: Scene | null = null
  /** Ce avec quoi elle a touché en dernier : elle finira avec. */
  private avec: Attaque = 'poings'
  private tour: Record<Attaque, number> = { poings: 0, pieds: 0 }

  get prete(): boolean {
    return this.part >= 1
  }

  /** Rien ne l'arrête : le choc qui achève n'a pas encore porté. */
  get enScene(): boolean {
    return this.scene !== null && !this.scene.achevee
  }

  revenir(): void {
    this.part = 0
    this.scene = null
    this.avec = 'poings'
    this.tour = { poings: 0, pieds: 0 }
  }

  /** Elle se bat bien : la mèche brûle. Pas pendant une scène, qui se paierait elle-même. */
  gagner(jeu: Jeu, quoi: keyof typeof RAPPORTE): void {
    const { combat, reglages } = jeu.pouvoirs
    const { finisher } = reglages.combat
    if (this.enScene) return
    if (quoi === 'coup') this.avec = combat.attaque
    if (this.prete || finisher === 0) return
    this.part = borner(this.part + RAPPORTE[quoi] / finisher, 0, 1)
    // Des quarts de coups : la somme peut finir juste sous 1.
    if (this.part < 1 - 1e-6) return
    this.part = 1
    jeu.signaler({ nom: 'finisher prêt' })
  }

  /** Elle en fait un, si elle le peut : la mèche au bout, les pieds au sol, et quelqu'un à portée. Vrai si la scène commence. */
  commencer(jeu: Jeu): boolean {
    const { corps, terrain, adversaires, pouvoirs: { combat } } = jeu
    if (this.scene || !corps.auSol || !corps.peutSeRelever(terrain) || (jeu.tient && !LACHE.includes(jeu.mouvement))) return false
    const lui = this.prete ? this.victime(jeu) : null
    if (!lui) {
      jeu.signaler({ nom: 'finisher refusé' })
      return false
    }
    const laquelle = this.choisir(jeu, lui)
    this.tour[this.avec] = laquelle + 1
    this.part = 0
    this.scene = preparer(jeu, SCENES[this.avec][laquelle]!, lui, combat.aGauche)
    adversaires.menace.renoncer()
    lui.offrir()
    jeu.signaler({ nom: 'finisher', avec: this.avec, laquelle, miroir: this.scene.miroir, dx: this.scene.dx, dz: this.scene.dz })
    return true
  }

  /** Chacune son tour. S'il n'y a pas la place de jouer celle-là, elle passe à la suivante. Sans place pour aucune, celle qui en demande le moins. */
  private choisir(jeu: Jeu, lui: Mannequin): number {
    const scenes = SCENES[this.avec]
    const ordre = scenes.map((_, i) => (this.tour[this.avec] + i) % scenes.length)
    return ordre.find((i) => aLaPlace(jeu, scenes[i]!, lui)) ?? 0
  }

  /** Le choc qui l'achève a porté : le combat reprend aussitôt. Elle peut déjà repartir, sauter, ou en frapper un autre. */
  finir(jeu: Jeu): void {
    if (!this.enScene) return
    this.scene!.achevee = true
    jeu.signaler({ nom: 'finisher fini' })
  }

  /** Elle passe à autre chose. */
  ranger(jeu: Jeu): void {
    this.finir(jeu)
    this.scene = null
  }

  /** Celui qu'elle frappait, ou le plus proche là où il pousse. Celui qu'un contre vient de coucher compte aussi, s'il n'y a personne debout. */
  private victime(jeu: Jeu): Mannequin | null {
    const { corps, adversaires, pouvoirs: { combat } } = jeu
    const aPortee = (lui: Mannequin): boolean => !lui.estUnBoss && Math.abs(lui.y - corps.y) < HAUTEUR && Math.hypot(lui.x - corps.x, lui.z - corps.z) < PORTEE
    const vise = combat.viser(jeu, PORTEE)
    if (vise?.surSesPieds && aPortee(vise)) return vise
    return adversaires.mannequins.find((lui) => (lui.auTapis || lui.surSesPieds) && aPortee(lui)) ?? null
  }
}
