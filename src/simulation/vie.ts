/** Toute sa vie. Sans prendre de coup pendant ce temps, elle remonte à cette vitesse, en points par seconde. */
export const PLEINE = 100
const [CALME, REMONTE] = [4, 16]
/** À terre, il reste là ce temps-là avant de reprendre un peu plus loin, en secondes. */
export const A_TERRE = 0.55
/** Ce que lui rend une esquive parfaite ou un contre, et celui qu'il achève. */
export const [BIEN_JOUE, ACHEVE] = [10, 7]

/** Ce qui reste au perso, quel qu'il soit. Elle revient d'elle-même quand on ne le touche plus, et plus vite quand il se bat bien. */
export class Vie {
  points = PLEINE
  /** Temps depuis le dernier coup reçu, et depuis qu'il est à terre. En secondes. */
  depuis = Infinity
  aTerre: number | null = null
  /** Elle remonte d'elle-même quand on le laisse tranquille. Face à un boss, non. */
  remonte = true

  revenir(): void {
    this.points = PLEINE
    this.depuis = Infinity
    this.aTerre = null
  }

  perdre(combien: number): void {
    if (this.aTerre !== null || combien <= 0) return
    this.points = Math.max(0, this.points - combien)
    this.depuis = 0
    if (this.points === 0) this.aTerre = 0
  }

  gagner(combien: number): void {
    if (this.aTerre === null) this.points = Math.min(PLEINE, this.points + combien)
  }

  /** Vrai quand il a fini d'être à terre. */
  avancer(dt: number): boolean {
    if (this.aTerre !== null) return (this.aTerre += dt) >= A_TERRE
    this.depuis += dt
    if (this.remonte && this.depuis > CALME) this.gagner(REMONTE * dt)
    return false
  }
}
