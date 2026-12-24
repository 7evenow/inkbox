import type { Action, Agir, ElementsDeJeu } from './commandes'

/** Le pouce gauche court dans cette part de l'écran, le droit regarde dans le reste. */
const COTE_COURSE = 0.42
/** Course du manche, en pixels. */
const RAYON = 52
const VITESSE = 0.0062

/** Le téléphone : un manche qui apparaît sous le pouce gauche, le regard à droite, un bouton par geste. */
export class Doigts {
  x = 0
  y = 0
  private readonly gardes = new Set<Action>()
  private lacet = 0
  private tangage = 0
  private course: { doigt: number; x: number; y: number } | null = null
  private regard: { doigt: number; x: number; y: number } | null = null

  constructor({ scene, boutonSaut, boutonGlisse, boutonDash, manche }: ElementsDeJeu, agir: Agir) {
    const bouton = manche.firstElementChild as HTMLElement

    scene.addEventListener('pointerdown', (evenement) => {
      if (evenement.pointerType === 'mouse') return
      const { pointerId: doigt, clientX: x, clientY: y } = evenement
      scene.setPointerCapture(doigt)
      if (x < innerWidth * COTE_COURSE && !this.course) {
        this.course = { doigt, x, y }
        manche.style.transform = `translate(${x}px, ${y}px)`
        manche.classList.add('visible')
      } else if (!this.regard) {
        this.regard = { doigt, x, y }
      }
    })

    scene.addEventListener('pointermove', (evenement) => {
      const { pointerId: doigt, clientX: x, clientY: y } = evenement
      if (this.course?.doigt === doigt) {
        const dx = x - this.course.x
        const dy = y - this.course.y
        const force = Math.min(1, Math.hypot(dx, dy) / RAYON)
        const angle = Math.atan2(dy, dx)
        this.x = Math.cos(angle) * force
        this.y = -Math.sin(angle) * force
        bouton.style.transform = `translate(${this.x * RAYON}px, ${-this.y * RAYON}px)`
      } else if (this.regard?.doigt === doigt) {
        this.lacet -= (x - this.regard.x) * VITESSE
        this.tangage += (y - this.regard.y) * VITESSE
        this.regard.x = x
        this.regard.y = y
      }
    })

    const lever = ({ pointerId: doigt }: PointerEvent) => {
      if (this.course?.doigt === doigt) {
        this.course = null
        this.x = this.y = 0
        manche.classList.remove('visible')
        bouton.style.transform = ''
      }
      if (this.regard?.doigt === doigt) this.regard = null
    }
    scene.addEventListener('pointerup', lever)
    scene.addEventListener('pointercancel', lever)

    this.brancher(boutonSaut, 'saut', agir)
    this.brancher(boutonGlisse, 'glisse', agir)
    this.brancher(boutonDash, 'dash', agir)
  }

  get sautGarde(): boolean {
    return this.gardes.has('saut')
  }

  get glisseGarde(): boolean {
    return this.gardes.has('glisse')
  }

  /** Le mouvement du regard depuis la dernière image. */
  relever(): { lacet: number; tangage: number } {
    const regard = { lacet: this.lacet, tangage: this.tangage }
    this.lacet = this.tangage = 0
    return regard
  }

  private brancher(bouton: HTMLElement, action: Action, agir: Agir): void {
    bouton.addEventListener('pointerdown', (evenement) => {
      evenement.preventDefault()
      bouton.setPointerCapture(evenement.pointerId)
      this.gardes.add(action)
      agir(action)
    })
    for (const fin of ['pointerup', 'pointercancel'] as const) bouton.addEventListener(fin, () => this.gardes.delete(action))
  }
}
