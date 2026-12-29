// @vitest-environment happy-dom
import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Loge } from '../src/affichage/loge'
import { ARENE, CHEMINS, FIN, JEUX, PLANS, type Place, REPLIQUES, SIGNAUX } from '../src/cinematique/duel/partition'
import * as MUE from '../src/cinematique/mue/partition'
import { placeDe } from '../src/cinematique/duel/enchainement'
import { SANS_ENCRE } from '../src/persos/premier/affichage/corps'
import { RENDEZ_VOUS } from '../src/persos/tous'
import { Fibres } from '../src/persos/premier/affichage/formes/fibres'
import { Pieux } from '../src/persos/premier/affichage/formes/pieux'
import { MODELES } from '../src/simulation/rue/modeles'
import { arrondir } from '../src/son/atelier'
import { CAMIONNETTE } from '../src/ville/grand-quartier/toit-du-parking'
import { ouvrir, type Page, SCENES } from './page'

vi.mock('../src/affichage/rendu', async (vrai) => ({ ...(await vrai<object>()), Rendu: (await import('./page')).RenduAveugle }))

const QUI = ['lui', 'elle'] as const

describe('la partition du toit', () => {
  it('les répliques se suivent sans se couvrir, et finissent avec la scène', () => {
    REPLIQUES.forEach(({ a, duree }, i) => expect(a + duree).toBeLessThanOrEqual(REPLIQUES[i + 1]?.a ?? FIN))
  })

  it('les places, les jeux et les plans sont dans l’ordre du temps', () => {
    const ordre = (instants: readonly number[]) => expect(instants).toEqual([...instants].sort((a, b) => a - b))
    for (const qui of QUI) {
      ordre(CHEMINS[qui].map(({ t }) => t))
      ordre(JEUX[qui].map(({ t }) => t))
    }
    ordre(PLANS.map(({ de }) => de))
    for (const { t } of SIGNAUX) expect(t).toBeLessThan(FIN)
  })
})

describe('la partition de la mue', () => {
  it('se suit dans le temps, et ses répliques ne se couvrent pas', () => {
    const ordre = (instants: readonly number[]) => expect(instants).toEqual([...instants].sort((a, b) => a - b))
    for (const qui of QUI) {
      ordre(MUE.CHEMINS[qui].map(({ t }) => t))
      ordre(MUE.JEUX[qui].map(({ t }) => t))
    }
    ordre(MUE.PLANS.map(({ de }) => de))
    MUE.REPLIQUES.forEach(({ a, duree }, i) => expect(a + duree).toBeLessThanOrEqual(MUE.REPLIQUES[i + 1]?.a ?? MUE.FIN))
    for (const { t } of MUE.SIGNAUX) expect(t).toBeLessThan(MUE.FIN)
  })
})

describe('le son de ses impacts', () => {
  it('passe tel quel, sauf ses crêtes, qui restent sous le maximum', () => {
    for (const force of [0, 0.2, -0.6, 0.9]) expect(arrondir(force)).toBe(force)
    for (const force of [0.95, 1.2, 1.66, 4]) {
      expect(arrondir(force)).toBeGreaterThan(0.9)
      expect(arrondir(force)).toBeLessThan(1)
      expect(arrondir(-force)).toBe(-arrondir(force))
    }
  })
})

describe('ses pics sur le toit', () => {
  it('ne traversent pas la camionnette', () => {
    const points: THREE.Vector3[] = []
    const espion = vi.spyOn(Fibres.prototype, 'poser').mockImplementation((_, chemin) => void points.push(...chemin.map((point) => point.clone())))
    vi.spyOn(Fibres.prototype, 'montrer').mockImplementation(() => {})
    const pieux = new Pieux({ ajouter: () => () => {} } as unknown as Loge)
    const { long, large, toit } = MODELES[CAMIONNETTE.modele]
    for (const { nom, genre, ou, vers, force } of SIGNAUX) {
      if (nom !== 'pieux') continue
      const [a, h, b] = ou as Place
      const centre = new THREE.Vector3(a, h, b)
      if (genre === 'couronne') pieux.enCouronne(centre, new THREE.Vector3(-4.9, 1.1, 3.4), vers && { vers: new THREE.Vector3(...vers), a: force! })
      else pieux.enBouquet(centre)
      for (let t = 0; t < 0.6; t += 1 / 60) pieux.avancer(1 / 60)
    }
    expect(espion).toHaveBeenCalled()
    const dedans = points.filter(({ x, y, z }) => Math.abs(x - CAMIONNETTE.a) < large / 2 && y > 0 && y < toit && Math.abs(z - CAMIONNETTE.b) < long / 2)
    expect(dedans).toEqual([])
    vi.restoreAllMocks()
  })
})

