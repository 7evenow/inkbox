/** Emportée, elle tourne d'autant plus vite au début que ce nombre est grand, puis de moins en moins : elle s'arrête en douceur, jamais d'un coup. */
const FREINE = 1.45
const ENTIER = Math.PI * 2

/** Un tour que lui donne une explosion. Il finit toujours entier : elle se retrouve droite. */
export class Tour {
  private de = 0
  private vers = 0
  private depuis = 0
  private duree = 0

  oublier(): void {
    this.duree = 0
  }

  /** Elle n'a pas fini de tourner. */
  get tourne(): boolean {
    return this.depuis < this.duree
  }

  /** À quel point elle doit être ramassée pour tourner, de 0 à 1 : elle se met en boule, puis s'ouvre avant d'avoir fini. */
  get enBoule(): number {
    if (!this.tourne) return 0
    const ou = this.depuis / this.duree
    return Math.min(1, ou / 0.14) * Math.max(0, Math.min(1, (0.72 - ou) / 0.24))
  }

  /** De combien elle a tourné, en radians. */
  get angle(): number {
    if (!this.tourne) return 0
    return this.vers + (this.de - this.vers) * (1 - this.depuis / this.duree) ** FREINE
  }

  /** `tours` : combien, négatif dans l'autre sens. Si elle tournait déjà, elle repart de là où elle en est. */
  lancer(tours: number, duree: number): void {
    const ici = this.angle
    this.de = ici - Math.round(ici / ENTIER) * ENTIER
    this.vers = tours * ENTIER
    this.depuis = 0
    this.duree = duree
  }

  /** Il ne lui reste que ce temps-là : elle finit par le plus court, en secondes. */
  finir(duree: number): void {
    if (this.tourne && this.duree - this.depuis > duree) this.lancer(0, duree)
  }

  avancer(dt: number): void {
    this.depuis += dt
  }
}
