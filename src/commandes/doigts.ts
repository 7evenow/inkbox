import type { Agir, ElementsDeJeu } from './commandes'
import { estCommune, type Touche } from './touches'

/** Le pouce gauche court dans cette part de l'écran, le droit regarde dans le reste. */
const COTE_COURSE = 0.42
/** Course du manche, en pixels. */
const RAYON = 52
const VITESSE = 0.0062

/** Le téléphone : un manche qui apparaît sous le pouce gauche, le regard à droite, un bouton par geste. */
export class Doigts {
  x = 0
  y = 0
  /** Les actions dont le bouton est enfoncé. */
  readonly gardees = new Set<string>()
  private lacet = 0
  private tangage = 0
  private course: { doigt: number; x: number; y: number } | null = null
  private regard: { doigt: number; x: number; y: number } | null = null

  constructor(
    { scene, boutonSaut, boutonGlisse, manche }: ElementsDeJeu,
    private readonly agir: Agir,
  ) {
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

    scene.addEventListener('pointermove', ({ pointerId: doigt, clientX: x, clientY: y }) => {
      if (this.course?.doigt === doigt) {
        const dx = x - this.course.x
        const dy = y - this.course.y
        const force = Math.min(1, Math.hypot(dx, dy) / RAYON)
        const angle = Math.atan2(dy, dx)
        this.x = Math.cos(angle) * force
        this.y = -Math.sin(angle) * force
        bouton.style.transform = `translate(${this.x * RAYON}px, ${-this.y * RAYON}px)`
      } else this.tournerLeRegard(doigt, x, y)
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

    this.brancher(boutonSaut, 'saut')
    this.brancher(boutonGlisse, 'glisse')
  }

  /** Voir `Commandes.donner`. Les boutons du perso d'avant sont partis avec sa place dans la page. */
  donner(touches: readonly Touche[], racine: HTMLElement): void {
    for (const action of this.gardees) if (!estCommune(action)) this.gardees.delete(action)
    for (const { action, doigts } of touches) {
      if (action === undefined || !doigts) continue
      const bouton = document.createElement('button')
      Object.assign(bouton, { id: doigts.id, type: 'button', textContent: doigts.texte })
      racine.append(bouton)
      this.brancher(bouton, action)
      if (doigts.regarde) this.regarderDepuis(bouton)
    }
  }

  /** Le mouvement du regard depuis la dernière image. */
  relever(): { lacet: number; tangage: number } {
    const regard = { lacet: this.lacet, tangage: this.tangage }
    this.lacet = this.tangage = 0
    return regard
  }

  private tournerLeRegard(doigt: number, x: number, y: number): void {
    if (this.regard?.doigt !== doigt) return
    this.lacet -= (x - this.regard.x) * VITESSE
    this.tangage += (y - this.regard.y) * VITESSE
    this.regard = { doigt, x, y }
  }

  /** Le pouce qui garde ce bouton peut aussi glisser pour tourner le regard : il n'en a pas d'autre. */
  private regarderDepuis(bouton: HTMLElement): void {
    bouton.addEventListener('pointerdown', ({ pointerId: doigt, clientX: x, clientY: y }) => (this.regard ??= { doigt, x, y }))
    bouton.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => this.tournerLeRegard(pointerId, clientX, clientY))
    for (const fin of ['pointerup', 'pointercancel'] as const) {
      bouton.addEventListener(fin, ({ pointerId }) => {
        if (this.regard?.doigt === pointerId) this.regard = null
      })
    }
  }

  private brancher(bouton: HTMLElement, action: string): void {
    bouton.addEventListener('pointerdown', (evenement) => {
      evenement.preventDefault()
      bouton.setPointerCapture(evenement.pointerId)
      this.gardees.add(action)
      this.agir(action)
    })
    for (const fin of ['pointerup', 'pointercancel'] as const) bouton.addEventListener(fin, () => this.gardees.delete(action))
  }
}
