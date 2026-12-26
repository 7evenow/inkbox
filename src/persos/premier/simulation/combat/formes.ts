import type { Jeu } from '../jeu'

export type Arme = 'lame' | 'tentacules'
/** Ce que devient son corps : lui-même, le bras droit en lame, ou les deux bras en tentacules. */
export type Forme = 'normale' | Arme

/** L'arme qu'il a choisie, et celle qu'on voit. Elle sort quand il frappe avec, et rentre quand il frappe du poing, ou s'il ne s'en sert plus. */
export class Formes {
  arme: Arme = 'lame'
  actuelle: Forme = 'normale'
  /** Temps avant qu'elle ne rentre, en secondes. */
  private reste = 0
  /** Il en a changé en plein coup : la nouvelle sort dès qu'il l'a fini. */
  private attend = false

  /** L'autre arme. Il ne coupe pas le coup en cours. */
  changer(): void {
    this.arme = this.arme === 'lame' ? 'tentacules' : 'lame'
    this.attend = true
  }

  /** `enFrappant` : elle jaillit dans le mouvement même du coup. */
  sortir(jeu: Jeu, enFrappant: boolean): void {
    this.reste = jeu.pouvoirs.reglages.formes.duree
    this.prendre(jeu, this.arme, enFrappant)
  }

  /** Il frappe des poings et des pieds : elle lui rend ses bras. */
  rentrer(jeu: Jeu, enFrappant: boolean): void {
    this.prendre(jeu, 'normale', enFrappant)
  }

  /** `frappe` : il finit d'abord son coup. */
  avancer(jeu: Jeu, frappe: boolean, dt: number): void {
    this.reste = Math.max(0, this.reste - dt)
    if (frappe) return
    if (this.attend) this.sortir(jeu, false)
    else if (this.reste === 0 && jeu.pouvoirs.reglages.formes.duree > 0) this.rentrer(jeu, false)
  }

  revenir(): void {
    this.arme = 'lame'
    this.actuelle = 'normale'
    this.reste = 0
    this.attend = false
  }

  private prendre(jeu: Jeu, forme: Forme, enFrappant: boolean): void {
    if (forme !== 'normale') this.attend = false
    if (forme === this.actuelle) return
    this.actuelle = forme
    jeu.signaler({ nom: 'forme', forme, enFrappant })
  }
}
