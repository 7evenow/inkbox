// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BALADE } from '../src/cinematique/balade'
import type { Film, Retouche } from '../src/cinematique/film/format'
import type { Cinematique } from '../src/cinematique/cinematique'
import type { Contexte } from '../outils/editeur/contexte'
import { PISTES } from '../outils/editeur/pistes'
import { filmDe, SCENES } from '../outils/editeur/scenes'
import { donnees } from '../outils/editeur/enregistrer'
import * as THREE from 'three'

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
  partie: { camera: { oeil: THREE.PerspectiveCamera } }
  lire(oui: boolean): void
  libre(oui: boolean): void
  charger(id: string): Promise<void>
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
  // Lu à chaque fois : la scène change quand on en ouvre une autre.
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
    clic('#panneau button.anim')
    // Rangé par perso puis par catégorie, et le geste en place est montré.
    const onglets = [...document.querySelectorAll('#selecteur .onglets button')].map((b) => b.textContent)
    expect(onglets[0]).toBe('Lui')
    expect(onglets).toContain('Sans perso')
    expect(document.querySelector('#selecteur .grille button.actuelle')).not.toBeNull()
    const autre = 'Cine nuque'
    const cherche = document.querySelector<HTMLInputElement>('#selecteur input')!
    cherche.value = 'nuqu'
    cherche.dispatchEvent(new Event('input', { bubbles: true }))
    clic(`#selecteur .grille button[data-valeur="${autre}"]`)
    clic('#selecteur .prendre')
    expect(document.querySelector('#selecteur')).toBeNull()
    expect(document.querySelector('#panneau button.anim')!.textContent).toBe(autre)
    editeur.contexte.aller(18.5)
    jouer(0.3)
    expect(film().gestes.some((g) => g.nom === autre)).toBe(true)
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('elle peut emprunter un de ses coups à lui, et il se joue pour de vrai', () => {
    const p = piste('geste-elle')
    const geste = p.liste(film())[0]!
    editeur.contexte.choisir({ piste: p, element: geste })
    editeur.contexte.aller((geste as unknown as { a: number }).a + 0.8)
    jouer(0.3)
    const main = () => os('elle', 'mainD').sub(os('elle', 'bassin'))
    const avant = main()
    clic('#panneau button.anim')
    const onglets = [...document.querySelectorAll<HTMLButtonElement>('#selecteur .onglets button')]
    expect(onglets.map((b) => b.textContent)).toEqual(['Elle', 'Lui', 'Sans perso'])
    onglets[1]!.click()
    const categories = [...document.querySelectorAll<HTMLButtonElement>('#selecteur .categories button')]
    expect(categories.map((b) => b.textContent)).toEqual(expect.arrayContaining(['Poings et pieds', 'Encre : fouets et formes', 'Lame et tentacules']))
    categories.find((b) => b.textContent === 'Encre : fouets et formes')!.click()
    clic('#selecteur .grille button[data-valeur="lui:Fouette"]')
    clic('#selecteur .prendre')
    expect(film().gestes.some((g) => g.qui === 'elle' && g.nom === 'lui:Fouette')).toBe(true)
    expect(document.querySelector('#panneau button.anim')!.textContent).toBe('Fouette (à lui)')
    jouer(0.3)
    expect(main().distanceTo(avant)).toBeGreaterThan(0.1)
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('l’aperçu du premier a une tête et des mains, comme dans les scènes', () => {
    const dessines = (qui: 'lui' | 'elle') => {
      const corps = editeur.contexte.corps(qui)
      return corps.pleins.drawRange.count
    }
    const nu = new (editeur.contexte.corps('elle').constructor as new (m: unknown) => { pleins: THREE.BufferGeometry })(editeur.contexte.corps('lui').moule)
    expect(dessines('lui')).toBeGreaterThan(nu.pleins.drawRange.count)
  }, 60_000)

  it('se promener au clavier : ZQSD, Espace, Ctrl, sans casser « annuler » ni la lecture', () => {
    const touche = (type: 'keydown' | 'keyup', code: string, key: string, ctrlKey = false) => dispatchEvent(new KeyboardEvent(type, { code, key, ctrlKey, bubbles: true, cancelable: true }))
    const oeil = () => editeur.partie.camera.oeil.position.clone()
    editeur.contexte.aller(20)
    jouer(0.2)
    expect(editeur.contexte.vueLibre()).toBeNull()
    // « Z » sur un clavier français : la place du W. Elle passe d'elle-même en vue libre.
    touche('keydown', 'KeyW', 'z')
    jouer(0.1)
    const depart = oeil()
    jouer(0.5)
    touche('keyup', 'KeyW', 'z')
    const avance = oeil().sub(depart)
    expect(editeur.contexte.vueLibre()).not.toBeNull()
    expect(Math.hypot(avance.x, avance.z)).toBeGreaterThan(1.5)
    expect(Math.abs(avance.y)).toBeLessThan(0.05)
    const haut = () => oeil().y
    let y = haut()
    touche('keydown', 'Space', ' ')
    jouer(0.5)
    touche('keyup', 'Space', ' ')
    expect(haut() - y).toBeGreaterThan(1.5)
    expect(document.querySelector('#jouer')!.textContent).toBe('▶ Lecture')
    y = haut()
    touche('keydown', 'ControlLeft', 'Control', true)
    jouer(0.6)
    touche('keyup', 'ControlLeft', 'Control')
    expect(y - haut()).toBeGreaterThan(1)
    // Ctrl puis Z annule, sans faire avancer.
    editeur.contexte.carnet.modifier('carnet', (f) => void (f.repliques[0]!.texte = 'essai'))
    jouer(0.1)
    const ici = oeil()
    touche('keydown', 'ControlLeft', 'Control', true)
    touche('keydown', 'KeyW', 'z', true)
    jouer(0.5)
    touche('keyup', 'KeyW', 'z', true)
    touche('keyup', 'ControlLeft', 'Control')
    expect(film()).toEqual(BALADE)
    expect(oeil().distanceTo(ici)).toBeLessThan(0.05)
    clic('#libre')
    jouer(0.1)
    expect(editeur.contexte.vueLibre()).toBeNull()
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

  const os = (qui: 'lui' | 'elle', nom: string) => editeur.scene.acteurs[qui].figurant.corps.os(nom).getWorldPosition(new THREE.Vector3())
  /** Où un point de la scène tombe sur l'image, en donnant à l'image une taille. */
  const aLEcran = (p: THREE.Vector3): [number, number] => {
    vi.spyOn(document.querySelector('#reperes')!, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 1280, height: 720 } as DOMRect)
    const v = p.clone().project(editeur.partie.camera.oeil)
    return [((v.x + 1) / 2) * 1280, ((1 - v.y) / 2) * 720]
  }
  const souris = (cible: EventTarget, nom: string, [clientX, clientY]: [number, number]) => cible.dispatchEvent(new PointerEvent(nom, { clientX, clientY, button: 0, bubbles: true }))
  const image = () => document.querySelector('#reperes')!

  it('tirer une main à la souris : le bras suit, et « annuler » le rend', () => {
    const p = piste('retouche-lui')
    editeur.contexte.carnet.modifier('carnet', (f) => f.retouches.push({ de: 9, a: 11, fondu: 0.3, qui: 'lui', os: {} }))
    editeur.contexte.choisir({ piste: p, element: film().retouches.find((r) => r.de === 9)! })
    jouer(0.3)
    const avant = os('lui', 'mainD')
    const depart = aLEcran(avant)
    const arrivee: [number, number] = [depart[0], depart[1] - 60]
    souris(image(), 'pointerdown', depart)
    souris(window, 'pointermove', arrivee)
    jouer(0.1)
    souris(window, 'pointerup', arrivee)
    jouer(0.2)
    const [x, y] = aLEcran(os('lui', 'mainD'))
    expect(os('lui', 'mainD').distanceTo(avant)).toBeGreaterThan(0.03)
    expect(Math.hypot(x - arrivee[0], y - arrivee[1])).toBeLessThan(25)
    expect(Object.keys(film().retouches.find((r) => r.de === 9)!.os)).toEqual(['brasD', 'avantbrasD', 'mainD'])
    clic('#annuler')
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('tirer le coude à la souris : il suit, sans que le bras s’allonge', () => {
    const p = piste('retouche-elle')
    editeur.contexte.carnet.modifier('carnet', (f) => f.retouches.push({ de: 9, a: 9.4, fondu: 0.35, qui: 'elle', os: {} }))
    editeur.contexte.choisir({ piste: p, element: film().retouches.find((r) => r.de === 9)! })
    jouer(0.3)
    const coude = os('elle', 'avantbrasD')
    const bras = os('elle', 'brasD').distanceTo(coude)
    const depart = aLEcran(coude)
    const arrivee: [number, number] = [depart[0] - 50, depart[1] - 40]
    souris(image(), 'pointerdown', depart)
    souris(window, 'pointermove', arrivee)
    jouer(0.1)
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }))
    jouer(0.1)
    souris(window, 'pointerup', arrivee)
    jouer(0.2)
    expect(os('elle', 'avantbrasD').distanceTo(coude)).toBeGreaterThan(0.02)
    expect(os('elle', 'brasD').distanceTo(os('elle', 'avantbrasD'))).toBeCloseTo(bras, 3)
    // Un bloc plus court que ses deux fondus les raccourcit : sans ça la pose ne serait jamais entière.
    expect(film().retouches.find((r) => r.de === 9)!.fondu).toBe(0.2)
    clic('#annuler')
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('un bloc d’animation d’une scène du toit : on règle son lissage, et ça s’annule', async () => {
    await editeur.charger('mue')
    const p = editeur.contexte.pistes.find((x) => x.id === 'jeux-elle')!
    const bloc = p.liste(film()).find((e) => (e as unknown as { texte: string }).texte === 'Casse nez')!
    editeur.contexte.choisir({ piste: p, element: bloc })
    jouer(0.2)
    const curseur = document.querySelector<HTMLInputElement>('#panneau input[type=range]')!
    curseur.value = '0.4'
    curseur.dispatchEvent(new Event('input', { bubbles: true }))
    curseur.dispatchEvent(new Event('change', { bubbles: true }))
    jouer(0.3)
    expect(film().lissages).toEqual([{ qui: 'elle', t: 0.5, fondu: 0.4 }])
    expect(document.querySelector('.ligne .bloc.choisi')!.textContent).toBe('Casse nez')
    clic('#annuler')
    jouer(0.1)
    expect(film().lissages).toBeUndefined()
    await editeur.charger('balade')
    jouer(0.2)
  }, 120_000)

  it('un brouillon écrit avant le salto garde ses retouches et reçoit la sienne, sans rien demander', async () => {
    const brouillon = { ...JSON.parse(JSON.stringify(filmDe(SCENES.find((x) => x.id === 'duel')!))), retouches: [{ de: 15.15, a: 17.35, fondu: 0.35, qui: 'elle', os: { brasD: [-13, 46, -9] } }] }
    localStorage.setItem('inkbox-editeur-duel', JSON.stringify({ film: JSON.stringify(brouillon), origine: 'k082zz', quand: '2026-12-29T05:17:00.000Z' }))
    await editeur.charger('duel')
    jouer(0.2)
    expect(film().retouches.map((r) => r.de)).toEqual([15.15, 31.1, 36.25, 43.65])
    expect(film().retouches[0]!.os).toEqual({ brasD: [-13, 46, -9] })
    expect(document.querySelector<HTMLElement>('#bandeau')!.hidden).toBe(true)
    localStorage.removeItem('inkbox-editeur-duel')
    await editeur.charger('balade')
    jouer(0.2)
  }, 120_000)

  it('le perso entier : le salto se lit, se tire et se tourne', async () => {
    await editeur.charger('duel')
    const p = editeur.contexte.pistes.find((x) => x.id === 'retouche-elle')!
    const salto = p.liste(film()).find((e) => (e as Retouche).de === 31.1)!
    editeur.contexte.choisir({ piste: p, element: salto })
    editeur.contexte.aller(31.53)
    jouer(0.3)
    editeur.contexte.os = 'corps'
    editeur.contexte.choisir(editeur.contexte.choix)
    jouer(0.2)
    const curseurs = [...document.querySelectorAll<HTMLInputElement>('#panneau input[type=range]')]
    expect(curseurs).toHaveLength(6)
    expect(Number(curseurs[0]!.value)).toBe(360)
    const avant = os('elle', 'bassin')
    curseurs[4]!.value = '0.5'
    curseurs[4]!.dispatchEvent(new Event('input', { bubbles: true }))
    curseurs[4]!.dispatchEvent(new Event('change', { bubbles: true }))
    jouer(0.3)
    expect(os('elle', 'bassin').y - avant.y).toBeCloseTo(0.5, 2)
    expect(os('elle', 'tete').y).toBeGreaterThan(os('elle', 'bassin').y)
    // Tiré à la souris, puis les images suivantes : ses flèches restent sur lui, sans erreur.
    const depart = aLEcran(os('elle', 'bassin').add(new THREE.Vector3(0, 1, 0)))
    const bassin = os('elle', 'bassin')
    souris(image(), 'pointerdown', depart)
    souris(window, 'pointermove', [depart[0] + 60, depart[1]])
    jouer(0.2)
    souris(window, 'pointerup', [depart[0] + 60, depart[1]])
    jouer(0.4)
    expect(os('elle', 'bassin').distanceTo(bassin)).toBeGreaterThan(0.05)
    clic('#annuler')
    clic('#annuler')
    jouer(0.1)
    await editeur.charger('balade')
    jouer(0.2)
  }, 120_000)

  it('couper une animation du duel et la raccorder à une pose toute prête', async () => {
    await editeur.charger('duel')
    const p = editeur.contexte.pistes.find((x) => x.id === 'jeux-elle')!
    const bloc = p.liste(film()).find((e) => (e as unknown as { t: number }).t === 30.82)!
    editeur.contexte.choisir({ piste: p, element: bloc })
    editeur.contexte.aller(31.2)
    jouer(0.3)
    const couper = () => [...document.querySelectorAll<HTMLButtonElement>('#panneau button')].find((b) => b.textContent!.includes('Couper'))!
    couper().click()
    jouer(0.2)
    expect(film().raccords).toEqual([{ qui: 'elle', t: 31.2, anim: 'Duel atterrit', de: 0, duree: 0.8, fondu: 0.2 }])
    expect(document.querySelector('.bloc.choisi')!.textContent).toBe('✂ Duel atterrit')
    clic('#panneau button.anim')
    // Le geste en place n'est à personne ; les poses toutes prêtes sont dans son onglet à elle.
    clic('#selecteur .onglets button')
    expect(document.querySelector('#selecteur .onglets button')!.textContent).toBe('Elle')
    expect([...document.querySelectorAll('#selecteur .categories button')].map((b) => b.textContent)).toContain('Poses toutes prêtes')
    clic('#selecteur .categories button')
    clic('#selecteur .grille button[data-valeur="pose 0"]')
    clic('#selecteur .prendre')
    editeur.contexte.aller(31.55)
    jouer(0.3)
    expect(film().raccords![0]).toMatchObject({ tenue: true, de: 0.22 })
    const tenue = os('elle', 'mainD').clone().sub(os('elle', 'bassin'))
    editeur.contexte.aller(31.59)
    jouer(0.3)
    expect(os('elle', 'mainD').sub(os('elle', 'bassin')).distanceTo(tenue)).toBeLessThan(0.2)
    clic('#annuler')
    clic('#annuler')
    jouer(0.2)
    expect(film().raccords).toBeUndefined()
    await editeur.charger('balade')
    jouer(0.2)
  }, 120_000)

  it('des lignes de poses retouchées en plus : on en ouvre, on y ajoute, on y range un bloc', () => {
    const noms = () => [...document.querySelectorAll('.ligne.retouche.elle, .ligne.retouche')].map((l) => l.querySelector('.nom span')!.textContent)
    const avant = noms()
    clic('.ligne.retouche[data-qui="elle"] .ouvrir')
    jouer(0.1)
    expect(noms()).toHaveLength(avant.length + 1)
    expect(film().lignes).toEqual({ elle: 2 })
    editeur.contexte.aller(30)
    clic('.ligne.retouche[data-qui="elle"][data-rang="1"] .plus')
    jouer(0.1)
    const neuve = editeur.contexte.choix!.element as Retouche
    expect(neuve.ligne).toBe(1)
    expect(editeur.contexte.choix!.piste.rang).toBe(1)
    const liste = document.querySelector<HTMLSelectElement>('#panneau select')!
    liste.value = '0'
    liste.dispatchEvent(new Event('change', { bubbles: true }))
    jouer(0.1)
    expect(neuve.ligne).toBeUndefined()
    expect(editeur.contexte.choix!.element).toBe(neuve)
    expect(editeur.contexte.choix!.piste.rang).toBe(0)
    // La ligne vidée reste ouverte, et se referme d'un clic.
    clic('.ligne.retouche[data-qui="elle"][data-rang="1"] .ouvrir[title="Retirer cette ligne"]')
    jouer(0.1)
    expect(noms()).toHaveLength(avant.length)
    for (let i = 0; i < 4; i++) clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('une retouche à deux poses passe de l’une à l’autre, et ses blocs qui se chevauchent ne se cachent pas', () => {
    const tete = () => editeur.scene.acteurs.lui.figurant.corps.os('tete').quaternion.clone()
    const voir = (t: number) => {
      editeur.contexte.aller(t)
      jouer(0.2)
      return tete()
    }
    const sans = [voir(10), voir(11), voir(12)]
    editeur.contexte.carnet.modifier('carnet', (f) => f.retouches.push({ de: 9.5, a: 12.5, fondu: 0.3, qui: 'lui', os: { tete: [0, 0, 0] }, poses: [{ apres: 2, os: { tete: [40, 0, 0] } }] }, { de: 10, a: 11, fondu: 0.3, qui: 'lui', os: {} }))
    const degres = [10, 11, 12].map((t, i) => (sans[i]!.angleTo(voir(t)) * 180) / Math.PI)
    expect(degres[0]).toBeLessThan(8)
    expect(degres[1]).toBeGreaterThan(20)
    expect(degres[1]).toBeLessThan(35)
    expect(degres[2]).toBeCloseTo(40, -0.5)
    expect(document.querySelectorAll('.losange').length).toBe(2)
    const etages = [...document.querySelectorAll<HTMLElement>('.ligne.retouche.lui .bloc')].map((b) => b.style.getPropertyValue('--etage'))
    expect(etages).toContain('1')
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it('« Regard » : un clic sur qui regarde, un sur quoi', () => {
    editeur.contexte.choisir(null)
    editeur.contexte.aller(9)
    jouer(0.3)
    clic('#regard')
    jouer(0.1)
    for (const qui of ['elle', 'lui'] as const) {
      const ou = aLEcran(os(qui, 'tete'))
      souris(image(), 'pointerdown', ou)
      souris(window, 'pointerup', ou)
      jouer(0.1)
    }
    expect(film().regards).toEqual([{ de: 8.4, a: 11, qui: 'elle', vers: 'autre', force: 1 }])
    expect(editeur.contexte.choix?.piste.id).toBe('regard-elle')
    clic('#annuler')
    jouer(0.1)
    expect(film()).toEqual(BALADE)
  }, 60_000)

  it.each(['duel', 'mue', 'final', 'fuite'])('ouvre « %s », la joue, revient en arrière et en retouche une pose', async (id) => {
    let avant = Date.now()
    const chrono = (quoi: string) => {
      process.stdout.write(`${id} ${quoi} : ${Date.now() - avant} ms\n`)
      avant = Date.now()
    }
    await editeur.charger(id)
    chrono('ouverte')
    expect(document.querySelector<HTMLSelectElement>('#choix')!.value).toBe(id)
    const fin = film().duree
    editeur.contexte.aller(fin - 2)
    jouer(0.2)
    chrono('jusqu’à la fin')
    const tard = os('lui', 'tete')
    editeur.contexte.aller(5)
    jouer(0.2)
    chrono('retour à 5 s')
    expect(editeur.scene.instant).toBeCloseTo(5, 1)
    expect(os('lui', 'tete').distanceTo(tard)).toBeGreaterThan(0.001)
    editeur.lire(true)
    jouer(2)
    editeur.lire(false)
    expect(editeur.contexte.t).toBeGreaterThan(5.3)
    const p = editeur.contexte.pistes.find((x) => x.id === 'retouche-lui')!
    editeur.contexte.aller(6)
    jouer(0.2)
    const tete = () => editeur.scene.acteurs.lui.figurant.corps.os('tete').quaternion.clone()
    const sans = tete()
    editeur.contexte.carnet.modifier('carnet', (f) => f.retouches.push({ de: 5, a: 7, fondu: 0.3, qui: 'lui', os: { tete: [30, 0, 0] } }))
    editeur.contexte.choisir({ piste: p, element: film().retouches.find((r) => r.de === 5)! })
    jouer(0.3)
    expect((sans.angleTo(tete()) * 180) / Math.PI).toBeCloseTo(30, 0)
    clic('#annuler')
    jouer(0.2)
    expect(sans.angleTo(tete())).toBeLessThan(0.02)
    // Chaque ligne se lit, et ce qui est écrit dans la scène ne se tire ni ne s'efface.
    for (const piste of editeur.contexte.pistes) {
      const element = piste.liste(film())[0]
      if (!element) continue
      editeur.contexte.choisir({ piste, element })
      jouer(0.1)
      expect(document.querySelector('#panneau h2')!.textContent, piste.id).toBeTruthy()
    }
  }, 120_000)

  it.each(['duel', 'mue', 'final', 'fuite'])('les caméras de « %s » : celles de la scène, qu’on choisit, replace et rend', async (id) => {
    localStorage.removeItem(`inkbox-editeur-${id}`)
    await editeur.charger(id)
    jouer(0.2)
    const fiche = SCENES.find((x) => x.id === id)!
    const cameras = () => film().prises!
    const oeil = () => editeur.partie.camera.oeil.position.clone()
    const ecrit = () => donnees(fiche, film()) as { prises?: unknown }
    expect(cameras().length).toBeGreaterThan(5)
    expect(document.querySelectorAll('.ligne.prise .bloc').length).toBe(cameras().length)
    expect(ecrit().prises).toBeUndefined()
    const ligne = () => editeur.contexte.pistes.find((p) => p.type === 'prise')!
    const rang = 3
    editeur.contexte.choisir({ piste: ligne(), element: ligne().liste(film())[rang]! })
    jouer(0.2)
    expect(document.querySelector('#panneau h2')!.textContent).toBe(`Caméra ${rang + 1}`)
    const avant = oeil()
    // Poser sans rien avoir bougé ne doit presque rien changer à l'image.
    editeur.libre(true)
    jouer(0.2)
    const bouton = () => [...document.querySelectorAll<HTMLButtonElement>('#panneau button')].find((b) => b.textContent === 'Replacer ici')!
    expect(bouton().disabled).toBe(false)
    const touche = (type: 'keydown' | 'keyup') => dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true, cancelable: true }))
    touche('keydown')
    jouer(0.5)
    touche('keyup')
    bouton().click()
    editeur.libre(false)
    jouer(0.2)
    expect(oeil().y - avant.y).toBeGreaterThan(1)
    expect(ecrit().prises).toBeDefined()
    editeur.contexte.carnet.annuler()
    jouer(0.2)
    expect(oeil().distanceTo(avant)).toBeLessThan(0.1)
    expect(ecrit().prises).toBeUndefined()
    // Un clic sur chaque repère montre son plan à elle, même collée à une coupe.
    for (const [i, bloc] of [...document.querySelectorAll('.ligne.prise .bloc')].slice(0, 8).entries()) {
      bloc.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
      dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      jouer(0.1)
      const coupes = (t: number) => cameras().filter((p) => p.coupe && p.t <= t + 1e-5).length
      expect(coupes(editeur.scene.instant), `caméra ${i + 1}`).toBe(cameras().slice(1, i + 1).filter((p) => p.coupe).length)
    }
    // « + Caméra ici » en ajoute une à l'instant montré, et elle s'efface.
    const combien = cameras().length
    editeur.contexte.choisir(null)
    editeur.contexte.aller(cameras()[rang]!.t + 0.4)
    jouer(0.2)
    clic('#camera')
    jouer(0.2)
    expect(cameras().length).toBe(combien + 1)
    expect(editeur.contexte.choix?.piste.type).toBe('prise')
    ;[...document.querySelectorAll<HTMLButtonElement>('#panneau button')].find((b) => b.textContent === 'Effacer')!.click()
    jouer(0.2)
    expect(cameras().length).toBe(combien)
    localStorage.removeItem(`inkbox-editeur-${id}`)
  }, 90_000)

  it('revient à la balade, avec tout ce qui s’y change', async () => {
    await editeur.charger('balade')
    jouer(0.2)
    expect(film()).toEqual(BALADE)
    expect(editeur.contexte.modifiable).toBe(true)
    expect(document.querySelectorAll('.ligne').length).toBe(PISTES.length)
  }, 60_000)
})
