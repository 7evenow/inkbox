import type { BufferGeometry } from 'three'
import { courber, Etabli } from '../objets/etabli'
import { hautDuCapot, type Modele, MODELES } from '../simulation/rue/modeles'
import type { Matiere } from '../ville/elements'
import type { Coin } from './tole'

/** Son capot va de ce recul du nez à cet autre, en mètres, et fait cette part de sa largeur. */
const [NEZ, CHARNIERE, LARGE] = [0.34, 1.3, 0.37]
const EPAIS = 0.03

/** Un capot qui a sauté : le trou et le moteur, posés sur la voiture, et le capot tordu, qui tourne autour de `charniere`. */
export interface MoteurOuvert {
  readonly trou: BufferGeometry
  readonly capot: BufferGeometry
  readonly charniere: Readonly<{ y: number; z: number }>
}

/** Une plaque : son dessus passe par ces rangées de points, et elle est épaisse de tant. */
function plaque(etabli: Etabli, matiere: Matiere, rangs: readonly (readonly Coin[])[], epais: number): void {
  const dessous = rangs.map((rang) => rang.map(([x, y, z]): Coin => [x, y - epais, z]))
  const faces: [Coin, Coin, Coin][] = []
  const carre = (a: Coin, b: Coin, c: Coin, d: Coin): void => void faces.push([a, b, c], [a, c, d])
  const [N, M] = [rangs.length - 1, rangs[0]!.length - 1]
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < M; i++) {
      carre(rangs[j]![i]!, rangs[j + 1]![i]!, rangs[j + 1]![i + 1]!, rangs[j]![i + 1]!)
      carre(dessous[j]![i]!, dessous[j]![i + 1]!, dessous[j + 1]![i + 1]!, dessous[j + 1]![i]!)
    }
    carre(rangs[j]![0]!, dessous[j]![0]!, dessous[j + 1]![0]!, rangs[j + 1]![0]!)
    carre(rangs[j]![M]!, rangs[j + 1]![M]!, dessous[j + 1]![M]!, dessous[j]![M]!)
  }
  for (let i = 0; i < M; i++) {
    carre(rangs[0]![i]!, rangs[0]![i + 1]!, dessous[0]![i + 1]!, dessous[0]![i]!)
    carre(rangs[N]![i]!, dessous[N]![i]!, dessous[N]![i + 1]!, rangs[N]![i + 1]!)
  }
  etabli.piece(matiere, faces, 34)
}

export function ouvrirLeMoteur(modele: Modele, peinture: Matiere, numero: number): MoteurOuvert {
  const { long, large } = MODELES[modele]
  const [avant, arriere, demi] = [long / 2 - NEZ, long / 2 - CHARNIERE, large * LARGE]
  const pente = (z: number): number => hautDuCapot(modele, z)
  // Le trou, noir, bordé d'un joint. Dedans, un gros bloc, ses deux cache-culbuteurs, et deux durites arrachées.
  const etabli = new Etabli(numero)
  const bord = (z: number, x: number, monte: number): Coin => [x, pente(z) + monte, z]
  plaque(etabli, 'encre', [arriere, (arriere + avant) / 2, avant].map((z) => [-1, -0.5, 0, 0.5, 1].map((x) => bord(z, x * demi, 0.022 + 0.012 * (1 - x * x)))), 0.1)
  const milieu = (avant + arriere) / 2
  const y = pente(milieu)
  etabli.volume('metal', 'y', [{ ou: y - 0.02, milieu: [0, milieu], tailles: [0.3, 0.36], carre: 0.3 }, { ou: y + 0.05, milieu: [0, milieu], tailles: [0.3, 0.36], carre: 0.3 }, { ou: y + 0.07, milieu: [0, milieu], tailles: [0.27, 0.33], carre: 0.3 }], 24)
  for (const cote of [1, -1]) etabli.volume('beton', 'y', [0, 0.05, 0.065].map((h, n) => ({ ou: y + 0.06 + h, milieu: [cote * 0.14, milieu] as const, tailles: [n === 2 ? 0.05 : 0.07, n === 2 ? 0.25 : 0.28] as const, carre: 0.35 })), 20)
  etabli.sangle('cuirSombre', courber([[0.3, y + 0.03, milieu + 0.2], [0.42, y + 0.1, milieu + 0.26], [0.45, y + 0.19, milieu + 0.12], [0.38, y + 0.24, milieu - 0.02]], 5), 0.055, 0.055, [0, 1, 0])
  etabli.sangle('cuirSombre', courber([[-0.28, y + 0.03, milieu - 0.24], [-0.43, y + 0.09, milieu - 0.18], [-0.46, y + 0.17, milieu + 0.02]], 5), 0.045, 0.045, [0, 1, 0])
  const trou = etabli.terminer(true)

  // Le capot, plié en son milieu par le choc, un coin retroussé.
  const tole = new Etabli(numero + 20)
  const loin = avant - arriere
  const rangs = [0, 0.3, 0.52, 0.78, 1].map((part) => [-1, -0.5, 0, 0.5, 1].map((x): Coin => {
    const plie = part > 0.52 ? (part - 0.52) * 0.42 : 0
    const retrousse = part === 1 && x === 1 ? 0.13 : part === 1 && x === 0.5 ? 0.04 : 0
    return [x * demi * (1.03 - 0.07 * part), 0.045 + 0.02 * (1 - x * x) + plie * loin * 0.5 + retrousse - 0.05 * Math.exp(-(((part - 0.52) / 0.16) ** 2)), part * loin * (1 - plie * 0.3)]
  }))
  plaque(tole, peinture, rangs, EPAIS)
  return { trou, capot: tole.terminer(true), charniere: { y: pente(arriere), z: arriere } }
}
