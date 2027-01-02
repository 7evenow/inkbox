// @vitest-environment happy-dom
import { isDeepStrictEqual } from 'node:util'
import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { reunir, type Touche } from '../src/commandes/touches'
import { hasard } from '../src/commun/maths'
import type { FicheDePerso } from '../src/persos/contrat'
import { PERSOS, QUI, type Qui } from '../src/persos/tous'
import { valeursDeDepart } from '../src/reglages'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import { DECOR, ouvrir, type Page, RENDUS, SCENES } from './page'

vi.mock('../src/affichage/rendu', async (vrai) => ({ ...(await vrai<object>()), Rendu: (await import('./page')).RenduAveugle }))
// Le perso d'essai entre dans le jeu comme n'importe quel nouveau : une ligne de plus au registre.
vi.mock('../src/persos/tous', async (vrai) => {
  const registre = await vrai<typeof import('../src/persos/tous')>()
  const PERSOS = { ...registre.PERSOS, essai: (await import('./perso-d-essai')).essai }
  return { ...registre, PERSOS, QUI: Object.keys(PERSOS) }
})

/**
 * Le vrai jeu, dans sa vraie page, avec chaque perso, et un de plus qui n'existe que pour les tests. Seul le dessin manque.
 * Un perso ajouté au registre y passe tout seul : sa fiche, son modèle, ses effets, son HUD et ses touches doivent marcher ensemble.
 */
let page: Page
beforeAll(async () => {
  page = await ouvrir()
}, 30_000)

const trouver = (selecteur: string): HTMLElement => document.querySelector<HTMLElement>(selecteur)!
const textes = (selecteur: string): string[] => [...document.querySelectorAll(selecteur)].map(({ textContent }) => textContent!.replaceAll('\u00a0', ' '))
const fiche = (qui: Qui): FicheDePerso => PERSOS[qui]
const siennes = (qui: Qui): readonly Touche[] => fiche(qui).touches ?? []
const objets = (): THREE.Mesh[] => Object.values(SCENES).flatMap(({ children }) => children as THREE.Mesh[])

/** Tout ce que la page montre est au perso en jeu, et rien n'est à un autre. */
function verifier(qui: Qui): void {
  const { nom, reglages = {}, hud } = fiche(qui)
  // Son HUD, seul dans la page. Sans HUD à lui, sa place reste vide.
  const places = [...trouver('#hud').children]
  expect(places.map(({ className }) => className)).toEqual([`perso-${qui}`])
  expect(places[0]!.children.length > 0).toBe(hud !== undefined)
  // Ses touches, sur l'accueil.
  const aides = reunir(siennes(qui)).flatMap(({ aide }) => aide?.clavier ?? []).map((texte) => texte.replaceAll(/[[\]]/g, ''))
  expect(textes('[data-appareil="clavier"] :is(dt, dd)')).toEqual(aides)
  // Son nom et ses réglages, dans le panneau.
  expect(textes('[data-qui][aria-pressed="true"]')).toEqual([nom, nom])
  expect(textes('#siens [role="tab"]')).toEqual(Object.values(reglages).map(({ titre }) => titre))
  expect(trouver('#siens').hidden).toBe(Object.keys(reglages).length === 0)
  // Ses pouvoirs, et le mouvement en cours est l'un des siens.
  const { jeu } = page.partie
  expect(jeu.pouvoirs.constructor).toBe((fiche(qui).pouvoirs?.(valeursDeDepart(reglages)) ?? new Pouvoirs()).constructor)
  expect(jeu.pouvoirs.mouvements).toContain(jeu.actuel)
}

/** Tout ce qui se voit à l'instant : combien de triangles de chaque objet, et ce que lisent ses nuanceurs, au millième près. */
function allure(): Map<string, unknown> {
  const tout = new Map<string, unknown>()
  const auMillieme = (valeur: number) => Math.round(valeur * 1000) / 1000 + 0
  for (const [scene, { children }] of Object.entries(SCENES)) {
    for (const [n, objet] of children.entries()) {
      // La ville se montre morceau par morceau, là où la caméra regarde.
      if (!(objet instanceof THREE.Mesh) || objet.geometry.hasAttribute('matiere')) continue
      tout.set(`${scene} ${n}, triangles`, objet.visible ? Math.min(objet.geometry.drawRange.count, objet.geometry.index?.count ?? Infinity) : 0)
      if (!(objet.material instanceof THREE.ShaderMaterial)) continue
      for (const [nom, { value }] of Object.entries(objet.material.uniforms)) {
        if (typeof value === 'number') tout.set(`${scene} ${n}, ${nom}`, auMillieme(value))
        else if (typeof value?.toArray === 'function') tout.set(`${scene} ${n}, ${nom}`, (value.toArray() as number[]).map(auMillieme))
      }
    }
  }
  return tout
}

