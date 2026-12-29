// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BALADE } from '../src/cinematique/balade'
import type { Film, Retouche } from '../src/cinematique/film/format'
import type { Cinematique } from '../src/cinematique/cinematique'
import type { Contexte } from '../outils/editeur/contexte'
import { PISTES } from '../outils/editeur/pistes'

vi.mock('../src/affichage/rendu', async (vrai) => ({ ...(await vrai<object>()), Rendu: (await import('./page')).RenduAveugle }))
// Les repères se dessinent à part : sans carte graphique, eux non plus ne dessinent rien.
vi.mock('three', async (vrai) => ({
  ...(await vrai<object>()),
  WebGLRenderer: class {
    setClearColor(): void {}
    setPixelRatio(): void {}
    setSize(): void {}
    render(): void {}
  },
}))

interface Editeur {
  contexte: Contexte
  scene: Cinematique
  lire(oui: boolean): void
  libre(oui: boolean): void
}

let editeur: Editeur
let suivante: (temps: number) => void = () => {}
let temps = 1000
const jouer = (duree: number) => {
  for (let i = 0; i < Math.round(duree * 30); i++) suivante((temps += 1000 / 30))
}
const piste = (id: string) => PISTES.find((p) => p.id === id)!
const clic = (selecteur: string) => document.querySelector<HTMLElement>(selecteur)!.click()
const film = (): Film => editeur.contexte.film

beforeAll(async () => {
  const html = readFileSync(join(import.meta.dirname, '../outils/editeur/index.html'), 'utf8')
  document.body.innerHTML = /<body[^>]*>([\s\S]*)<script/.exec(html)![1]!
  vi.stubGlobal('requestAnimationFrame', (image: (temps: number) => void) => ((suivante = image), 1))
  vi.spyOn(performance, 'now').mockImplementation(() => temps)
  const pinceau = new Proxy({} as Record<string, unknown>, { get: (posees, nom: string) => posees[nom] ?? (() => ({ width: 10 })) })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => pinceau as never)
  Object.assign(document, { fonts: { load: async () => [] } })
  await import('../outils/editeur/editeur')
  await vi.waitUntil(() => 'editeur' in window, { timeout: 40_000 })
  editeur = (window as unknown as { editeur: Editeur }).editeur
  jouer(0.3)
}, 60_000)

