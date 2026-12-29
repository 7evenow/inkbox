// @vitest-environment happy-dom
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import * as FINAL from '../src/cinematique/final/partition'
import * as FUITE from '../src/cinematique/fuite/partition'
import { teteDeLEncre } from '../src/cinematique/fuite/camera'
import { avancee } from '../src/persos/premier/affichage/formes/reflux'
import { placer } from '../src/cinematique/duel/duel'
import { TREMIE } from '../src/ville/grand-quartier/cage-escalier'
import { TOIT } from '../src/ville/grand-quartier/toit-du-parking'
import { ouvrir } from './page'

vi.mock('../src/affichage/rendu', async (vrai) => ({ ...(await vrai<object>()), Rendu: (await import('./page')).RenduAveugle }))

const QUI = ['lui', 'elle'] as const

describe('la partition de la fuite', () => {
  it('se suit dans le temps, et ses répliques ne se couvrent pas', () => {
    const ordre = (instants: readonly number[]) => expect(instants).toEqual([...instants].sort((a, b) => a - b))
    for (const qui of QUI) {
      ordre(FUITE.CHEMINS[qui].map(({ t }) => t))
      ordre(FUITE.JEUX[qui].map(({ t }) => t))
    }
    FUITE.REPLIQUES.forEach(({ a, duree }, i) => expect(a + duree).toBeLessThanOrEqual(FUITE.REPLIQUES[i + 1]?.a ?? FUITE.FIN))
    for (const { t } of FUITE.SIGNAUX) expect(t).toBeLessThan(FUITE.FIN)
  })

  it('sa caméra suit la tête de l’encre telle qu’elle avance', () => {
    for (let age = 0; age < 6; age += 0.1) expect(teteDeLEncre(age)).toBeCloseTo(avancee(age), 6)
  })

  it('commence là où le final les laisse, et l’encre finit dans la cage', () => {
    for (const qui of QUI) {
      const [fin, debut] = [new THREE.Vector3(), new THREE.Vector3()]
      const avant = placer(FINAL.ARENE, FINAL.CHEMINS[qui], FINAL.FIN, fin)
      const apres = placer(FUITE.ARENE, FUITE.CHEMINS[qui], 0, debut)
      expect(debut.distanceTo(fin)).toBeLessThan(0.02)
      expect(Math.cos(apres.cap - avant.cap)).toBeCloseTo(1, 3)
    }
    const a = FUITE.ARENE.x + FUITE.TROU[0] - TOIT.x
    expect(a).toBeGreaterThan(TREMIE.a[0])
    expect(a).toBeLessThan(TREMIE.a[1])
  })
})

describe('en jeu', () => {
  it('le final réussi, la fuite prend sa suite sans rendre la main, puis le combat est gagné', async () => {
    const page = await ouvrir()
    const { partie } = page
    document.querySelector<HTMLElement>('#jouer')!.click()
    await vi.waitUntil(() => (partie as unknown as { duel: unknown }).duel !== null, { timeout: 30_000, interval: 50 })
    await partie.affronter()
    const combat = partie.jeu.boss!
    combat.mue = true
    combat.phase = 2
    page.jouer(2)
    expect(combat.lancerLeFinal(partie.jeu)).toBe(true)
    page.jouer(0.1)
    const final = partie.scene
    expect(final).not.toBeNull()
    while (partie.scene === final) {
      if ((partie.scene as unknown as { attend: unknown }).attend) partie.presserDansLaScene()
      page.jouer(1 / 30)
    }
    // Pas un instant de jeu entre les deux.
    expect(partie.scene).not.toBeNull()
    expect(document.querySelectorAll('#cinema')).toHaveLength(1)
    const scene = partie.scene as unknown as { instant: number; acteurs: Record<'lui' | 'elle', { position: THREE.Vector3 }> }
    const dehors: string[] = []
    while (partie.scene) {
      page.jouer(0.25)
      if (!partie.scene?.tourne) continue
      for (const qui of QUI) {
        const { x, y, z } = scene.acteurs[qui].position
        const parti = qui === 'lui' && scene.instant > FUITE.DISPARU
        if (!parti && (y < FUITE.ARENE.y - 0.01 || Math.abs(x - TOIT.x) > 16 || Math.abs(z - TOIT.z) > 8)) dehors.push(`${qui} à ${scene.instant.toFixed(1)} s`)
      }
    }
    expect(dehors).toEqual([])
    page.jouer(0.5)
    expect(partie.jeu.boss).toBeNull()
    expect(document.querySelector('#cinema')).toBeNull()
    expect(document.querySelector('#annonce')!.textContent).toContain('Il s’est enfui')
    expect(partie.jeu.corps.x).toBeCloseTo(FUITE.ARENE.x + 13.45, 0)
  }, 240_000)
})
