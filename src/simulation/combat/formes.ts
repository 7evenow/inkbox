import type { Jeu } from '../jeu'

/** Ce que devient son corps : lui-même, le bras droit en lame, ou les deux bras en tentacules. */
export type Forme = 'normale' | 'lame' | 'tentacules'
/** Chaque appui passe à la suivante. */
const TOUR: readonly Forme[] = ['normale', 'lame', 'tentacules']

/** Sa forme du moment. Elle lui coûte de l'encre pour naître, s'use avec le temps, et chaque coup qui touche la nourrit. */
export class Formes {
  actuelle: Forme = 'normale'
  /** Temps avant qu'il ne redevienne lui-même, en secondes. */
  private reste = 0

  /** De 0 à 1 : l'encre qui reste à cette forme. */
  part({ reglages: { formes } }: Jeu): number {
    return formes.duree > 0 ? Math.min(1, this.reste / formes.duree) : 1
  }

  /** D'une forme à l'autre, rien à payer : l'encre est déjà dehors. */
  changer(jeu: Jeu): void {
    const { duree, cout } = jeu.reglages.formes
    if (this.actuelle === 'normale') {
      if (jeu.encre.gouttes < cout) return jeu.signaler({ nom: 'à sec' })
      jeu.encre.depenser(cout)
      this.reste = duree
    }
    this.prendre(jeu, TOUR[(TOUR.indexOf(this.actuelle) + 1) % TOUR.length]!)
  }

  /** Il vient de toucher quelqu'un. */
  nourrir({ reglages: { formes } }: Jeu): void {
    this.reste = Math.min(formes.duree, this.reste + formes.rendue)
  }

  /** `frappe` : il finit d'abord son coup. */
  avancer(jeu: Jeu, frappe: boolean, dt: number): void {
    if (this.actuelle === 'normale' || jeu.reglages.formes.duree === 0) return
    this.reste = Math.max(0, this.reste - dt)
    if (this.reste === 0 && !frappe) this.prendre(jeu, 'normale')
  }

  revenir(): void {
    this.actuelle = 'normale'
    this.reste = 0
  }

  private prendre(jeu: Jeu, forme: Forme): void {
    this.actuelle = forme
    jeu.combat.enchainement.changer(forme)
    jeu.signaler({ nom: 'forme', forme })
  }
}
