import type { Agir } from './commandes'
import { estCommune, type Touche } from './touches'

/** Ces touches se lisent par leur place : ZQSD sur un clavier français, WASD sur un clavier anglais. */
const DIRECTIONS: Record<string, readonly [number, number]> = {
  KeyW: [0, 1],
  KeyS: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

export class Clavier {
  /** Vrai quand le panneau est ouvert. */
  libre = true
  /** L'action de chaque touche, par sa place ou par sa lettre. */
  private readonly actions = new Map<string, string>()
  /** Les touches enfoncées, et ce que chacune demande. Null : rien, ou plus rien. */
  private readonly enfoncees = new Map<string, string | null>()

  constructor(agir: Agir) {
    addEventListener('keydown', (evenement) => {
      const { code } = evenement
      if (evenement.metaKey || evenement.altKey) return
      if (evenement.ctrlKey && this.estUnRaccourci(evenement)) return
      // Maj et Tab ensemble : entrer dans le panneau sans la souris, s'il est ouvert.
      if (code === 'Tab' && evenement.shiftKey && this.libre) return
      if (pourLePanneau(evenement)) return
      const action = this.actions.get(code) ?? this.actions.get(evenement.key.toLowerCase())
      if (!action && !(code in DIRECTIONS)) return
      const nouvelle = !evenement.repeat && !this.enfoncees.has(code)
      if (action && nouvelle && !agir(action)) return
      if (!this.enfoncees.has(code)) this.enfoncees.set(code, action ?? null)
      evenement.preventDefault()
    })
    addEventListener('keyup', ({ code }) => this.enfoncees.delete(code))
    // Une touche relâchée hors de la page ne prévient pas : on repart de zéro.
    addEventListener('blur', () => this.enfoncees.clear())
    // Le navigateur garde Ctrl et W pour lui : s'il ferme la page pendant une glissade, il demande d'abord.
    addEventListener('beforeunload', (evenement) => {
      if (this.ctrl && !this.libre) evenement.preventDefault()
    })
  }

  /** Voir `Commandes.donner`. */
  donner(touches: readonly Touche[]): void {
    this.actions.clear()
    for (const { action, clavier = [] } of touches) if (action !== undefined) for (const touche of clavier) this.actions.set(touche, action)
    for (const [code, action] of this.enfoncees) if (action !== null && !estCommune(action)) this.enfoncees.set(code, null)
  }

  /** Les touches enfoncées à cet instant ne demandent plus rien. */
  oublier(): void {
    for (const code of this.enfoncees.keys()) this.enfoncees.set(code, null)
  }

  get x(): number {
    return this.somme(0)
  }

  get y(): number {
    return this.somme(1)
  }

  /** Les actions dont la touche est enfoncée. */
  get gardees(): string[] {
    return [...this.enfoncees.values()].flatMap((action) => action ?? [])
  }

  private get ctrl(): boolean {
    return this.enfoncees.has('ControlLeft') || this.enfoncees.has('ControlRight')
  }

  /**
   * Ctrl sert à glisser. En jeu, Ctrl et une lettre n'enregistrent ni n'impriment donc plus la page.
   * Panneau ouvert, ses raccourcis reviennent, sauf sur les touches pour courir et sauter.
   */
  private estUnRaccourci(evenement: KeyboardEvent): boolean {
    const { code } = evenement
    if (code in DIRECTIONS || code === 'Space' || code.startsWith('Control')) return false
    if (this.libre) return true
    if (/^(Key|Digit|Numpad)/.test(code)) evenement.preventDefault()
    return false
  }

  private somme(axe: 0 | 1): number {
    let somme = 0
    for (const [code, direction] of Object.entries(DIRECTIONS)) if (this.enfoncees.has(code)) somme += direction[axe]
    return Math.max(-1, Math.min(1, somme))
  }
}

/** Un curseur ou un bouton choisi au clavier garde ses propres touches : flèches, Espace et Tab. */
function pourLePanneau({ code, target }: KeyboardEvent): boolean {
  if (code === 'Escape' || !(target instanceof HTMLElement) || !target.matches('input, button, textarea')) return false
  return target.matches('textarea') || code === 'Tab' || code === 'Space' || code.startsWith('Arrow')
}
