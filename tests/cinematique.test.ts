// @vitest-environment happy-dom
import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BALADE, RENDEZ } from '../src/cinematique/balade'
import { placer } from '../src/cinematique/film/jouer'
import { ouvrir, type Page, SCENES } from './page'

const { duree: FIN, decors: [LA_RUE, LE_TOIT], repliques: REPLIQUES, gestes: GESTES, camera: PLANS } = BALADE as typeof BALADE & { decors: [number, number] }

vi.mock('../src/affichage/rendu', async (vrai) => ({ ...(await vrai<object>()), Rendu: (await import('./page')).RenduAveugle }))

describe('le scénario', () => {
  it('les répliques se suivent sans se couvrir, et finissent avec la scène', () => {
    REPLIQUES.forEach(({ a, duree }, i) => expect(a + duree).toBeLessThanOrEqual(REPLIQUES[i + 1]?.a ?? FIN))
  })

  it('personne ne fait deux gestes à la fois', () => {
    for (const qui of ['lui', 'elle'] as const) {
      const siens = GESTES.filter((geste) => geste.qui === qui)
      siens.forEach(({ a, duree }, i) => expect(a + duree).toBeLessThanOrEqual(siens[i + 1]?.a ?? FIN))
    }
  })

  it('les plans se suivent, et chaque changement de décor en ouvre un', () => {
    const debuts = PLANS.map(({ de }) => de)
    expect(debuts).toEqual([...debuts].sort((a, b) => a - b))
    expect(debuts).toContain(LA_RUE)
    expect(debuts).toContain(LE_TOIT)
  })

  it('dans un même décor, personne ne saute d’un endroit à un autre', () => {
    for (const [de, a] of [[0, LA_RUE], [LA_RUE, LE_TOIT], [LE_TOIT, FIN]] as const) {
      let avant = placer(BALADE, de, 1)
      for (let t = de + 1 / 60; t < a; t += 1 / 60) {
        const apres = placer(BALADE, t, 1)
        for (const qui of ['lui', 'elle'] as const) expect(Math.hypot(apres[qui].x - avant[qui].x, apres[qui].z - avant[qui].z), `${qui} à ${t.toFixed(2)} s`).toBeLessThan(0.03)
        avant = apres
      }
    }
  })
})

