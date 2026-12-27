import type { BufferGeometry } from 'three'
import type { Coin } from '../voitures/tole'
import { courber, Etabli } from './etabli'

/** Les deux sacs que la rue se vole. Tous les deux ont leur milieu à l'origine et regardent vers +z : le jeu les pose dans une main, contre une hanche ou par terre. */

/** Demi-tailles, en mètres : large, haut, profond. Et là où la bandoulière s'accroche, de chaque côté. */
export const SAC_A_MAIN = { tailles: [0.16, 0.115, 0.06], anneaux: [0.155, 0.085] } as const
export const SAC_DE_SPORT = { tailles: [0.31, 0.155, 0.15], anneaux: [0.285, 0.05] } as const

/** Un sac en cuir à rabat, un peu mou, plus large en bas. */
export function sacAMain(premier: number): BufferGeometry {
  const etabli = new Etabli(premier)
  // Le bas s'affaisse un peu, le haut se resserre.
  const profil = [[-0.115, 0.118, 0.034], [-0.111, 0.146, 0.05], [-0.095, 0.16, 0.06], [-0.05, 0.163, 0.063], [0.01, 0.156, 0.058], [0.06, 0.147, 0.05], [0.092, 0.139, 0.041], [0.104, 0.128, 0.03]] as const
  etabli.volume('cuir', 'y', profil.map(([ou, a, b]) => ({ ou, tailles: [a, b], carre: 0.42 })), 40)
  const largeA = (y: number) => lire(profil.map(([ou, a]) => [ou, a]), y)
  const profondA = (y: number) => lire(profil.map(([ou, , b]) => [ou, b]), y)
  // Le rabat part de l'arrière, passe par-dessus, et descend devant en s'arrondissant.
  const COLONNES = 20
  const chemin: readonly (readonly [y: number, devant: number])[] = [[0.07, -1], [0.1, -0.86], [0.116, -0.4], [0.119, 0.2], [0.112, 0.75], [0.092, 1], [0.06, 1], [0.03, 1], [0, 1], [-0.03, 1], [-0.052, 1]]
  const rabat = (hors: number) => chemin.map(([y, devant], j) => Array.from({ length: COLONNES + 1 }, (_, i): Coin => {
    const u = (i / COLONNES) * 2 - 1
    // Ses deux coins du bas remontent.
    const remonte = j > 5 ? ((j - 5) / 5) * 0.034 * Math.max(0, (Math.abs(u) - 0.35) / 0.65) ** 2.2 : 0
    const la = y + remonte
    const bord = 1 - Math.max(0, Math.abs(u) - 0.86) * 1.3
    return [u * (largeA(Math.min(0.1, la)) + 0.004), la + hors * (Math.abs(devant) < 1 ? 1 : 0), devant * (profondA(Math.min(0.1, la)) * bord + 0.007 + hors)]
  }))
  etabli.piece('cuir', coque(rabat(0.009), rabat(0)), 40)
  // Un passepoil sombre souligne son bord, et une couture le double.
  const bas = rabat(0.007).at(-1)!
  const devant = rabat(0.007).slice(5)
  const bord = [...devant.map((rang) => rang[0]!), ...bas.slice(1, -1), ...devant.map((rang) => rang.at(-1)!).reverse()]
  etabli.sangle('cuirSombre', bord, 0.011, 0.011)
  // La patte et sa boucle.
  const patte: Coin[] = [[0, 0.05, 0.075], [0, 0.0, 0.082], [0, -0.05, 0.083], [0, -0.082, 0.077]]
  etabli.sangle('cuirSombre', courber(patte, 4), 0.032, 0.008)
  const [bx, by] = [0.026, 0.019]
  etabli.sangle('laiton', courber([[-bx, -0.045 - by, 0.088], [bx, -0.045 - by, 0.088], [bx, -0.045 + by, 0.088], [-bx, -0.045 + by, 0.088]].flatMap(([x, y, z], n, tous): Coin[] => {
    const suivant = tous[(n + 1) % 4]!
    return [[x!, y!, z!], [(x! + suivant[0]!) / 2, (y! + suivant[1]!) / 2, z!]]
  }), 3, true), 0.009, 0.008, [0, 0, 1], true)
  etabli.sangle('laiton', [[0, -0.062, 0.09], [0, -0.03, 0.09]], 0.007, 0.007)
  // De chaque côté, l'anneau où s'accroche la bandoulière.
  for (const cote of [1, -1]) {
    const [ax, ay] = SAC_A_MAIN.anneaux
    etabli.sangle('cuirSombre', [[cote * 0.152, 0.03, 0], [cote * 0.152, 0.075, 0]], 0.03, 0.01, [cote, 0, 0])
    etabli.sangle('laiton', Array.from({ length: 10 }, (_, i): Coin => [cote * ax, ay + 0.004 + Math.cos((i / 10) * 2 * Math.PI) * 0.017, Math.sin((i / 10) * 2 * Math.PI) * 0.017]), 0.007, 0.007, [1, 0, 0], true)
  }
  return etabli.terminer()
}

