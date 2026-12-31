import { afterEach, describe, expect, it, vi } from 'vitest'
import { appliquer, EFFETS } from '../src/affichage/heros/effets'
import { garder, garderLePerso, reprendre, reprendreLePerso } from '../src/interface/memoire'
import { Troupe } from '../src/persos/troupe'
import { enTexte, estChange, FICHES, lister, reglagesDeDepart, type Tiroir } from '../src/reglages'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import { RobotDe } from './robots'

/** Des tiroirs neufs : celui de la base, puis celui de chaque perso. */
const tiroirs = (): Tiroir[] => [{ de: '', groupes: FICHES, valeurs: reglagesDeDepart() }, ...Object.values(new Troupe().tiroirs)]
/** Toutes leurs valeurs, par clé. */
const valeurs = (tous: readonly Tiroir[]) => Object.fromEntries(tous.flatMap(lister).map(({ cle, valeur }) => [cle, valeur]))
const changer = (tous: readonly Tiroir[], cle: string, valeur: number) => {
  tous.flatMap(lister).find((reglage) => reglage.cle === cle)!.valeur = valeur
}

describe('les réglages', () => {
  it('ont tous une valeur de départ entre leurs limites', () => {
    for (const { fiche, cle } of tiroirs().flatMap(lister)) {
      expect(fiche.depart, cle).toBeGreaterThanOrEqual(fiche.min)
      expect(fiche.depart, cle).toBeLessThanOrEqual(fiche.max)
    }
  })

  it('ont chacun leur clé : ceux d’un perso commencent par le nom de son dossier', () => {
    const tous = tiroirs()
    const cles = tous.flatMap(lister).map(({ cle }) => cle)
    expect(new Set(cles).size).toBe(cles.length)
    for (const tiroir of tous) for (const { cle } of lister(tiroir)) expect(cle.split('.')).toHaveLength(tiroir.de === '' ? 2 : 3)
    expect(cles).toContain('premier.combat.portee')
  })

  it('sont indépendants d’une partie à l’autre', () => {
    const un = reglagesDeDepart()
    un.course.croisiere = 3
    expect(reglagesDeDepart().course.croisiere).toBe(8.8)
  })

  it('agissent tout de suite sur la course, sans relancer', () => {
    const robot = new RobotDe(new Pouvoirs())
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
    const [normal, lune] = [new RobotDe(new Pouvoirs()), new RobotDe(new Pouvoirs())]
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
    for (const un of tiroirs().flatMap(lister)) {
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
    expect(enTexte(FICHES.dessin.fiches.contour, 1)).toBe('× 1,00')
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
    const avant = tiroirs()
    changer(avant, 'saut.impulsion', 12)
    changer(avant, 'temps.vitesse', 20)
    changer(avant, 'premier.combat.portee', 5)
    garder(avant)
    expect(JSON.parse(places.get('inkbox.reglages')!)).toEqual({ 'saut.impulsion': 12, 'premier.combat.portee': 5 })

    const apres = tiroirs()
    reprendre(apres)
    expect(valeurs(apres)).toEqual({ ...valeurs(tiroirs()), 'saut.impulsion': 12, 'premier.combat.portee': 5 })
  })

  it('retrouve ce qui a été gardé quand il n’y avait qu’un perso', () => {
    navigateur({ 'inkbox.reglages': '{"saut.impulsion":12,"combat.portee":5,"combat.attaque":2,"dessin.mots":0.5}' })
    const apres = tiroirs()
    reprendre(apres)
    expect(valeurs(apres)).toEqual({ ...valeurs(tiroirs()), 'saut.impulsion': 12, 'premier.combat.portee': 5, 'adversaires.attaque': 2, 'premier.effets.mots': 0.5 })
  })

  it('posent dans le rendu ce qui est réglé à la main, et sans rien changer on a les valeurs de Théo', () => {
    const avant = structuredClone(EFFETS)
    const { ambiance } = reglagesDeDepart()
    appliquer(ambiance)
    expect(EFFETS).toEqual(avant)
    appliquer({ ...ambiance, douces: 1, champLoin: 60, champFlou: 80 })
    expect(EFFETS.douces.oui).toBe(false)
    expect(EFFETS.champ).toMatchObject({ loin: 60, flou: 0.8 })
    appliquer(ambiance)
    expect(EFFETS).toEqual(avant)
  })

  it('oublie ce qui a été gardé du temps de l’ancien rendu : tout le monde a celui de maintenant', () => {
    navigateur({ 'inkbox.reglages': '{"ambiance.rendu":1,"ambiance.neons":2,"ambiance.brume":0,"dessin.trait":3,"dessin.trame":1,"dessin.points":1,"dessin.grain":1,"saut.impulsion":12}' })
    const apres = tiroirs()
    reprendre(apres)
    expect(valeurs(apres)).toEqual({ ...valeurs(tiroirs()), 'saut.impulsion': 12 })
  })

  it('ignore ce qu’elle ne comprend pas', () => {
    for (const texte of ['', 'nimporte quoi', 'null', '[]', '{"saut.impulsion":"haut","inconnu.cle":3}']) {
      navigateur({ 'inkbox.reglages': texte })
      const tous = tiroirs()
      reprendre(tous)
      expect(valeurs(tous), texte).toEqual(valeurs(tiroirs()))
    }
  })

  it('laisse jouer quand le navigateur refuse', () => {
    const refus = () => {
      throw new Error('refusé')
    }
    vi.stubGlobal('localStorage', { getItem: refus, setItem: refus, removeItem: refus })
    const tous = tiroirs()
    reprendre(tous)
    changer(tous, 'course.croisiere', 10)
    expect(() => garder(tous)).not.toThrow()
    expect(() => garderLePerso('premier')).not.toThrow()
    expect(reprendreLePerso(['premier', 'deuxieme'])).toBe('premier')
  })

  it('retient le perso choisi, tant qu’il existe', () => {
    navigateur()
    expect(reprendreLePerso(['premier', 'deuxieme'])).toBe('premier')
    garderLePerso('deuxieme')
    expect(reprendreLePerso(['premier', 'deuxieme'])).toBe('deuxieme')
    expect(reprendreLePerso(['premier', 'troisieme'])).toBe('premier')
  })
})
