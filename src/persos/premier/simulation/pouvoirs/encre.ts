import type { Corps } from '../../../../simulation/corps'

/** Une même prise ne rend de l'encre qu'une fois. Plus loin que ça, c'en est une autre. */
const AILLEURS = 2.5

/** Sa réserve d'encre, en gouttes. Les pouvoirs la vident. Le parkour en rend tout de suite, le sol un peu moins vite. */
export class Encre {
  gouttes = 0
  /** Là où il en a repris pour la dernière fois, tant qu'il n'a pas touché le sol. */
  private lieu: { x: number; z: number } | null = null
  /** Le temps passé sans que la réserve soit pleine, moins celui des gouttes déjà revenues. */
  private attente = 0

  /** Renvoie vrai s'il en a vraiment gagné. */
  gagner(gouttes: number, max: number, { x, z }: Corps): boolean {
    if (this.lieu && Math.hypot(x - this.lieu.x, z - this.lieu.z) < AILLEURS) return false
    this.lieu = { x, z }
    const avant = this.gouttes
    this.gouttes = Math.min(max, avant + gouttes)
    return this.gouttes > avant
  }

  /**
   * Une goutte revient toutes les `delai` secondes, mais seulement les pieds au sol.
   * Le temps passé en l'air compte : il la retrouve en se posant. Renvoie vrai s'il en a gagné.
   */
  revenir(dt: number, auSol: boolean, delai: number, max: number): boolean {
    this.attente = this.gouttes < max ? this.attente + dt : 0
    if (!auSol || this.gouttes >= max || this.attente < delai) return false
    this.attente -= delai
    this.gouttes++
    return true
  }

  depenser(gouttes: number): void {
    this.gouttes = Math.max(0, this.gouttes - gouttes)
  }

  remplir(max: number): void {
    this.gouttes = max
    this.lieu = null
    this.attente = 0
  }

  toucherLeSol(): void {
    this.lieu = null
  }
}
