/** Ce que la page sait des manettes : tout va bien, il y en a une qu'elle ne sait pas lire, ou elle n'a pas le droit de regarder. */
export type Etat = 'aucune' | 'lue' | 'inconnue' | 'interdite'

/** Les boutons et les manches d'une manette, rangés comme sur une manette classique. */
export interface Lue {
  axes: readonly number[]
  buttons: readonly { pressed: boolean; value: number }[]
}

/** Un manche compte à partir de là pour dire que quelqu'un tient cette manette. */
const TENUE = 0.5
/** Les manettes de PlayStation, sous leurs différents noms. */
const PLAYSTATION = /054c|dualsense|dualshock|wireless controller/i
/** Le bouton PS, puis le pavé tactile, dans leur ordre à elles. */
const AU_MILIEU = [12, 13] as const
/** Dans leur ordre à elles, où sont croix, rond, carré, triangle, L1, R1, L2, R2, Create, Options, L3 et R3. */
const RANGS = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const
const [CROIX, HUITIEME] = [9, 2 / 7] as const
/** Haut, bas, gauche, droite : les crans de la croix, dans le sens des aiguilles d'une montre depuis le haut. */
const CRANS = [[7, 0, 1], [3, 4, 5], [5, 6, 7], [1, 2, 3]] as const

/** Choisit la manette qu'il tient. D'autres peuvent être là sans que personne n'y touche : celles que Steam ou DS4Windows inventent, par exemple. */
export class Branchee {
  etat: Etat = 'aucune'
  private numero = -1
  /** Celle qu’il tient est une manette de PlayStation. */
  playstation = false

  lire(): Lue | undefined {
    let toutes: Gamepad[]
    try {
      toutes = [...(navigator.getGamepads?.() ?? [])].filter((manette) => manette?.connected === true) as Gamepad[]
    } catch {
      this.etat = 'interdite'
      return undefined
    }
    const lisibles = toutes.flatMap((manette) => {
      const lue = ranger(manette)
      return lue ? [{ numero: manette.index, lue }] : []
    })
    this.etat = lisibles.length > 0 ? 'lue' : toutes.length > 0 ? 'inconnue' : 'aucune'
    const actuelle = lisibles.find(({ numero }) => numero === this.numero)
    // Deux qui bougent ensemble sont la même, vue deux fois : il garde la sienne.
    const choisie = actuelle && tenue(actuelle.lue) ? actuelle : (lisibles.find(({ lue }) => tenue(lue)) ?? actuelle ?? lisibles[0])
    this.numero = choisie?.numero ?? -1
    this.playstation = PLAYSTATION.test(toutes.find(({ index }) => index === this.numero)?.id ?? '')
    return choisie?.lue
  }
}

const tenue = ({ axes, buttons }: Lue): boolean => buttons.some(({ pressed }) => pressed) || axes.slice(0, 4).some((axe) => Math.abs(axe) > TENUE)

/** Certains navigateurs donnent la manette de PS5 telle quelle, dans son ordre à elle. */
function ranger({ mapping, id, axes, buttons }: Gamepad): Lue | null {
  if (mapping === 'standard') return { axes, buttons }
  if (!PLAYSTATION.test(id) || buttons.length < 10 || axes.length < 6) return null
  const cran = Math.round(((axes[CROIX] ?? Infinity) + 1) / HUITIEME)
  const croix = CRANS.map((crans) => crans.some((un) => un === cran)).map((pressed) => ({ pressed, value: Number(pressed) }))
  const ceux = (rangs: readonly number[]) => rangs.map((rang) => buttons[rang] ?? { pressed: false, value: 0 })
  return { axes: [axes[0]!, axes[1]!, axes[2]!, axes[5]!], buttons: [...ceux(RANGS), ...croix, ...ceux(AU_MILIEU)] }
}