describe('en jeu', () => {
  let page: Page
  const presser = (code: string) => [true, false].forEach((bas) => page.touche(code, bas))
  const leCombat = () => vi.waitUntil(() => page.partie.jeu.boss !== null, { timeout: 30_000, interval: 20 })
  /** Dans la rue, au sud du parking : hors de la boîte du toit. */
  const descendre = () => {
    // La scène jouée mène à son combat : on le quitte avant de la rejouer.
    page.partie.jeu.quitterLeBoss()
    page.partie.jeu.corps.placer(ARENE.x, 0.2, ARENE.z + 60, 0)
    page.jouer(0.2)
  }
  /** Depuis la rue jusque sur le toit du parking, au milieu : la scène part. */
  const monter = () => {
    descendre()
    page.partie.jeu.corps.placer(ARENE.x + 2, ARENE.y + 0.05, ARENE.z + 3, 0)
    page.jouer(0.1)
  }
  const acteurs = () => page.partie.scene as unknown as { temps: number; acteurs: Record<(typeof QUI)[number], { position: { x: number; y: number; z: number } }> }

  beforeAll(async () => {
    page = await ouvrir()
    document.querySelector<HTMLElement>('#jouer')!.click()
    // La scène se charge après le départ.
    await vi.waitUntil(() => (page.partie as unknown as { duel: unknown }).duel !== null, { timeout: 30_000, interval: 50 })
    // Elle se monte ensuite, image après image.
    page.jouer(0.5)
  }, 90_000)

  it('elle se joue jusqu’au bout, sans que personne ne passe sous le toit ni n’en sorte, puis son combat commence', async () => {
    const { partie } = page
    const la = () => [partie.jeu.corps.x, partie.jeu.corps.z]
    descendre()
    // Tout est monté d'avance : arriver sur le toit n'a rien à fabriquer.
    const prete = (partie as unknown as { prochain: { scene: unknown; prete: boolean } }).prochain
    expect(prete.prete).toBe(true)
    monter()
    const avant = la()
    expect(partie.scene).toBe(prete.scene)
    const dehors: string[] = []
    while (partie.scene) {
      page.jouer(0.25)
      if (!partie.scene?.tourne) continue
      for (const qui of QUI) {
        const { x, y, z } = acteurs().acteurs[qui].position
        if (y < ARENE.y - 0.01 || Math.abs(x - ARENE.x) > 16 || Math.abs(z - ARENE.z) > 6) dehors.push(`${qui} à ${acteurs().temps.toFixed(1)} s`)
      }
    }
    expect(dehors).toEqual([])
    expect(la()).toEqual(avant)
    expect(document.querySelector('#cinema')).toBeNull()
    await leCombat()
    expect(partie.perso.pret.qui).toBe(RENDEZ_VOUS.rejoint)
    page.jouer(0.2)
    expect(document.querySelector('#boss')!.classList.contains('visible')).toBe(true)
    const depart = la()
    page.touche('KeyW', true)
    page.jouer(0.5)
    page.touche('KeyW', false)
    expect(la()).not.toEqual(depart)
  }, 180_000)

  it('la touche du menu la passe, et ni elle ni son combat ne laissent rien dans l’image', async () => {
    const { partie } = page
    const objets = () => Object.values(SCENES).reduce((somme, { children }) => somme + children.length, 0)
    descendre()
    const avant = objets()
    monter()
    expect(partie.scene).not.toBeNull()
    page.jouer(30)
    presser('Tab')
    page.jouer(2)
    expect(partie.scene).toBeNull()
    await leCombat()
    page.jouer(1)
    expect(objets()).toBeGreaterThan(avant)
    partie.jeu.quitterLeBoss()
    page.jouer(0.1)
    expect(objets()).toBe(avant)
  }, 90_000)

  it('il a ses bras tant que ses tentacules ne sont pas sorties', () => {
    const { partie } = page
    monter()
    const bras = () => (partie.scene as unknown as { acteurs: { lui: { figurant: { corps: { uniformes: { uSansBras: { value: { x: number; y: number } } } } } } } }).acteurs.lui.figurant.corps.uniformes.uSansBras.value
    const jusqua = (temps: number) => (partie.scene as unknown as { sauter(t: number): void }).sauter(temps)
    jusqua(10)
    expect([bras().x, bras().y]).toEqual([SANS_ENCRE, SANS_ENCRE])
    jusqua(27)
    expect(bras().x).toBeGreaterThan(SANS_ENCRE)
    expect(bras().y).toBeGreaterThan(SANS_ENCRE)
    presser('Tab')
    page.jouer(2)
    expect(partie.scene).toBeNull()
    // Même passée, la scène a fait sauter la cage : plus rien n'arrête à sa place.
    expect(partie.jeu.terrain.mur(ARENE.x + 9.8, ARENE.z, 0.4, ARENE.y + 0.4, ARENE.y + 1.8)).toBeNull()
  }, 90_000)

  it('entrer en vol dans la boîte au-dessus du toit suffit à la lancer', () => {
    const { partie } = page
    descendre()
    // Trop haut : rien encore.
    partie.jeu.corps.placer(ARENE.x, ARENE.y + 30, ARENE.z, 0)
    page.jouer(0.05)
    expect(partie.scene).toBeNull()
    partie.jeu.corps.placer(ARENE.x - 8, ARENE.y + 10, ARENE.z + 6, 0)
    page.jouer(0.05)
    expect(partie.scene).not.toBeNull()
    presser('Tab')
    page.jouer(2)
  }, 90_000)

  it('resté sur le toit après le combat quitté, elle ne repart pas, mais la touche la rejoue', async () => {
    const { partie } = page
    await leCombat()
    partie.jeu.quitterLeBoss()
    partie.jeu.corps.placer(ARENE.x + 2, ARENE.y + 0.05, ARENE.z + 3, 0)
    page.jouer(1.5)
    expect(partie.scene).toBeNull()
    presser('KeyF')
    expect(partie.scene).not.toBeNull()
    presser('Tab')
    page.jouer(2)
    await leCombat()
  }, 90_000)

  it('une mort reprend le combat sans la relancer, et après la victoire revenir sur le toit non plus', async () => {
    const { partie } = page
    const { jeu } = partie
    await leCombat()
    const combat = jeu.boss!
    jeu.vie.perdre(1000)
    page.jouer(6)
    expect(jeu.vie.aTerre).toBeNull()
    expect(jeu.boss).toBe(combat)
    expect(partie.scene).toBeNull()
    // Sa dernière phase, et le final réussi.
    combat.phase = combat.definition.phases.length - 1
    combat.final = { rangs: [] }
    combat.conclureLeFinal(jeu, true)
    // Sa fuite se joue ; on la passe.
    page.jouer(1)
    expect(partie.scene).not.toBeNull()
    presser('Tab')
    page.jouer(5)
    expect(jeu.boss).toBeNull()
    expect(partie.scene).toBeNull()
    monter()
    expect(partie.scene).toBeNull()
  }, 90_000)

  it('loin du toit, la touche ne lance rien', () => {
    page.partie.jeu.corps.placer(ARENE.x, 0.2, ARENE.z + 60, 0)
    page.jouer(1.5)
    presser('KeyF')
    expect(page.partie.scene).toBeNull()
  })
})

