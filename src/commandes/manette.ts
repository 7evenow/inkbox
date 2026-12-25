import type { Action, Agir } from './commandes'

const ZONE_MORTE = 0.16
/** Un manche un peu usé ne va plus tout à fait au bout : il compte déjà pour poussé à fond. */
const A_FOND = 0.92
/** Vitesse du regard au manche droit, en radians par seconde. */
const VITESSE_REGARD = 3.7

/** Au-delà de 1, le regard répond doucement au centre du manche, et vite au bord. */
const DOUCEUR = 1.6
/** Une gâchette compte dès qu'elle est enfoncée de cette part. */
const GACHETTE = 0.2

/**
 * Les boutons d'une manette classique, par leur numéro. Tout ce qui se fait en regardant est sous les index :
 * le pouce droit reste sur la caméra. Les coups, eux, se donnent du pouce, comme dans tous les jeux de combat.
 */
const BOUTONS = {
  saut: [0],
  glisse: [1],
  /** X, ou carré : les coups rapides. Y, ou triangle : l'arme en main. */
  frappe: [2],
  arme: [3],
  /** LB, ou L1. Gardé, il se couvre. Il servira aussi avec un autre bouton. */
  contre: [4],
  /** RB. */
  fouet: [5],
  /** RT, celle qui se garde longtemps, et LT. */
  encre: [7],
  dash: [6],
  /** Croix : vers le haut, l'arme ; à gauche, la capuche ; le reste, le rail. */
  changer: [12],
  capuche: [14],
  rail: [13, 15],
  menu: [9],
  retour: [8],
} as const satisfies Partial<Record<Action, readonly number[]>>
/** Triangle et rond ensemble : le finisher. Le second bouton arrive au plus ce temps après le premier, en secondes. */
const [ENSEMBLE, PRESQUE] = [['arme', 'glisse'], 0.13] as const
type Bouton = keyof typeof BOUTONS
const NOMS = Object.keys(BOUTONS) as Bouton[]

/** Une manette, si elle est branchée. Elle ne prévient pas : on la lit à chaque image. */
export class Manette {
  x = 0
  y = 0
  regard = { lacet: 0, tangage: 0 }
  private readonly appuyes = new Set<Bouton>()
  /** Temps depuis que chacun des deux est enfoncé, en secondes. */
  private readonly depuis = { arme: Infinity, glisse: Infinity }

  constructor(private readonly agir: Agir) {}

  get sautGarde(): boolean {
    return this.appuyes.has('saut')
  }

  get glisseGarde(): boolean {
    return this.appuyes.has('glisse')
  }

  get fouetGarde(): boolean {
    return this.appuyes.has('fouet')
  }

  get encreGardee(): boolean {
    return this.appuyes.has('encre')
  }

  get railGarde(): boolean {
    return this.appuyes.has('rail')
  }

  get frappeGardee(): boolean {
    return this.appuyes.has('frappe')
  }

  get armeGardee(): boolean {
    return this.appuyes.has('arme')
  }

  get contreGarde(): boolean {
    return this.appuyes.has('contre')
  }

  lire(dt: number): this {
    const manette = manettes().find((candidate) => candidate?.connected && candidate.mapping === 'standard')
    const [gx, gy] = horsZoneMorte(manette?.axes[0], manette?.axes[1])
    const [dx, dy] = horsZoneMorte(manette?.axes[2], manette?.axes[3])
    this.x = gx
    this.y = -gy
    const vif = Math.hypot(dx, dy) ** (DOUCEUR - 1) * VITESSE_REGARD * dt
    this.regard = { lacet: -dx * vif, tangage: dy * vif * 0.7 }
    for (const nom of ENSEMBLE) this.depuis[nom] += dt
    for (const nom of NOMS) {
      if (!BOUTONS[nom].some((numero) => estEnfonce(manette?.buttons[numero]))) this.appuyes.delete(nom)
      else if (!this.appuyes.has(nom)) {
        this.appuyes.add(nom)
        if (!this.finit(nom)) this.agir(nom)
      }
    }
    return this
  }

  /** Le second des deux boutons, juste après le premier, fait un finisher. Le premier est déjà parti : seul, il n'attend jamais. S'il n'y a rien à finir, le second fait ce qu'il fait d'habitude. */
  private finit(nom: Bouton): boolean {
    if (nom !== 'arme' && nom !== 'glisse') return false
    const autre = nom === 'arme' ? 'glisse' : 'arme'
    this.depuis[nom] = 0
    return this.appuyes.has(autre) && this.depuis[autre] <= PRESQUE && this.agir('finisher')
  }
}

const estEnfonce = (bouton?: GamepadButton): boolean => bouton !== undefined && (bouton.pressed || bouton.value > GACHETTE)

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
  const utile = Math.min(1, (longueur - ZONE_MORTE) / (A_FOND - ZONE_MORTE)) / longueur
  return [x * utile, y * utile]
}