/** Un gros sac de sport, bourré : la fermeture ne ferme plus, et des billets dépassent. */
export function sacDeSport(premier: number): BufferGeometry {
  const etabli = new Etabli(premier)
  const bosses = [[-0.31, 0.098], [-0.303, 0.122], [-0.285, 0.138], [-0.22, 0.149], [-0.13, 0.143], [-0.03, 0.157], [0.07, 0.149], [0.15, 0.156], [0.23, 0.149], [0.285, 0.137], [0.303, 0.12], [0.31, 0.096]] as const
  // Posé, il s'aplatit : son dessous est plus carré que son dessus. `u` est la hauteur, `v` la profondeur.
  etabli.volume('nylon', 'x', bosses.map(([ou, r]) => ({ ou, tailles: [r, r * 1.04], carre: 0.8 })), 28)
  const autour = (r: number, de: number, a: number, x: number, pas = 26): Coin[] => Array.from({ length: pas + 1 }, (_, i): Coin => {
    const angle = de + ((a - de) * i) / pas
    const plier = (v: number) => Math.sign(v) * Math.abs(v) ** 0.8
    return [x, r * plier(Math.cos(angle)), r * 1.04 * plier(Math.sin(angle))]
  })
  // La fermeture bâille : une fente sombre, ses deux lèvres, et des liasses qui en sortent.
  const ouverture = (cote: number): Coin[] => Array.from({ length: 13 }, (_, i): Coin => {
    const x = -0.2 + (0.4 * i) / 12
    const bosse = Math.sin((i / 12) * Math.PI)
    return [x, 0.151 + 0.004 * bosse, cote * (0.006 + 0.038 * bosse)]
  })
  etabli.piece('encre', coque([ouverture(-1), ouverture(1)].map((rang) => rang.map(([x, y, z]): Coin => [x, y + 0.002, z])), [ouverture(-1), ouverture(1)].map((rang) => rang.map(([x, y, z]): Coin => [x, y - 0.02, z]))))
  for (const [n, [x, z, tour, penche, haut]] of ([[-0.1, 0.004, 0.3, 0.35, 0.05], [-0.02, -0.008, -0.25, -0.2, 0.066], [0.055, 0.006, 0.15, 0.45, 0.048], [0.115, -0.002, -0.5, 0.1, 0.038]] as const).entries()) liasse(etabli, [x, 0.145 + haut / 2, z], tour, penche, n % 2 ? 0.062 : 0.056)
  for (const cote of [1, -1]) etabli.sangle('metal', ouverture(cote), 0.012, 0.01, [0, 1, 0])
  // Deux sangles en font le tour, et montent en poignées.
  for (const x of [-0.115, 0.115]) etabli.sangle('sangle', autour(0.164, 0.62, 2 * Math.PI - 0.62, x), 0.038, 0.009, [0, 0.01, 0.01])
  for (const cote of [1, -1]) {
    etabli.sangle('sangle', courber([[-0.115, 0.126, cote * 0.102], [-0.105, 0.155, cote * 0.125], [-0.07, 0.15, cote * 0.16], [0, 0.132, cote * 0.172], [0.07, 0.15, cote * 0.16], [0.105, 0.155, cote * 0.125], [0.115, 0.126, cote * 0.102]], 4), 0.026, 0.011, [0, 0.4, cote])
    etabli.volume('cuirSombre', 'x', [-0.042, -0.034, 0.034, 0.042].map((ou, n) => ({ ou, milieu: [0.1335, cote * 0.171], tailles: n % 3 ? [0.018, 0.013] : [0.012, 0.008], carre: 0.8 })), 12)
  }
  // Une poche sur le côté, et les ronds cousus aux deux bouts.
  etabli.volume('nylon', 'x', [[-0.082, 0.034], [-0.074, 0.05], [0, 0.054], [0.074, 0.05], [0.082, 0.034]].map(([ou, a]) => ({ ou: ou!, milieu: [-0.022, 0.146], tailles: [a!, 0.024], carre: 0.5 })), 20)
  etabli.sangle('metal', [[-0.066, 0.014, 0.168], [0.066, 0.014, 0.168]], 0.009, 0.007)
  for (const cote of [1, -1]) {
    etabli.sangle('sangle', autour(0.118, 0, 2 * Math.PI, cote * 0.306, 24).slice(0, -1), 0.012, 0.012, [1, 0, 0], true)
    etabli.sangle('metal', Array.from({ length: 10 }, (_, i): Coin => [cote * (SAC_DE_SPORT.anneaux[0] + 0.03), SAC_DE_SPORT.anneaux[1] + Math.cos((i / 10) * 2 * Math.PI) * 0.024, Math.sin((i / 10) * 2 * Math.PI) * 0.024]), 0.009, 0.009, [1, 0, 0], true)
  }
  return etabli.terminer()
}

