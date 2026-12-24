import type { Corps } from '../corps'

/** Une même prise ne rend de l'encre qu'une fois. Plus loin que ça, c'en est une autre. */
const AILLEURS = 2.5

/** Sa réserve d'encre, en gouttes. Les pouvoirs la vident, et seul le parkour la remplit. */
export class Encre {
  gouttes = 0
  /** Là où il en a repris pour la dernière fois, tant qu'il n'a pas touché le sol. */
  private lieu: { x: number; z: number } | null = null

  /** Renvoie vrai s'il en a vraiment gagné. */
  gagner(gouttes: number, max: number, { x, z }: Corps): boolean {
    if (this.lieu && Math.hypot(x - this.lieu.x, z - this.lieu.z) < AILLEURS) return false
    this.lieu = { x, z }
    const avant = this.gouttes
    this.gouttes = Math.min(max, avant + gouttes)
    return this.gouttes > avant
  }

  depenser(gouttes: number): void {
    this.gouttes = Math.max(0, this.gouttes - gouttes)
  }

  remplir(max: number): void {
    this.gouttes = max
    this.lieu = null
  }

  toucherLeSol(): void {
    this.lieu = null
  }
}
