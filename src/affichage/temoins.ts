/** Un effet calculé, tel que l'aide à l'écran le montre : à quel point il joue, 1 étant son plein effet, et sa mesure. */
export interface Temoin {
  readonly part: number
  readonly mesure: string
}

/** Ce que ses effets calculés font à cette image. Chacun se déclare ; l'aide à l'écran lit. Ne change jamais rien au jeu. */
export class Temoins {
  /** Personne ne regarde : rien n'est noté. */
  actif = false
  readonly tous = new Map<string, Temoin>()

  dire(nom: string, part: number, mesure: string): void {
    if (this.actif) this.tous.set(nom, { part, mesure })
  }
}