describe('en jeu', () => {
  let page: Page
  const presser = (code: string) => [true, false].forEach((bas) => page.touche(code, bas))
  const venir = () => page.partie.jeu.corps.placer(RENDEZ.x + 1.5, RENDEZ.y, RENDEZ.z, -Math.PI / 2)

  beforeAll(async () => {
    page = await ouvrir()
    document.querySelector<HTMLElement>('#jouer')!.click()
    await page.choisir('#panneau [data-qui="deuxieme"]', 'deuxieme')
    venir()
    // Celui qui attend arrive après le départ : on lui parle dès qu'il est là.
    await vi.waitUntil(() => (page.jouer(0.2), presser('KeyF'), page.partie.scene !== null), { timeout: 20_000, interval: 50 })
  }, 60_000)

  it('la scène se joue jusqu’au bout, puis le jeu reprend là où il était', () => {
    const { partie } = page
    const la = () => [partie.jeu.corps.x, partie.jeu.corps.z]
    const avant = la()
    page.jouer(2)
    expect(document.documentElement.classList.contains('en-cinema')).toBe(true)
    // Ses touches ne font rien pendant qu'on regarde.
    page.touche('KeyW', true)
    presser('KeyP')
    page.jouer(10)
    expect(partie.perso.pret.qui).toBe('deuxieme')
    expect(la()).toEqual(avant)
    page.touche('KeyW', false)
    page.jouer(FIN)
    expect(partie.scene).toBeNull()
    expect(document.documentElement.classList.contains('en-cinema')).toBe(false)
    expect(document.querySelector('#cinema')).toBeNull()
    page.touche('KeyW', true)
    page.jouer(0.5)
    page.touche('KeyW', false)
    expect(la()).not.toEqual(avant)
  }, 60_000)

  it('dans un plan, rien ne saute d’une image à l’autre, et un pied posé ne glisse pas', () => {
    const { partie } = page
    venir()
    page.jouer(1)
    presser('KeyF')
    const avant = new Map<string, THREE.Vector3>()
    const glisse = new Map<string, number>()
    const sauts: string[] = []
    let plan = -1
    while (partie.scene) {
      page.jouer(1 / 60)
      const scene = partie.scene as unknown as { temps: number; tourne: boolean; acteurs: Record<'lui' | 'elle', { figurant: { corps: { os(nom: string): THREE.Object3D } } }> } | null
      if (!scene?.tourne) continue
      const t = scene.temps
      const rang = PLANS.filter(({ de }) => t >= de).length - 1
      for (const qui of ['lui', 'elle'] as const) {
        for (const nom of ['bassin', 'tete', 'mainG', 'mainD', 'piedG', 'piedD']) {
          const ici = scene.acteurs[qui].figurant.corps.os(nom).getWorldPosition(new THREE.Vector3())
          const la = avant.get(qui + nom)
          avant.set(qui + nom, ici)
          if (!la || rang !== plan) continue
          if (ici.distanceTo(la) > 0.11) sauts.push(`${qui} ${nom} à ${t.toFixed(2)} s`)
          // Une cheville à plat est à 12 cm du sol.
          if (nom.startsWith('pied') && t < LE_TOIT && Math.max(ici.y, la.y) < 0.15 + 0.135) {
            const seconde = `${qui} à ${Math.floor(t)} s`
            glisse.set(seconde, (glisse.get(seconde) ?? 0) + Math.hypot(ici.x - la.x, ici.z - la.z))
          }
        }
      }
      plan = rang
    }
    expect(sauts).toEqual([])
    expect([...glisse].filter(([, metres]) => metres > 0.12)).toEqual([])
  }, 90_000)

  it('debout ou en marchant, ses mains restent au bord des poches de son jean, sauf pendant ses gestes', () => {
    const { partie } = page
    venir()
    page.jouer(1)
    presser('KeyF')
    const dehors: string[] = []
    const vues = new Set<string>()
    while (partie.scene) {
      page.jouer(1 / 30)
      const scene = partie.scene as unknown as { temps: number; tourne: boolean; acteurs: Record<'lui', { figurant: { corps: { os(nom: string): THREE.Object3D } } }> } | null
      if (!scene?.tourne || scene.temps >= LE_TOIT) continue
      const t = scene.temps
      const { corps } = scene.acteurs.lui.figurant
      for (const main of ['G', 'D'] as const) {
        if (GESTES.some((g) => g.qui === 'lui' && (g.main ?? main) === main && t > g.a - 0.05 && t < g.a + g.duree + 0.05)) continue
        const poignet = corps.os(`main${main}`)
        const loin = poignet.getWorldPosition(new THREE.Vector3()).distanceTo(corps.os('bassin').getWorldPosition(new THREE.Vector3()))
        vues.add(main)
        if (poignet.scale.x > 0.05 || loin > 0.27) dehors.push(`${main} à ${t.toFixed(2)} s : ${loin.toFixed(2)} m`)
      }
    }
    expect([...vues]).toEqual(['G', 'D'])
    expect(dehors).toEqual([])
  }, 90_000)

  it('la touche du menu la passe, et elle ne laisse rien dans l’image', () => {
    const { partie } = page
    const objets = () => Object.values(SCENES).reduce((somme, { children }) => somme + children.length, 0)
    venir()
    page.jouer(1)
    const avant = objets()
    presser('KeyF')
    expect(partie.scene).not.toBeNull()
    page.jouer(3)
    presser('Tab')
    page.jouer(2)
    expect(partie.scene).toBeNull()
    expect(objets()).toBe(avant)
  }, 60_000)

  it('l’autre perso n’a personne à qui parler', async () => {
    await page.choisir('#panneau [data-qui="premier"]', 'premier')
    venir()
    page.jouer(1)
    presser('KeyF')
    expect(page.partie.scene).toBeNull()
  })
})