describe('les enchaînements', () => {
  for (const [nom, jeux] of [['le duel', JEUX], ['la mue', MUE.JEUX]] as const) {
    it(`${nom} : un coup suivi d’un autre geste ne revient pas en garde, et n’avance que dans un sens`, () => {
      for (const qui of ['lui', 'elle'] as const) {
        jeux[qui].forEach((jeu, i) => {
          const suivant = jeux[qui][i + 1]
          if (!jeu.cles || !suivant?.enchaine) return
          let avant = 0
          for (let t = 0; t <= suivant.t - jeu.t; t += 1 / 60) {
            const place = placeDe(jeu, t, 1)
            expect(place, `${jeu.anim} à ${jeu.t}`).toBeGreaterThanOrEqual(avant - 1e-9)
            expect(place, `${jeu.anim} à ${jeu.t}`).toBeLessThan(0.75)
            avant = place
          }
        })
      }
    })
  }

  it('chaque coup touche toujours à son instant', () => {
    const a = (liste: (typeof MUE.JEUX)['elle'], anim: string, t: number) => {
      const jeu = [...liste].reverse().find((j) => j.anim === anim && j.t <= t)!
      return placeDe(jeu, t - jeu.t, 1)
    }
    expect(a(MUE.JEUX.elle, 'Casse nez', 1)).toBeCloseTo(0.36, 3)
    expect(a(MUE.JEUX.elle, 'Semelle', 2.34)).toBeCloseTo(0.4, 3)
    expect(a(JEUX.elle, 'Coude retourne', 33)).toBeCloseTo(0.4, 3)
    expect(a(JEUX.lui, 'Claque', 31.66)).toBeCloseTo(0.38, 3)
  })
})