/** Des billets tenus par un bracelet. */
function liasse(etabli: Etabli, [x, y, z]: Coin, tour: number, penche: number, large: number): void {
  const [c, s] = [Math.cos(tour), Math.sin(tour)]
  const [cp, sp] = [Math.cos(penche), Math.sin(penche)]
  const placer = ([a, b, d]: Coin): Coin => {
    const [u, v] = [a * cp - b * sp, a * sp + b * cp]
    return [x + u * c + d * s, y + v, z - u * s + d * c]
  }
  const pave = ([a, b, d]: Coin): (readonly [Coin, Coin, Coin])[] => {
    const coin = (i: number, j: number, k: number) => placer([i * a, j * b, k * d])
    return ([[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]] as const).flatMap((quatre) => {
      const [p, q, r, t] = quatre.map(([i, j, k]) => coin(i, j, k)) as [Coin, Coin, Coin, Coin]
      return [[p, q, r], [p, r, t]] as const
    })
  }
  etabli.piece('billet', pave([large / 2, 0.048, 0.011]), 20)
  etabli.piece('sangle', pave([large / 2 + 0.002, 0.009, 0.013]), 20)
}

/** Une feuille épaisse : son dessus, son dessous, et sa tranche. */
function coque(dessus: readonly (readonly Coin[])[], dessous: readonly (readonly Coin[])[]): (readonly [Coin, Coin, Coin])[] {
  const faces: (readonly [Coin, Coin, Coin])[] = []
  const carre = (a: Coin, b: Coin, c: Coin, d: Coin) => faces.push([a, b, c], [a, c, d])
  const [H, L] = [dessus.length - 1, dessus[0]!.length - 1]
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < L; i++) {
      carre(dessus[j]![i]!, dessus[j + 1]![i]!, dessus[j + 1]![i + 1]!, dessus[j]![i + 1]!)
      carre(dessous[j]![i]!, dessous[j]![i + 1]!, dessous[j + 1]![i + 1]!, dessous[j + 1]![i]!)
    }
    carre(dessus[j]![0]!, dessous[j]![0]!, dessous[j + 1]![0]!, dessus[j + 1]![0]!)
    carre(dessus[j]![L]!, dessus[j + 1]![L]!, dessous[j + 1]![L]!, dessous[j]![L]!)
  }
  for (let i = 0; i < L; i++) {
    carre(dessus[H]![i]!, dessous[H]![i]!, dessous[H]![i + 1]!, dessus[H]![i + 1]!)
    carre(dessus[0]![i]!, dessus[0]![i + 1]!, dessous[0]![i + 1]!, dessous[0]![i]!)
  }
  return faces
}

function lire(courbe: readonly (readonly [number, number])[], x: number): number {
  const n = Math.max(1, courbe.findIndex(([ou]) => ou >= x))
  const [[x0, y0], [x1, y1]] = [courbe[n - 1]!, courbe[n]!]
  return y0 + (y1 - y0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)))
}
