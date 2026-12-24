import type { Action, Agir } from './commandes'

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

const ACTIONS: Record<string, Action> = {
  Space: 'saut',
  ShiftLeft: 'glisse',
  ShiftRight: 'glisse',
  KeyC: 'glisse',
  KeyJ: 'mèche',
  KeyE: 'fouet',
  Tab: 'menu',
  Escape: 'menu',
}

/** Celles-ci se lisent par leur lettre : le M n'est pas à la même place sur tous les claviers. */
const LETTRES: Record<string, Action> = {
  k: 'dash',
  r: 'retour',
  h: 'capuche',
  m: 'son',
}

export class Clavier {
  /** Vrai quand le panneau est ouvert. */
  libre = true
  private readonly enfoncees = new Set<string>()

  constructor(agir: Agir) {
    addEventListener('keydown', (evenement) => {
      const { code } = evenement
      if (evenement.ctrlKey || evenement.metaKey || evenement.altKey) return
      // Maj et Tab ensemble : entrer dans le panneau sans la souris, s'il est ouvert.
      if (code === 'Tab' && evenement.shiftKey && this.libre) return
      if (pourLePanneau(evenement)) return
      const action = ACTIONS[code] ?? LETTRES[evenement.key.toLowerCase()]
      if (!action && !(code in DIRECTIONS)) return
      const nouvelle = !evenement.repeat && !this.enfoncees.has(code)
      if (action && nouvelle && !agir(action)) return
      this.enfoncees.add(code)
      evenement.preventDefault()
    })
    addEventListener('keyup', ({ code }) => this.enfoncees.delete(code))
    // Une touche relâchée hors de la page ne prévient pas : on repart de zéro.
    addEventListener('blur', () => this.enfoncees.clear())
  }

  get x(): number {
    return this.somme(0)
  }

  get y(): number {
    return this.somme(1)
  }

  get sautGarde(): boolean {
    return this.enfoncees.has('Space')
  }

  get glisseGarde(): boolean {
    return this.enfoncees.has('ShiftLeft') || this.enfoncees.has('ShiftRight') || this.enfoncees.has('KeyC')
  }

  get mecheGardee(): boolean {
    return this.enfoncees.has('KeyJ')
  }

  get fouetGarde(): boolean {
    return this.enfoncees.has('KeyE')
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
