import { afterEach, describe, expect, it, vi } from 'vitest'
import { garder, reprendre } from '../src/interface/memoire'
import { enTexte, estChange, FICHES, lister, reglagesDeDepart } from '../src/reglages'
import { Robot } from './robots'

describe('les réglages', () => {
  it('ont tous une valeur de départ entre leurs limites', () => {
    for (const { fiches } of Object.values(FICHES)) {
      for (const fiche of Object.values(fiches)) {
        expect(fiche.depart, fiche.nom).toBeGreaterThanOrEqual(fiche.min)
        expect(fiche.depart, fiche.nom).toBeLessThanOrEqual(fiche.max)
      }
    }
  })

  it('sont indépendants d’une partie à l’autre', () => {
    const un = reglagesDeDepart()
    un.course.croisiere = 3
    expect(reglagesDeDepart().course.croisiere).toBe(8.8)
  })

  it('agissent tout de suite sur la course, sans relancer', () => {
    const robot = new Robot()
    robot.jeu.diriger(0, 1)
    robot.jouer(3)
    expect(robot.corps.vitesse).toBeCloseTo(12.2)
    robot.reglages.course.lancee = 18
    robot.pas()
    expect(robot.corps.vitesse).toBeGreaterThan(12.2)
    robot.jouer(1)
    expect(robot.corps.vitesse).toBeCloseTo(18)
  })

  it('agissent tout de suite au milieu d’un saut', () => {
    const [normal, lune] = [new Robot(), new Robot()]
    for (const robot of [normal, lune]) {
      robot.jeu.presser('saut')
      robot.jouer(0.1)
    }
    lune.reglages.saut.montee = 5
    lune.pas()
    normal.pas()
    expect(lune.corps.vy).toBeGreaterThan(normal.corps.vy)
  })
})

describe('le panneau', () => {
  const reglage = (reglages = reglagesDeDepart(), cle = 'course.croisiere') => lister({ de: '', groupes: FICHES, valeurs: reglages }).find((un) => un.cle === cle)!

  it('écrit directement dans les valeurs du jeu', () => {
    const reglages = reglagesDeDepart()
    reglage(reglages).valeur = 10
    expect(reglages.course.croisiere).toBe(10)
  })

  it('retrouve exactement chaque valeur de départ', () => {
    for (const un of lister({ de: '', groupes: FICHES, valeurs: reglagesDeDepart() })) {
      un.valeur = un.fiche.max
      un.valeur = un.fiche.depart
      expect(estChange(un), un.cle).toBe(false)
    }
  })

  it('garde les valeurs dans leurs limites, sur un cran', () => {
    const un = reglage()
    un.valeur = 999
    expect(un.valeur).toBe(un.fiche.max)
    un.valeur = 9.4321
    expect(un.valeur).toBe(9.4)
  })

  it('écrit les nombres à la française', () => {
    expect(enTexte(FICHES.course.fiches.croisiere, 8.8)).toBe('8,8 m/s')
    expect(enTexte(FICHES.dessin.fiches.trait, 1)).toBe('× 1,00')
    expect(enTexte(FICHES.camera.fiches.suivi, 12.5)).toBe('12,5')
  })
})

describe('la mémoire des réglages', () => {
  afterEach(() => vi.unstubAllGlobals())

  function navigateur(contenu: Record<string, string> = {}) {
    const places = new Map(Object.entries(contenu))
    vi.stubGlobal('localStorage', {
      getItem: (nom: string) => places.get(nom) ?? null,
      setItem: (nom: string, texte: string) => places.set(nom, texte),
      removeItem: (nom: string) => places.delete(nom),
    })
    return places
  }

  it('rend les valeurs changées à la visite suivante, et seulement elles', () => {
    const places = navigateur()
    const avant = reglagesDeDepart()
    avant.saut.impulsion = 12
    avant.temps.vitesse = 20
    garder(avant)
    expect(JSON.parse(places.get('inkbox.reglages')!)).toEqual({ 'saut.impulsion': 12 })

    const apres = reglagesDeDepart()
    reprendre(apres)
    expect(apres).toEqual({ ...reglagesDeDepart(), saut: { ...reglagesDeDepart().saut, impulsion: 12 } })
  })

  it('ignore ce qu’elle ne comprend pas', () => {
    for (const texte of ['', 'nimporte quoi', 'null', '[]', '{"saut.impulsion":"haut","inconnu.cle":3}']) {
      navigateur({ 'inkbox.reglages': texte })
      const reglages = reglagesDeDepart()
      reprendre(reglages)
      expect(reglages, texte).toEqual(reglagesDeDepart())
    }
  })

  it('laisse jouer quand le navigateur refuse', () => {
    const refus = () => {
      throw new Error('refusé')
    }
    vi.stubGlobal('localStorage', { getItem: refus, setItem: refus, removeItem: refus })
    const reglages = reglagesDeDepart()
    reprendre(reglages)
    reglages.course.croisiere = 10
    expect(() => garder(reglages)).not.toThrow()
  })
})
