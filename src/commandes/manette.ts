import type { Action, Agir } from './commandes'

const ZONE_MORTE = 0.16
/** Vitesse du regard au manche droit, en radians par seconde. */
const VITESSE_REGARD = 3.4

/** Place de chaque bouton sur une manette classique. */
const BOUTONS: readonly { numero: number; action: Action }[] = [
  { numero: 0, action: 'saut' },
  { numero: 1, action: 'glisse' },
  { numero: 2, action: 'dash' },
  { numero: 3, action: 'fouet' },
  { numero: 4, action: 'dash' },
  { numero: 7, action: 'mèche' },
  { numero: 9, action: 'menu' },
  { numero: 13, action: 'retour' },
]

/** Une manette, si elle est branchée. Elle ne prévient pas : on la lit à chaque image. */
export class Manette {
  x = 0
  y = 0
  sautGarde = false
  glisseGarde = false
  mecheGardee = false
  fouetGarde = false
  regard = { lacet: 0, tangage: 0 }
  private readonly appuyes = new Set<number>()

  constructor(private readonly agir: Agir) {}

  lire(dt: number): this {
    const manette = manettes().find((candidate) => candidate?.connected && candidate.mapping === 'standard')
    const [gx, gy] = horsZoneMorte(manette?.axes[0], manette?.axes[1])
    const [dx, dy] = horsZoneMorte(manette?.axes[2], manette?.axes[3])
    this.x = gx
    this.y = -gy
    this.regard = { lacet: -dx * Math.abs(dx) * VITESSE_REGARD * dt, tangage: dy * Math.abs(dy) * VITESSE_REGARD * 0.7 * dt }
    this.sautGarde = manette?.buttons[0]?.pressed ?? false
    this.glisseGarde = manette?.buttons[1]?.pressed ?? false
    this.mecheGardee = manette?.buttons[7]?.pressed ?? false
    this.fouetGarde = manette?.buttons[3]?.pressed ?? false
    for (const { numero, action } of BOUTONS) {
      if (!manette?.buttons[numero]?.pressed) this.appuyes.delete(numero)
      else if (!this.appuyes.has(numero)) {
        this.appuyes.add(numero)
        this.agir(action)
      }
    }
    return this
  }
}

function manettes(): readonly (Gamepad | null)[] {
  try {
    return navigator.getGamepads?.() ?? []
  } catch {
    // Interdit dans certaines pages : on joue sans manette.
    return []
  }
}

/** Un manche au repos n'est jamais tout à fait à zéro. */
function horsZoneMorte(x = 0, y = 0): [number, number] {
  const longueur = Math.hypot(x, y)
  if (longueur < ZONE_MORTE) return [0, 0]
  const utile = Math.min(1, (longueur - ZONE_MORTE) / (1 - ZONE_MORTE)) / longueur
  return [x * utile, y * utile]
}