/** Un joueur qui presse toutes les touches qu'on lui donne, au hasard, au milieu des mannequins. Renvoie celles qui ont servi. */
function pianoter(touches: readonly Touche[], duree: number, graine: number, aChaqueImage: (temps: number) => void = () => {}): Set<string> {
  const { jeu } = page.partie
  const tirage = hasard(graine)
  const ont = new Set<string>()
  const claviers = touches.filter(({ action, clavier }) => action !== undefined && clavier && !['menu', 'son', 'perso', 'retour', 'carte', 'arreter'].includes(action))
  const tenues = new Map<string, number>()
  const actionner = (touche: Touche, bas: boolean) => {
    if (page.touche(touche.clavier![0]!, bas) && bas) ont.add(touche.action!)
  }
  for (let temps = 0; temps < duree; temps += 1 / 60) {
    if (Math.round(temps * 60) % 300 === 0) {
      const { depart } = jeu.adversaires.mannequins[Math.floor(tirage() * jeu.adversaires.mannequins.length)]!
      jeu.corps.placer(depart.x + 2, depart.y + (tirage() < 0.3 ? 12 : 0), depart.z, -Math.PI / 2)
    }
    if (Math.round(temps * 60) % 30 === 0) page.touche('KeyW', tirage() < 0.7)
    for (const touche of claviers) {
      const fin = tenues.get(touche.action!)
      if (fin !== undefined && temps > fin) {
        actionner(touche, false)
        tenues.delete(touche.action!)
      } else if (fin === undefined && tirage() < 0.02) {
        actionner(touche, true)
        tenues.set(touche.action!, temps + tirage() ** 2)
      }
    }
    page.jouer(1 / 60)
    // Au hasard, il a pu parler à celui qui l'attend : ses touches iraient à la scène.
    for (let image = 0; page.partie.scene && image < 600; image++) {
      page.partie.scene.passer()
      page.jouer(1 / 60)
    }
    aChaqueImage(temps)
  }
  for (const touche of claviers) actionner(touche, false)
  page.touche('KeyW', false)
  return ont
}

describe('à l’accueil', () => {
  it('chaque perso a son bouton, à son nom, dans l’ordre du registre', () => {
    expect(textes('#accueil [data-qui]')).toEqual(QUI.map((qui) => PERSOS[qui].nom))
  })

  it.each(QUI)('« %s » choisi, tout devient à lui', async (qui) => {
    await page.choisir(`#accueil [data-qui="${qui}"]`, qui)
    page.jouer(0.2)
    verifier(qui)
  })

  it('le choix reste d’une visite à l’autre', () => {
    expect(localStorage.getItem('inkbox.perso')).toBe(QUI.at(-1))
  })
})

