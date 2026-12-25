import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Action } from '../src/commandes/commandes'
import { Manette } from '../src/commandes/manette'

/** Une manette branchée, avec ces boutons enfoncés, de 0 à 1. */
function brancher(boutons: Record<number, number>, axes = [0, 0, 0, 0]): void {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ value: boutons[i] ?? 0, pressed: (boutons[i] ?? 0) > 0.5, touched: false }))
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, mapping: 'standard', axes, buttons }] })
}

describe('la manette', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('met les pouvoirs sous les index, une seule action par appui', () => {
    const faites: Action[] = []
    const manette = new Manette((action) => faites.push(action) > 0)
    for (const [bouton, action] of [[7, 'encre'], [5, 'fouet'], [3, 'arme'], [4, 'contre'], [12, 'changer'], [14, 'capuche'], [6, 'dash'], [13, 'rail'], [15, 'rail'], [2, 'frappe'], [1, 'glisse'], [0, 'saut'], [9, 'menu'], [8, 'retour']] as const) {
      faites.length = 0
      brancher({ [bouton]: 1 })
      manette.lire(1 / 60)
      manette.lire(1 / 60)
      expect(faites).toEqual([action])
      expect([manette.frappeGardee, manette.armeGardee, manette.contreGarde, manette.railGarde, manette.encreGardee, manette.fouetGarde, manette.glisseGarde, manette.sautGarde]).toEqual(['frappe', 'arme', 'contre', 'rail', 'encre', 'fouet', 'glisse', 'saut'].map((garde) => garde === action))
      brancher({})
      manette.lire(1 / 60)
      expect(manette.encreGardee || manette.fouetGarde || manette.glisseGarde || manette.sautGarde).toBe(false)
    }
  })

  it('court à fond même si le manche ne va pas tout à fait au bout, et ne bouge pas au repos', () => {
    const manette = new Manette(() => true)
    brancher({ 7: 0.3 }, [0, -0.93, 0.05, -0.08])
    manette.lire(1 / 60)
    expect(manette.y).toBeCloseTo(1)
    expect(manette.encreGardee).toBe(true)
    expect(manette.regard.lacet).toBeCloseTo(0)
  })

  it('lit celle qu’il tient, même si une autre, que personne ne touche, est là avant elle', () => {
    const faites: Action[] = []
    const manette = new Manette((action) => faites.push(action) > 0)
    const une = (index: number, appuye: boolean) => ({ index, id: '', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [{ value: Number(appuye), pressed: appuye }] })
    const poser = (...appuyes: boolean[]) => vi.stubGlobal('navigator', { getGamepads: () => [...appuyes.map((appuye, index) => une(index, appuye)), null] })
    poser(false, true)
    manette.lire(1 / 60)
    expect(faites).toEqual(['saut'])
    // Vue deux fois, elle ne compte qu'une fois.
    poser(true, true)
    manette.lire(1 / 60)
    expect(faites).toEqual(['saut'])
  })

  it('lit une manette de PS5 que le navigateur donne dans le désordre', () => {
    const faites: Action[] = []
    const manette = new Manette((action) => faites.push(action) > 0)
    const poser = (bouton: number, croix = 3.28, droite = 0) => {
      const buttons = Array.from({ length: 14 }, (_, i) => ({ value: Number(i === bouton), pressed: i === bouton }))
      vi.stubGlobal('navigator', { getGamepads: () => [{ index: 0, id: '054c-0ce6-DualSense Wireless Controller', connected: true, mapping: '', axes: [0, -1, 0, -1, -1, droite, 0, 0, 0, croix], buttons }] })
      manette.lire(1 / 60)
    }
    for (const [bouton, action] of [[1, 'saut'], [2, 'glisse'], [0, 'frappe'], [3, 'arme'], [4, 'contre'], [5, 'fouet'], [6, 'dash'], [7, 'encre'], [9, 'menu']] as const) {
      faites.length = 0
      poser(bouton)
      poser(-1)
      expect(faites).toEqual([action])
    }
    faites.length = 0
    poser(-1, -1)
    expect(faites).toEqual(['changer'])
    poser(-1, 3.28, 1)
    expect(manette.y).toBeCloseTo(1)
    expect(manette.regard.tangage).toBeGreaterThan(0)
  })

  it('sans droit de regarder, on joue sans', () => {
    vi.stubGlobal('navigator', { getGamepads: () => { throw new Error('interdit') } })
    expect(new Manette(() => true).lire(1 / 60).y).toBeCloseTo(0)
  })
})
