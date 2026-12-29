/**
 * Les caméras d'une scène du toit, dans l'éditeur. Il part de celles écrites dans la scène (`prisesDuCode`) ; tant qu'on n'y
 * touche pas, rien ne s'enregistre et le jeu les joue comme avant.
 */
import type * as THREE from 'three'
import type { AncreDePrise, PointDePrise, Prise } from '../../src/cinematique/film/format'
import { prisesDesPlans } from '../../src/cinematique/duel/prises'
import type { Partition } from '../../src/cinematique/duel/partition'
import { CLES as DU_FINAL } from '../../src/cinematique/final/camera'
import * as FINAL from '../../src/cinematique/final/partition'
import { CLES as DE_LA_FUITE } from '../../src/cinematique/fuite/camera'
import * as FUITE from '../../src/cinematique/fuite/partition'

export type Ancrer = (nom: AncreDePrise, t: number) => THREE.Vector3
export interface VueDeLaPrise {
  readonly oeil: readonly [number, number, number]
  readonly vise: readonly [number, number, number]
  readonly champ: number
}

export function prisesDuCode(P: Partition): Prise[] {
  const ecrites = P === (FINAL as unknown as Partition) ? DU_FINAL : P === (FUITE as unknown as Partition) ? DE_LA_FUITE : prisesDesPlans(P)
  return JSON.parse(JSON.stringify(ecrites)) as Prise[]
}

export const NOMS_DES_ANCRES: Readonly<Record<AncreDePrise, string>> = { monde: 'Un point fixe', lui: 'Lui', elle: 'Elle', deux: 'Les deux', v1: 'Voiture 1', v2: 'Voiture 2', v3: 'Voiture 3', encre: 'L’encre' }

const rond = (v: number): number => Math.round(v * 100) / 100

/** Ce point du monde, dit à partir de cette ancre à cet instant. */
function depuis(nom: AncreDePrise, p: readonly number[], t: number, ancre: Ancrer): PointDePrise {
  const de = ancre(nom, t)
  return [nom, rond(p[0]! - de.x), rond(p[1]! - de.y), rond(p[2]! - de.z)]
}

/** Où tombe ce point à cet instant, visée partagée comprise. */
export function placeDuPoint(prise: Prise, canal: 'oeil' | 'vise', ancre: Ancrer): [number, number, number] {
  const [nom, a, h, b] = prise[canal]
  const ici = ancre(nom, prise.t).clone()
  ici.x += a
  ici.y += h
  ici.z += b
  if (canal === 'vise' && prise.aussi) {
    const autre = ancre(prise.aussi[0], prise.t).clone()
    autre.y += 0.9
    ici.lerp(autre, prise.aussi[1])
  }
  return [ici.x, ici.y, ici.z]
}

/** La caméra se met là d'où l'on regarde. Ce qu'elle suit ne change pas. */
export function replacer(prise: Prise, vue: VueDeLaPrise, ancre: Ancrer): void {
  prise.oeil = depuis(prise.oeil[0], vue.oeil, prise.t, ancre)
  prise.vise = depuis(prise.vise[0], vue.vise, prise.t, ancre)
  delete prise.aussi
}

/** Une caméra à cet instant, faite de ce qu'on voit : fixe dans le décor. S'il y en a déjà une là, c'est elle qu'on replace. */
export function poser(prises: Prise[], t: number, vue: VueDeLaPrise, ancre: Ancrer): Prise {
  const la = prises.find((p) => Math.abs(p.t - t) < 0.15)
  if (la) {
    replacer(la, vue, ancre)
    la.champ = Math.round(vue.champ)
    return la
  }
  const quand = rond(Math.max(0, t))
  const neuve: Prise = { t: quand, oeil: depuis('monde', vue.oeil, quand, ancre), vise: depuis('monde', vue.vise, quand, ancre), champ: Math.round(vue.champ) }
  prises.push(neuve)
  prises.sort((a, b) => a.t - b.t)
  return neuve
}

/** La caméra se déplace avec autre chose, sans bouger de là où elle est à cet instant. */
export function suivreAvec(prise: Prise, nom: AncreDePrise, ancre: Ancrer): void {
  prise.oeil = depuis(nom, placeDuPoint(prise, 'oeil', ancre), prise.t, ancre)
}

/** Elle vise autre chose. Quelqu'un : sa poitrine, et elle le suit. Un point fixe : là où elle regardait. */
export function viser(prise: Prise, nom: AncreDePrise, ancre: Ancrer): void {
  const ici = placeDuPoint(prise, 'vise', ancre)
  delete prise.aussi
  prise.vise = nom === 'monde' ? depuis(nom, ici, prise.t, ancre) : [nom, 0, nom === 'encre' || nom.startsWith('v') ? 0 : 1.1, 0]
}

/** Efface cette caméra. Si elle ouvrait un plan, la suivante l'ouvre à sa place. */
export function retirer(prises: Prise[], prise: Prise): void {
  const rang = prises.indexOf(prise)
  if (rang <= 0) return
  const apres = prises[rang + 1]
  if (prise.coupe && apres) apres.coupe = true
  prises.splice(rang, 1)
}
