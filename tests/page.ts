import { Eclats } from '../src/affichage/eclats'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as THREE from 'three'
import { vi } from 'vitest'
import { Loge } from '../src/affichage/loge'
import type { Partie } from '../src/partie'
import type { Qui } from '../src/persos/tous'

/** Là où va tout ce qui se dessine : le test y regarde ce que chaque perso y pose, et ce qu'il y oublie. */
export const SCENES = { image: new THREE.Scene(), encre: new THREE.Scene(), ombre: new THREE.Scene() }

/** Les matériaux du décor, qui servent à tout le monde. */
export const DECOR = { aplats: new THREE.ShaderMaterial(), encre: new THREE.ShaderMaterial() }

/** Les matériaux rendus par ceux qui sont partis. */
export const RENDUS = new Set<THREE.Material>()

/** Le rendu, sans carte graphique : chacun y a sa loge, et rien ne se dessine. */
export class RenduAveugle {
  ouvrir(): Loge {
    return new Loge({ ...SCENES, lumiere: LUMIERE, decor: DECOR, noir: DECOR.encre, effets: new Set(), eclats: ECLATS, persos: new Set(), reflechis: new Set(), preparer: () => {}, rendre: (materiau) => RENDUS.add(materiau) })
  }

  readonly nuitTombee = 0
  readonly eclats = ECLATS
  phares: unknown = []

  redimensionner(): void {}
  chauffer(): void {}
  preparer(): Promise<void> {
    return Promise.resolve()
  }
  dessiner(): void {}
}

/** Un pinceau qui accepte tout, et ne peint rien. */
/** Les lumières que demandent leurs effets. */
const ECLATS = new Eclats()
const LUMIERE = { uSoleil: { value: new THREE.Vector3(0, 1, 0) } }
const pinceau = new Proxy({} as Record<string, unknown>, { get: (posees, nom: string) => posees[nom] ?? (() => ({ width: 10 })) })

export interface Page {
  readonly partie: Partie
  /** Joue ce temps, en secondes, à 60 images par seconde. */
  jouer(duree: number): void
  /** Presse une touche du clavier, par sa place (`KeyE`), ou la relâche. Vrai si le jeu s'en est servi. */
  touche(code: string, bas: boolean): boolean
  /** Clique, puis attend que ce perso soit en jeu. */
  choisir(bouton: string, qui: Qui): Promise<void>
}

/** Ouvre la vraie page du jeu, et la vraie partie. Seul le dessin manque. À appeler une fois par fichier de tests. */
export async function ouvrir(): Promise<Page> {
  const html = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8')
  document.body.innerHTML = /<body[^>]*>([\s\S]*)<script/.exec(html)![1]!
  let [temps, suivante]: [number, (temps: number) => void] = [1000, () => {}]
  vi.stubGlobal('requestAnimationFrame', (image: (temps: number) => void) => ((suivante = image), 1))
  vi.spyOn(performance, 'now').mockImplementation(() => temps)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => pinceau as never)
  Object.assign(document, { fonts: { load: async () => [] } })
  Object.assign(Element.prototype, { requestPointerLock: async () => {}, setPointerCapture: () => {} })

  await import('../src/principal')
  await vi.waitUntil(() => !document.querySelector<HTMLElement>('#jouer')!.hidden, { timeout: 20_000 })
  const { partie } = (window as unknown as { inkbox: { partie: Partie } }).inkbox
  return {
    partie,
    jouer(duree) {
      for (let i = 0; i < Math.round(duree * 60); i++) suivante((temps += 1000 / 60))
    },
    touche(code, bas) {
      return !document.body.dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true }))
    },
    async choisir(bouton, qui) {
      document.querySelector<HTMLElement>(bouton)!.click()
      await vi.waitUntil(() => partie.perso.pret.qui === qui, { timeout: 20_000 })
    },
  }
}