describe('l’éditeur', () => {
  it('ouvre la balade, avec une ligne par sorte de chose', () => {
    expect(document.querySelectorAll('.ligne').length).toBe(PISTES.length)
    expect(document.querySelectorAll('.bloc').length).toBe(PISTES.reduce((n, p) => n + p.liste(film()).length, 0))
    expect(film()).toEqual(BALADE)
    expect(film()).not.toBe(BALADE)
  })

  it('joue, s’arrête à la fin, et la scène reste là', () => {
    editeur.contexte.aller(80)
    editeur.lire(true)
    jouer(5)
    expect(editeur.scene.tourne).toBe(true)
    expect(editeur.contexte.t).toBeGreaterThan(82.9)
    editeur.contexte.aller(20)
    jouer(0.2)
    expect(editeur.scene.instant).toBeCloseTo(20, 1)
  }, 60_000)

  it('chaque sorte de bloc ouvre son panneau, et s’ajoute puis s’annule', () => {
    for (const p of PISTES) {
      const element = p.liste(film())[0]
      if (element) {
        editeur.contexte.choisir({ piste: p, element })
        jouer(0.1)
        expect(document.querySelector('#panneau h2')!.textContent, p.id).toBeTruthy()
      }
      const avant = p.liste(film()).length
      editeur.contexte.aller(30)
      jouer(0.1)
      clic(`.ligne:nth-child(${PISTES.indexOf(p) + 1}) .plus`)
      jouer(0.1)
      expect(p.liste(film()).length, p.id).toBe(avant + 1)
      expect(editeur.contexte.choix?.piste.id).toBe(p.id)
      clic('#annuler')
      jouer(0.1)
      expect(p.liste(film()).length, p.id).toBe(avant)
    }
    expect(film()).toEqual(BALADE)
  }, 120_000)

  it('un geste changé dans le panneau se joue, et « annuler » le rend', () => {
    const p = piste('geste-lui')
    editeur.contexte.choisir({ piste: p, element: p.liste(film())[0]! })
    const liste = document.querySelector<HTMLSelectElement>('#panneau select')!
    const autre = [...liste.options].find((o) => !o.value.startsWith('Cine') && !o.value.startsWith('Son') && o.value !== 'Repos')!.value
    liste.value = autre
    liste.dispatchEvent(new Event('change', { bubbles: true }))
    editeur.contexte.aller(18.5)
    jouer(0.3)
    expect(film().gestes.some((g) => g.nom === autre)).toBe(true)
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('une pose retouchée tourne l’os pendant son bloc, et seulement pendant', () => {
    for (const qui of ['lui', 'elle'] as const) {
      const p = piste(`retouche-${qui}`)
      editeur.contexte.aller(20)
      jouer(0.1)
      const tete = () => editeur.scene.acteurs[qui].figurant.corps.os('tete').quaternion.clone()
      editeur.contexte.aller(20)
      jouer(0.1)
      const sans = tete()
      editeur.contexte.carnet.modifier('carnet', (f) => f.retouches.push({ de: 19, a: 21, fondu: 0.3, qui, os: { tete: [40, 0, 0], brasG: [0, 0, 60] } }))
      editeur.contexte.choisir({ piste: p, element: film().retouches.find((r: Retouche) => r.qui === qui && r.de === 19)! })
      editeur.contexte.os = 'tete'
      editeur.contexte.choisir(editeur.contexte.choix)
      jouer(0.3)
      expect(sans.angleTo(tete())).toBeCloseTo((40 * Math.PI) / 180, 1)
      // À l'arrêt, la retouche ne s'ajoute pas à elle-même d'une image à l'autre.
      const une = tete()
      jouer(1)
      expect(une.angleTo(tete())).toBeLessThan(0.02)
      clic('#annuler')
      editeur.contexte.choisir(null)
      editeur.contexte.aller(20)
      jouer(0.3)
      expect(sans.angleTo(tete())).toBeLessThan(0.02)
    }
  }, 90_000)

  it('la vue libre part de la caméra du film, et « ma vue » la cadre dans le plan', () => {
    const p = piste('camera')
    editeur.contexte.aller(15)
    jouer(0.2)
    editeur.libre(true)
    jouer(0.2)
    const vue = editeur.contexte.vueLibre()!
    expect(vue.champ).toBe(36)
    editeur.contexte.choisir({ piste: p, element: p.liste(film())[4]! })
    jouer(0.2)
    const bouton = [...document.querySelectorAll<HTMLButtonElement>('#panneau button')].find((b) => b.textContent === 'Ici = ma vue')!
    bouton.click()
    jouer(0.2)
    editeur.libre(false)
    jouer(0.2)
    for (const i of [0, 1, 2]) expect(editeur.scene.vue!.oeil[i]).toBeCloseTo(vue.oeil[i]!, 1)
    clic('#annuler')
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('déplacer une marche emmène la suite : personne ne saute', () => {
    editeur.contexte.carnet.modifier('carnet', (f) => {
      f.acteurs.elle.places[0]!.par![1] = [-75, 57]
    })
    const ou = (t: number) => editeur.contexte.ou(t).elle
    for (let t = 1 / 30; t < BALADE.decors[0]!; t += 1 / 30) expect(Math.hypot(ou(t).x - ou(t - 1 / 30).x, ou(t).z - ou(t - 1 / 30).z), `${t}`).toBeLessThan(0.08)
    editeur.contexte.carnet.repartir()
    expect(film()).toEqual(BALADE)
  })
})
