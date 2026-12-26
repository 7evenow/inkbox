import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { Bande } from './bande'

/** Toutes les bandes de la ville : une par groupe où quelqu'un a une arme. */
export class Bandes {
  private readonly parGroupe = new Map<number, Bande>()

  constructor(mannequins: readonly Mannequin[]) {
    const membres = new Map<number, Mannequin[]>()
    for (const lui of mannequins) if (lui.humain) membres.set(lui.depart.groupe ?? -1, [...(membres.get(lui.depart.groupe ?? -1) ?? []), lui])
    for (const [groupe, eux] of membres) this.parGroupe.set(groupe, new Bande(eux, groupe))
  }

  de(groupe: number): Bande | undefined {
    return this.parGroupe.get(groupe)
  }

  /** Il se bat, il rentre ou il s'enfuit, loin de sa place : il faut encore s'occuper de lui. */
  sorti(jeu: Jeu, lui: Mannequin): boolean {
    return lui.humain && this.parGroupe.get(lui.depart.groupe ?? -1)!.sortie(jeu)
  }

  revenir(): void {
    for (const bande of this.parGroupe.values()) bande.revenir()
  }

  avancer(jeu: Jeu, dt: number): void {
    for (const bande of this.parGroupe.values()) bande.avancer(jeu, dt)
  }
}
