import { Branchee } from './branchee'
import type { Agir } from './commandes'
import { estCommune, type Touche } from './touches'

const ZONE_MORTE = 0.16
/** Un manche un peu usé ne va plus tout à fait au bout : il compte déjà pour poussé à fond. */
const A_FOND = 0.92
/** Vitesse du regard au manche droit, en radians par seconde. */
const VITESSE_REGARD = 3.7

/** Au-delà de 1, le regard répond doucement au centre du manche, et vite au bord. */
const DOUCEUR = 1.6
/** Une gâchette compte dès qu'elle est enfoncée de cette part. */
const GACHETTE = 0.2

/** Deux boutons pressés ensemble : le second arrive au plus ce temps après le premier, en secondes. */
const PRESQUE = 0.13

/** Une manette, si elle est branchée. Elle ne prévient pas : on la lit à chaque image. */
export class Manette {
  x = 0
  y = 0
  regard = { lacet: 0, tangage: 0 }
  private readonly branchee = new Branchee()
  /** Ce que fait chaque bouton, et ce que font deux boutons ensemble. */
  private boutons: readonly { action: string; numeros: readonly number[] }[] = []
  private ensembles: readonly { action: string; deux: readonly [string, string] }[] = []
  /** Les actions en cours, et depuis combien de temps chacune a commencé, en secondes. */
  private readonly appuyes = new Set<string>()
  private readonly depuis = new Map<string, number>()
  /** Enfoncés quand le perso a changé, ces boutons ne comptent qu'une fois relâchés. */
  private readonly perimes = new Set<number>()

  constructor(private readonly agir: Agir) {}

  get playstation(): boolean {
    return this.branchee.playstation
  }

  /** Il s'en sert à cet instant. */
  get utilisee(): boolean {
    return this.x !== 0 || this.y !== 0 || this.regard.lacet !== 0 || this.regard.tangage !== 0 || this.appuyes.size > 0
  }

  /** Les actions dont le bouton est enfoncé. */
  get gardees(): Iterable<string> {
    return this.appuyes
  }

  /** Voir `Commandes.donner`. */
  donner(touches: readonly Touche[]): void {
    for (const { action, numeros } of this.boutons) {
      if (estCommune(action) || !this.appuyes.delete(action)) continue
      for (const numero of numeros) this.perimes.add(numero)
    }
    this.boutons = touches.flatMap(({ action, manette }) => (action !== undefined && manette ? [{ action, numeros: manette }] : []))
    this.ensembles = touches.flatMap(({ action, ensemble }) => (action !== undefined && ensemble ? [{ action, deux: ensemble }] : []))
  }

  /** Les boutons enfoncés à cet instant ne comptent qu'une fois relâchés : ils servaient à autre chose. */
  oublier(): void {
    this.branchee.lire()?.buttons.forEach((bouton, numero) => {
      if (estEnfonce(bouton)) this.perimes.add(numero)
    })
    this.appuyes.clear()
  }

  lire(dt: number): this {
    const manette = this.branchee.lire()
    const [gx, gy] = horsZoneMorte(manette?.axes[0], manette?.axes[1])
    const [dx, dy] = horsZoneMorte(manette?.axes[2], manette?.axes[3])
    this.x = gx
    this.y = -gy
    const vif = Math.hypot(dx, dy) ** (DOUCEUR - 1) * VITESSE_REGARD * dt
    this.regard = { lacet: -dx * vif, tangage: dy * vif * 0.7 }
    for (const numero of this.perimes) if (!estEnfonce(manette?.buttons[numero])) this.perimes.delete(numero)
    for (const [action, temps] of this.depuis) this.depuis.set(action, temps + dt)
    for (const { action, numeros } of this.boutons) {
      if (!numeros.some((numero) => !this.perimes.has(numero) && estEnfonce(manette?.buttons[numero]))) this.appuyes.delete(action)
      else if (!this.appuyes.has(action)) {
        this.appuyes.add(action)
        if (!this.completer(action)) this.agir(action)
      }
    }
    return this
  }

  /** Le second de deux boutons, juste après le premier, fait ce que font les deux ensemble. Le premier est déjà parti : seul, il n'attend jamais. Si l'ensemble ne donne rien, le second fait ce qu'il fait d'habitude. */
  private completer(second: string): boolean {
    this.depuis.set(second, 0)
    return this.ensembles.some(({ action, deux: [un, deux] }) => {
      if (second !== un && second !== deux) return false
      const premier = second === un ? deux : un
      return this.appuyes.has(premier) && this.depuis.get(premier)! <= PRESQUE && this.agir(action)
    })
  }
}

const estEnfonce = (bouton?: { pressed: boolean; value: number }): boolean => bouton !== undefined && (bouton.pressed || bouton.value > GACHETTE)

/** Un manche au repos n'est jamais tout à fait à zéro. */
function horsZoneMorte(x = 0, y = 0): [number, number] {
  const longueur = Math.hypot(x, y)
  if (longueur < ZONE_MORTE) return [0, 0]
  const utile = Math.min(1, (longueur - ZONE_MORTE) / (A_FOND - ZONE_MORTE)) / longueur
  return [x * utile, y * utile]
}