describe('en jeu', () => {
  beforeAll(() => trouver('#jouer').click())

  describe.each(QUI)('%s', (qui) => {
    beforeAll(() => page.choisir(`#panneau [data-qui="${qui}"]`, qui))

    it('chacune de ses touches lui répond', () => {
      const { choix } = page.partie.perso.presence
      const avant = choix.map((un) => un.lire())
      // « arreter » ne répond que près d’une voiture volée : voir `deuxieme/voitures.test.ts`.
      const attendues = reunir(siennes(qui)).flatMap(({ action, clavier }) => (action !== undefined && clavier && !['menu', 'son', 'perso', 'retour', 'carte', 'arreter'].includes(action) ? [action] : []))
      const ont = new Set<string>()
      for (let graine = 1; graine <= 14 && attendues.some((action) => !ont.has(action)); graine++) for (const action of pianoter(reunir(siennes(qui)), 20, graine)) ont.add(action)
      expect(attendues.filter((action) => !ont.has(action))).toEqual([])
      choix.forEach((un, i) => un.changer(avant[i]!))
      verifier(qui)
    }, 300_000) // Le coup de grâce attend que la mèche soit pleine : au hasard des touches, il faut parfois sept tours.

    it('il arrive comme il réapparaît : aucun effet n’est resté dehors', async () => {
      const revenir = () => [true, false].forEach((bas) => page.touche('KeyR', bas))
      const autre = QUI[(QUI.indexOf(qui) + 1) % QUI.length]!
      await page.choisir(`#panneau [data-qui="${autre}"]`, autre)
      revenir()
      // Le temps qu'un mannequin mis en pièces se relève : ce n'est pas à lui.
      page.jouer(3)
      await page.choisir(`#panneau [data-qui="${qui}"]`, qui)
      page.jouer(0.5)
      const arrive = allure()
      revenir()
      page.jouer(0.5)
      const [revenu, plusTard] = [allure(), (page.jouer(0.5), allure())]
      const encore = (revenir(), page.jouer(0.5), allure())
      // Ce qui bouge tout seul, même quand il ne fait rien, ou qui change d'un retour à l'autre, comme l'encre d'un mannequin, ne se compare pas.
      const calmes = [...revenu].filter(([nom, valeur]) => [plusTard, encore].every((autre) => isDeepStrictEqual(valeur, autre.get(nom))))
      expect(calmes.length).toBeGreaterThan(5)
      expect(Object.fromEntries(calmes.flatMap(([nom]) => (isDeepStrictEqual(arrive.get(nom), revenu.get(nom)) ? [] : [[nom, arrive.get(nom)]])))).toEqual({})
    })

    it('celles des autres ne lui font rien', () => {
      const { jeu, perso } = page.partie
      const places = new Set(perso.touches.flatMap(({ clavier = [] }) => clavier))
      const actions = new Set(perso.touches.flatMap(({ action = [] }) => action))
      for (const autre of QUI) {
        for (const { action, clavier = [] } of siennes(autre)) {
          if (action !== undefined && !actions.has(action)) expect(jeu.presser(action), `${action} de ${autre}`).toBe(false)
          for (const place of clavier) if (!places.has(place)) expect(page.touche(place, true), `${place} de ${autre}`).toBe(false)
        }
      }
    })
  })

  it('la carte arrête la partie, et sa touche la referme', () => {
    const presser = (code: string) => [true, false].forEach((bas) => page.touche(code, bas))
    const la = () => ({ ...page.partie.vue }.x + page.partie.jeu.corps.z)
    presser('KeyN')
    expect(trouver('#carte').hidden).toBe(false)
    const avant = la()
    page.touche('KeyW', true)
    page.jouer(1)
    expect(la()).toBe(avant)
    presser('KeyN')
    expect(trouver('#carte').hidden).toBe(true)
    page.jouer(1)
    page.touche('KeyW', false)
    expect(la()).not.toBe(avant)
  })

  it('changer de perso à tout moment ne laisse rien du précédent', async () => {
    /** Combien d'objets chacun pose dans l'image : toujours autant, quel que soit celui d'avant. */
    const poses = new Map<Qui, number>()
    const toutes = [...new Map(QUI.flatMap((qui) => reunir(siennes(qui))).map((touche) => [touche.clavier?.[0], touche])).values()]
    let qui = page.partie.perso.pret.qui
    for (let fois = 0; fois < 8 * QUI.length; fois++) {
      // Il s'en va en plein mouvement, touches enfoncées : jamais deux fois au même instant.
      pianoter(toutes, 1 + fois * 0.13, 100 + fois)
      const suivant = QUI[(QUI.indexOf(qui) + 1) % QUI.length]!
      page.touche('KeyP', true)
      page.touche('KeyP', false)
      await vi.waitUntil(() => page.partie.perso.pret.qui === suivant)
      qui = suivant
      verifier(qui)
      expect(objets().length, qui).toBe(poses.get(qui) ?? objets().length)
      poses.set(qui, objets().length)
    }
  }, 60_000)

  it.each(QUI)('« %s » parti, ses matériaux sont rendus, et seulement les siens', async (qui) => {
    await page.choisir(`#panneau [data-qui="${qui}"]`, qui)
    const avant = new Set(objets().map(({ material }) => material as THREE.Material))
    RENDUS.clear()
    const suivant = QUI[(QUI.indexOf(qui) + 1) % QUI.length]!
    await page.choisir(`#panneau [data-qui="${suivant}"]`, suivant)
    for (const { material } of objets()) avant.delete(material as THREE.Material)
    for (const commun of Object.values(DECOR)) avant.delete(commun)
    expect(RENDUS.size).toBeGreaterThan(0)
    expect([...RENDUS].map(({ uuid }) => uuid).sort()).toEqual([...avant].map(({ uuid }) => uuid).sort())
  })
})
