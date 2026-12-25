import { melanger } from '../../commun/maths'
import type { Etape, Role } from './partition'

/** Un bout d'une traversée : à quel moment il y est, où (devant, à gauche, au-dessus du sol, en mètres), et de combien il penche à sa gauche en filant vers le suivant. */
export type Bout = readonly [quand: number, devant: number, gauche: number, haut: number, roulis?: number]
/** À chaque bout, il se retourne en ce temps, en secondes. */
const VOLTE = 0.045
const DEGRES = 180 / Math.PI

/** Il traverse d'un bout à l'autre, encore et encore : il file couché sur sa ligne, et se retourne d'un coup à chaque bout. `vers` : son cap une fois au dernier, en degrés. */
export function traversees(bouts: readonly Bout[], vers: number): Required<Pick<Role, 'sol' | 'haut' | 'cap' | 'bascule'>> {
  const [cap, bascule]: [Etape[], Etape[]] = [[], []]
  let avant = 0
  bouts.forEach(([quand, devant, gauche, haut, roulis = 0], i) => {
    const suivant = bouts[i + 1]
    const [ex, ey, eh] = suivant ? [suivant[1] - devant, suivant[2] - gauche, suivant[3] - haut] : [0, 0, 0]
    const voulu = suivant ? Math.atan2(ey, ex) * DEGRES : vers
    // Par le chemin le plus court.
    const ici = i === 0 ? voulu : avant + ((((voulu - avant) % 360) + 540) % 360) - 180
    const penche = suivant ? -Math.atan2(eh, Math.hypot(ex, ey)) * DEGRES : 0
    if (i > 0) {
      cap.push([quand - VOLTE / 2, [avant]])
      bascule.push([quand - VOLTE / 2, bascule[bascule.length - 1]![1]])
    }
    cap.push([quand + (i > 0 ? VOLTE / 2 : 0), [ici]])
    bascule.push([quand + (i > 0 ? VOLTE / 2 : 0), [penche, roulis]])
    avant = ici
  })
  return {
    sol: bouts.map(([quand, devant, gauche]) => [quand, [devant, gauche], 'doux']),
    haut: bouts.map(([quand, , , haut]) => [quand, [haut], 'doux']),
    cap,
    bascule,
  }
}

/** Le moment où il est au milieu de chaque traversée. */
export const milieux = (bouts: readonly Bout[]): number[] => bouts.slice(1).map(([quand], i) => melanger(bouts[i]![0], quand, 0.5))

/** Un tour : de quel moment à quel moment, le milieu (devant, à gauche), et ce qui change en tournant : la distance au milieu, et l'angle, en degrés (0 devant, 90 à gauche). */
interface Tour {
  readonly de: number
  readonly a: number
  readonly autour: readonly [devant: number, gauche: number]
  readonly rayon: readonly [de: number, a: number]
  readonly angle: readonly [de: number, a: number]
}
/** Une étape tous les tant de degrés : assez pour que le cercle soit rond. */
const FACETTE = 20

/** Il tourne autour d'un point, et regarde toujours vers lui. */
export function tourner({ de, a, autour: [devant, gauche], rayon, angle }: Tour): Required<Pick<Role, 'sol' | 'cap'>> {
  const nombre = Math.max(2, Math.ceil(Math.abs(angle[1] - angle[0]) / FACETTE))
  const places = Array.from({ length: nombre + 1 }, (_, i) => i / nombre)
  const ici = (part: number) => melanger(angle[0], angle[1], part)
  return {
    sol: places.map((part) => {
      const [loin, vers] = [melanger(rayon[0], rayon[1], part), ici(part) / DEGRES]
      return [melanger(de, a, part), [devant + loin * Math.cos(vers), gauche + loin * Math.sin(vers)]]
    }),
    cap: places.map((part) => [melanger(de, a, part), [ici(part) + 180]]),
  }
}

/** Un arc debout : de quel moment à quel moment, son milieu (devant, à gauche, au-dessus du sol), le côté où il retombe (0 devant, 90 à gauche), et ce qui change en chemin : la distance au milieu, et l'angle, en degrés (0 à plat de ce côté, 90 tout en haut, 180 à plat de l'autre côté). */
interface Arc {
  readonly de: number
  readonly a: number
  readonly autour: readonly [devant: number, gauche: number, haut: number]
  readonly vers: number
  readonly rayon: readonly [de: number, a: number]
  readonly angle: readonly [de: number, a: number]
  /** Il accélère, comme ce qui tombe. Sinon il ralentit, comme ce qui monte. */
  readonly tombe: boolean
}
/** Le milieu de son corps est à cette hauteur au-dessus de ses pieds, en mètres : c'est lui qui suit l'arc. */
const MILIEU = 0.95

/** Balancé au bout d'une corde, d'un seul bloc : il tourne avec elle, la poitrine vers là où il retombe. */
export function balancer({ de, a, autour: [devant, gauche, haut], vers, rayon, angle, tombe }: Arc): Required<Pick<Role, 'sol' | 'haut' | 'cap' | 'bascule'>> {
  const nombre = Math.max(2, Math.ceil(Math.abs(angle[1] - angle[0]) / FACETTE) * 2)
  const etapes = Array.from({ length: nombre + 1 }, (_, i) => {
    const temps = i / nombre
    const part = tombe ? temps ** 2 : 1 - (1 - temps) ** 2
    const [loin, ici] = [melanger(rayon[0], rayon[1], part), melanger(angle[0], angle[1], part)]
    const plat = loin * Math.cos(ici / DEGRES)
    return { quand: melanger(de, a, temps), ici, devant: devant + plat * Math.cos(vers / DEGRES), gauche: gauche + plat * Math.sin(vers / DEGRES), haut: haut + loin * Math.sin(ici / DEGRES) - MILIEU }
  })
  return {
    sol: etapes.map((etape) => [etape.quand, [etape.devant, etape.gauche]]),
    haut: etapes.map((etape) => [etape.quand, [etape.haut]]),
    cap: [[de, [vers]], [a, [vers]]],
    bascule: etapes.map(({ quand, ici }) => [quand, [90 - ici, 0]]),
  }
}
