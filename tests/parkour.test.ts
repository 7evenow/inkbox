import { describe, expect, it } from 'vitest'
import { hasard } from '../src/commun/maths'
import { MOUVEMENTS } from '../src/persos/premier/simulation/mouvements'
import type { Barre, Boite, Cylindre, Element } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { faireLaBoucle } from './boucle'
import { Robot, terrainVague } from './robots'

/** Un bloc posé en travers du chemin, sa face avant en `face`. */
const bloc = (face: number, hauteur: number, epaisseur: number, plus: Partial<Boite> = {}): Boite => ({
  forme: 'boite',
  x: 0,
  y: 0,
  z: face + epaisseur / 2,
  largeur: 30,
  hauteur,
  profondeur: epaisseur,
  matiere: 'mur',
  ...plus,
})

const barreEn = (z: number, y: number): Barre => ({ forme: 'barre', x: 0, y, z, longueur: 4, rayon: 0.05, matiere: 'corail' })
const tube = (x: number, z: number, hauteur: number, prise: NonNullable<Cylindre['prise']>, cap = 0): Cylindre => ({
  forme: 'cylindre',
  x,
  y: 0,
  z,
  rayon: 0.08,
  hauteur,
  cap,
  prise,
  matiere: 'corail',
})

/** Un robot déjà lancé vers +z, à cette vitesse et à cette distance de z = 20. */
function lance(vitesse: number, distance: number, ...elements: Element[]): Robot {
  const robot = new Robot(terrainVague(...elements))
  // Moins vite que sa croisière : il garde l'allure voulue.
  if (vitesse < 8.8) robot.reglages.course.croisiere = robot.reglages.course.lancee = vitesse
  robot.corps.placer(0, 0, 20 - distance, 0)
  robot.corps.vz = vitesse
  robot.jeu.elan = vitesse > 8.8 ? 1 : 0
  robot.jeu.diriger(0, 1)
  return robot
}

/** Joue, et renvoie la suite des mouvements et la vitesse la plus basse, montée comprise. */
function raconter(robot: Robot, duree: number, ordres: () => void = () => {}): { suite: string[]; mini: number; haut: number } {
  const suite: string[] = []
  let mini = Infinity
  let haut = -Infinity
  robot.jouer(duree, () => {
    ordres()
    const { mouvement } = robot.jeu
    if (suite.at(-1) !== mouvement) suite.push(mouvement)
    mini = Math.min(mini, Math.hypot(robot.corps.vitesse, robot.corps.vy))
    haut = Math.max(haut, robot.corps.y)
  })
  return { suite, mini, haut }
}

/** Le même essai, avec un départ décalé de quelques centimètres à chaque fois : rien ne doit dépendre de la chance. */
function balayer(vitesses: readonly number[], essai: (vitesse: number, distance: number, nom: string) => void): void {
  for (const vitesse of vitesses) {
    for (let i = 0; i < 10; i++) essai(vitesse, vitesse * 0.6 + i * 0.05, `à ${vitesse} m/s, départ ${i}`)
  }
}

describe('un obstacle à mi-hauteur', () => {
  it('se franchit sans ralentir, quelle que soit la vitesse', () => {
    for (const [hauteur, epaisseur] of [[0.5, 0.5], [0.9, 0.3], [1.1, 1], [1.4, 2], [1.6, 0.3]] as const) {
      balayer([6, 8.8, 12.2], (vitesse, distance, nom) => {
        const robot = lance(vitesse, distance, bloc(20, hauteur, epaisseur))
        const { suite, mini } = raconter(robot, 1.6)
        expect(suite, `${hauteur} m, ${nom}`).toEqual(['course', 'franchir', 'course'])
        expect(mini, `${hauteur} m, ${nom}`).toBeGreaterThan(vitesse * 0.95)
      })
    }
  })

  it('se monte d’un bond s’il est trop épais pour passer par-dessus', () => {
    for (const hauteur of [0.6, 1, 1.4]) {
      balayer([6, 8.8, 12.2], (vitesse, distance, nom) => {
        const robot = lance(vitesse, distance, bloc(20, hauteur, 12))
        const { suite, mini } = raconter(robot, 1.2)
        expect(suite, `${hauteur} m, ${nom}`).toEqual(['course', 'monter', 'course'])
        expect(robot.corps.y).toBe(hauteur)
        expect(mini, `${hauteur} m, ${nom}`).toBeGreaterThan(vitesse * 0.6)
      })
    }
  })

  it('se passe en plongeant avec Espace, et relance vers le haut', () => {
    balayer([8.8, 12.2], (vitesse, _, nom) => {
      const robot = lance(vitesse, 5, bloc(20, 1.1, 3.5))
      robot.jusqua(() => 20 - robot.corps.z < 2)
      robot.jeu.presser('saut')
      robot.pas()
      const { suite, haut } = raconter(robot, 0.8)
      expect(suite.slice(0, 2), nom).toEqual(['saut de chat', 'envol'])
      expect(haut, nom).toBeGreaterThan(1)
      expect(robot.corps.vitesse, nom).toBeGreaterThan(vitesse * 0.95)
    })
  })

  it('laisse sauter plus loin quand Espace est pressé avant', () => {
    const robot = lance(12.2, 12, bloc(20, 1.1, 0.4))
    robot.jusqua(() => 20 - robot.corps.z < 5)
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jeu.pouvoirs.reglages.planer.duree = 0
    robot.jeu.pouvoirs.jets = 0
    robot.pas()
    const { suite } = raconter(robot, 0.65)
    expect(suite).toEqual(['saut', 'chute'])
  })

  it('ne le jette pas dans le vide tout seul', () => {
    const robot = new Robot({ ...terrainVague(bloc(0, 9, 12), { ...bloc(11.6, 1, 0.4), y: 9 }), depart: { x: 0, y: 9, z: 1, cap: 0 } })
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > 11.5)
    expect(robot.jeu.mouvement).not.toBe('franchir')
  })

  it('n’existe pas quand il lui tourne le dos ou s’arrête devant', () => {
    const robot = lance(8.8, 3, bloc(20, 1, 0.4))
    robot.jeu.diriger(0, 0)
    const { suite } = raconter(robot, 1)
    expect(suite).toEqual(['course'])
  })
})

describe('un rebord', () => {
  it('s’attrape en courant, jusqu’à 2,3 mètres', () => {
    for (const hauteur of [1.7, 2, 2.3]) {
      balayer([4, 8.8, 12.2], (vitesse, distance, nom) => {
        const robot = lance(vitesse, distance, bloc(20, hauteur, 14))
        const { suite, mini } = raconter(robot, 1.3)
        expect(suite, `${hauteur} m, ${nom}`).toEqual(['course', 'hisser', 'course'])
        expect(robot.corps.y).toBe(hauteur)
        expect(mini, `${hauteur} m, ${nom}`).toBeGreaterThan(3)
      })
    }
  })

  it('s’attrape au bout d’un mur de 5 mètres, grimpé en courant', () => {
    for (const hauteur of [2.6, 3.5, 5]) {
      balayer([6, 8.8, 12.2], (vitesse, distance, nom) => {
        const robot = lance(vitesse, distance, bloc(20, hauteur, 14))
        const { suite } = raconter(robot, 1.8)
        expect(suite, `${hauteur} m, ${nom}`).toEqual(['course', 'grimpe', 'hisser', 'course'])
        expect(robot.corps.y).toBe(hauteur)
      })
    }
  })

  it('le rattrape s’il ne demande rien, puis il monte quand on pousse', () => {
    const robot = lance(8.8, 2.4, bloc(20, 3.4, 14))
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.1)
    robot.jeu.diriger(0, 0)
    robot.jusqua(() => robot.jeu.mouvement === 'suspendu', 1)
    robot.jouer(0.5)
    expect(robot.jeu.mouvement).toBe('suspendu')
    expect(robot.corps.y).toBeCloseTo(3.4 - 1.82, 2)
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.auSol, 1)
    expect(robot.corps.y).toBe(3.4)
  })

  it('se lâche avec Ctrl', () => {
    const robot = lance(8.8, 2.4, bloc(20, 3.4, 14))
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jouer(0.1)
    robot.jeu.diriger(0, 0)
    robot.jusqua(() => robot.jeu.mouvement === 'suspendu', 1)
    robot.jeu.ordres.glisseGarde = true
    robot.jusqua(() => robot.corps.auSol, 1)
    expect(robot.corps.y).toBe(0)
  })

  it('se monte sans traverser ce qui dépasse dessous', () => {
    for (const saillie of [0.2, 0.35, 0.5]) {
      const robot = lance(11.5, 0.35, bloc(20, 1.2, 1), bloc(20 + saillie, 2.1, 10))
      const { corps, jeu } = robot
      const { suite } = raconter(robot, 0.6, () => {
        expect(jeu.terrain.mur(corps.x, corps.z, 0.12, corps.y + 0.55, corps.y + 1.6), `saillie de ${saillie} m`).toBeNull()
      })
      expect(suite, `saillie de ${saillie} m`).toContain('hisser')
      expect(corps.y).toBe(2.1)
    }
  })

  it('n’existe pas au bord du terrain', () => {
    const robot = lance(12.2, 8, bloc(20, 1.2, 0.5, { role: 'limite' }), bloc(20, 3, 0.5, { role: 'limite', y: 1.2 }))
    const { suite } = raconter(robot, 2)
    expect(suite).toEqual(['course'])
  })
})

describe('un grand mur', () => {
  const long = (): Boite => ({ ...bloc(0, 7, 60), x: 1, largeur: 2 })

  it('se court en sautant à côté, sous tous les angles', () => {
    for (const angle of [0, 15, 30, 45]) {
      const [s, c] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)]
      const robot = new Robot(terrainVague(long()))
      robot.corps.placer(-0.5 - s * 3, 0, 4, 0)
      robot.corps.vx = s * 8.8
      robot.corps.vz = c * 8.8
      robot.jeu.diriger(s, c)
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jusqua(() => robot.jeu.mouvement === 'course murale', 1)
      const [z, y] = [robot.corps.z, robot.corps.y]
      const { haut } = raconter(robot, 1)
      expect(robot.jeu.mouvement, `à ${angle}°`).toBe('course murale')
      expect(robot.corps.z - z, `à ${angle}°`).toBeGreaterThan(8)
      expect(haut - y, `à ${angle}°`).toBeGreaterThan(0.8)
    }
  })

  it('ne se court pas deux fois de suite sans rien toucher d’autre', () => {
    const robot = new Robot(terrainVague(long()))
    robot.corps.placer(-0.45, 0, 4, 0)
    robot.corps.vz = 8.8
    robot.jeu.diriger(0.3, 1)
    robot.jeu.presser('saut')
    const { suite } = raconter(robot, 2.4)
    expect(suite.filter((nom) => nom === 'course murale')).toHaveLength(1)
  })

  it('le lance de l’autre côté avec Espace, sans perdre de vitesse', () => {
    const robot = new Robot(terrainVague(long()))
    robot.corps.placer(-0.45, 0, 4, 0)
    robot.corps.vz = 12
    robot.jeu.elan = 1
    robot.jeu.diriger(0, 1)
    robot.jeu.presser('saut')
    robot.jusqua(() => robot.jeu.mouvement === 'course murale', 1)
    robot.jouer(0.4)
    robot.jeu.presser('saut')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('appui mural')
    expect(robot.corps.vx).toBeLessThan(-5)
    expect(robot.corps.vz).toBeGreaterThan(11)
    expect(robot.corps.vy).toBeGreaterThan(8)
  })

  it('se remonte jusqu’en haut entre deux murs, avec Espace seul', () => {
    for (const largeur of [2, 3.2, 4.5]) {
      for (const rythme of [36, 46, 58]) {
        const robot = lance(8.8, 8, bloc(20, 9, 8), { ...bloc(12 - largeur, 6.4, 8), y: 2.6 })
        robot.jusqua(() => robot.jeu.mouvement === 'grimpe', 2)
        let pas = 0
        let haut = 0
        robot.jouer(4, () => {
          // Arrivé plus haut que le toit, il s'y pose.
          if (++pas % rythme === 0 && !robot.corps.auSol && robot.corps.y < 9) robot.jeu.presser('saut')
          haut = Math.max(haut, robot.corps.auSol ? robot.corps.y : 0)
        })
        expect(haut, `écart ${largeur} m, un appui tous les ${rythme} pas`).toBe(9)
      }
    }
  })

  it('ne se remonte pas à l’infini en rebondissant toujours sur le même', () => {
    for (const rythme of [24, 40, 60, 90]) {
      const robot = lance(8.8, 8, bloc(20, 60, 2))
      let pas = 0
      const { haut } = raconter(robot, 15, () => {
        if (++pas % rythme === 0) robot.jeu.presser('saut')
      })
      expect(haut, `un appui tous les ${rythme} pas`).toBeLessThan(9)
    }
  })
})

describe('une barre', () => {
  it('s’attrape en l’air et le lance jusqu’à la suivante, à toutes les distances', () => {
    for (const hauteur of [2.9, 3.2, 3.5]) {
      for (const ecart of [2.6, 3.5, 5]) {
        for (const vitesse of [8.8, 12.2]) {
          const robot = lance(vitesse, 5, ...[0, 1, 2].map((i) => barreEn(20 + i * ecart, hauteur)))
          robot.jusqua(() => robot.corps.z > 16.6)
          robot.jeu.presser('saut')
          robot.jeu.ordres.sautGarde = true
          let prises = 0
          raconter(robot, 3, () => {
            if (robot.jeu.mouvement !== 'barre') return
            if (robot.jeu.depuisDebut < 0.009) prises++
            if (robot.jeu.sautDemande <= 0) robot.jeu.presser('saut')
          })
          expect(prises, `${hauteur} m de haut, ${ecart} m d’écart, ${vitesse} m/s`).toBe(3)
        }
      }
    }
  })

  it('le garde suspendu tant qu’on ne demande rien', () => {
    const robot = lance(8.8, 5, barreEn(20, 3.2))
    robot.jusqua(() => robot.corps.z > 16.6)
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => robot.jeu.mouvement === 'barre', 1)
    robot.jouer(3)
    expect(robot.jeu.mouvement).toBe('barre')
    expect(Math.hypot(robot.corps.y + 0.95 - 3.2, robot.corps.z - 20)).toBeCloseTo(0.87, 1)
  })

  it('se laisse passer en courant dessous', () => {
    const robot = lance(12.2, 6, barreEn(20, 2.2))
    expect(raconter(robot, 1).suite).toEqual(['course'])
  })
})

describe('un poteau', () => {
  it('le fait tourner et le lance du côté demandé, même pris de face', () => {
    for (const decalage of [0, 0.4, -0.4, 0.8]) {
      for (const cote of [1, -1]) {
        const robot = lance(8.8, 4, tube(decalage, 20, 6, 'poteau'))
        robot.jeu.presser('saut')
        robot.jeu.ordres.sautGarde = true
        robot.jusqua(() => robot.jeu.mouvement === 'poteau', 1)
        robot.jeu.diriger(cote, 0)
        robot.jeu.presser('saut')
        const nom = `décalé de ${decalage}, vers ${cote}`
        expect(robot.jusqua(() => robot.jeu.mouvement === 'envol', 1), nom).toBeLessThan(0.75)
        robot.jouer(0.3)
        expect(robot.corps.vx * cote, nom).toBeGreaterThan(8.8)
      }
    }
  })

  it('le laisse descendre jusqu’au sol, puis courir', () => {
    const robot = lance(8.8, 4, tube(0.4, 20, 6, 'poteau'))
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => robot.jeu.mouvement === 'poteau', 1)
    robot.jusqua(() => robot.corps.auSol, 3)
    expect(robot.corps.y).toBe(0)
  })

  it('s’enchaîne au suivant, sans être pris pour un muret quand il arrive près du bout', () => {
    for (const decalage of [0, 0.3, -0.4]) {
      for (const attente of [0, 0.1, 0.25]) {
        const robot = lance(8.8, 6.4, ...[0, 1, 2, 3].map((i) => tube(decalage, 20 + i * 5, 4.2, 'poteau')))
        robot.jusqua(() => robot.corps.z > 17.4)
        robot.jeu.presser('saut')
        robot.jeu.ordres.sautGarde = true
        let prises = 0
        const { suite } = raconter(robot, 3, () => {
          // Comme un joueur, il vise le poteau suivant.
          robot.jeu.diriger((decalage - robot.corps.x) * 0.25, 1)
          if (robot.jeu.mouvement !== 'poteau') return
          if (robot.jeu.depuisDebut < 0.009) prises++
          if (robot.jeu.depuisDebut > attente && robot.jeu.sautDemande <= 0) robot.jeu.presser('saut')
        })
        const nom = `décalé de ${decalage}, attente de ${attente} s`
        expect(suite, nom).not.toContain('franchir')
        expect(prises, nom).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

describe('une gouttière', () => {
  it('mène au toit, même prise un peu de côté', () => {
    for (const cote of [0, 0.4, 0.7]) {
      balayer([6, 12.2], (vitesse, distance, nom) => {
        const robot = lance(vitesse, distance, bloc(20, 9, 14), tube(cote, 19.9, 9, 'gouttiere', 180))
        const { suite } = raconter(robot, 3.5)
        expect(suite.slice(0, 4), `${cote} m de côté, ${nom}`).toEqual(['course', 'gouttière', 'hisser', 'course'])
      })
    }
  })

  it('s’arrête quand on ne pousse plus, et se quitte avec Espace', () => {
    const robot = lance(8.8, 5, bloc(20, 9, 14), tube(0, 19.9, 9, 'gouttiere', 180))
    robot.jusqua(() => robot.corps.y > 3)
    robot.jeu.diriger(0, 0)
    robot.jouer(0.5)
    const { y } = robot.corps
    robot.jouer(0.5)
    expect(robot.corps.y).toBeCloseTo(y, 3)
    robot.jeu.presser('saut')
    robot.pas()
    expect(robot.jeu.mouvement).toBe('appui mural')
    expect(robot.corps.vz).toBeLessThan(-6)
  })
})

describe('la boucle', () => {
  it('se traverse d’une traite, deux fois de suite, sans un seul arrêt', () => {
    const robot = new Robot(salleEssai())
    const { arret, ou, tours, vus } = faireLaBoucle(robot, 2)
    expect(arret, ou).toBeLessThan(0.05)
    for (const tour of tours) expect(tour).toBeLessThan(20)
    for (const nom of ['franchir', 'monter', 'hisser', 'barre', 'poteau', 'course murale', 'gouttière', 'appui mural', 'roulade']) {
      expect([...vus]).toContain(nom)
    }
  })

  it('se fait aussi sans jamais toucher à Espace, en passant par le sol', () => {
    const robot = new Robot(salleEssai())
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.z > 58, 20)
  })

  it('résiste à des robots lâchés n’importe où, qui attrapent tout ce qui passe', () => {
    const ville = salleEssai()
    const vus = new Set<string>()
    for (let numero = 1; numero <= 100; numero++) {
      // Les vingt derniers cherchent la bagarre : ils partent au milieu des mannequins, et ne font presque que frapper.
      const bagarreur = numero > 80
      const robot = new Robot(ville)
      const { jeu, corps } = robot
      const tirage = hasard(numero * 31)
      const x = [0, 15, 4][numero % 3]! + (tirage() - 0.5) * [6, 3, 50][numero % 3]!
      const z = tirage() * 78 - 20
      // Un bagarreur sur deux tombe d'abord de haut, sans rien faire : autrement, un robot se rattrape presque toujours avant de se briser les jambes.
      const tombe = bagarreur && numero % 2 === 1
      if (bagarreur) corps.placer(4 + tirage() * 5, tombe ? 14 : 0, -12 + tirage() * 5, 0)
      else corps.placer(x, jeu.terrain.sol(x, z, 0.2, 30)!.hauteur, z, 0)
      let immobile = 0
      robot.jouer(30, (temps) => {
        if (tombe && temps < 1.5) return void vus.add(jeu.mouvement)
        // Le plus souvent, il suit la boucle.
        if (bagarreur) {
          if (Math.round(temps * 120) % 60 === 0) jeu.diriger(0, 0)
          if (tirage() < 0.05) jeu.presser('frappe')
        } else if (Math.round(temps * 120) % 60 === 0) {
          const [versX, versZ] = corps.x > 7 ? [15 - corps.x, -8] : [-corps.x, 8]
          const angle = tirage() < 0.6 ? Math.atan2(versX, versZ) : tirage() * 6.3
          const force = tirage() < 0.3 ? 0 : 1
          jeu.diriger(Math.sin(angle) * force, Math.cos(angle) * force)
        }
        const part = bagarreur ? 0.05 : 1
        if (tirage() < 0.025 * part) jeu.presser('saut')
        if (tirage() < 0.015 * part) jeu.presser('dash')
        if (tirage() < 0.005 * part) jeu.presser('fouet')
        if (tirage() < 0.008 * part) jeu.presser('rail')
        if (tirage() < 0.01) jeu.presser('frappe')
        if (tirage() < 0.01) jeu.presser('arme')
        if (tirage() < 0.004) jeu.presser('changer')
        if (bagarreur && tirage() < 0.02) jeu.presser('contre')
        if (bagarreur && jeu.pouvoirs.combat.finisher.pret) jeu.presser('finisher')
        if (tirage() < 0.008) jeu.presser('glisse')
        jeu.pouvoirs.gardes.frappe = Math.sin(temps * 1.1 + numero * 4) > (bagarreur ? 0.8 : 0.2)
        jeu.pouvoirs.gardes.arme = Math.sin(temps * 0.8 + numero * 6) > 0.3
        jeu.pouvoirs.gardes.contre = bagarreur && Math.sin(temps * 1.5 + numero) > 0.6
        jeu.pouvoirs.gardes.rail = Math.sin(temps * 1.7 + numero * 5) > -0.3
        jeu.pouvoirs.gardes.fouet = Math.sin(temps * 1.3 + numero) > 0.5
        jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > (numero % 2 ? 0.6 : -0.4)
        jeu.ordres.glisseGarde = Math.sin(temps * 2.3 + numero * 2) > 0.85
        jeu.pouvoirs.gardes.encre = Math.sin(temps * 0.9 + numero * 3) > 0.3
        vus.add(jeu.mouvement)

        const nom = `robot ${numero}, ${jeu.mouvement} en ${corps.x.toFixed(1)}, ${corps.y.toFixed(1)}, ${corps.z.toFixed(1)}`
        const vitesse = Math.hypot(corps.vitesse, corps.vy)
        // Seuls le dash, et lui quand il est sous son encre, passent à travers les murs. En rejoignant une barre par le bout, il peut frôler le montant qui la porte. Arrivé droit sur un poteau, il part de son milieu.
        const auMur = jeu.mouvement !== 'dash' && !jeu.pouvoirs.combat.flaque.dessous && jeu.terrain.mur(corps.x, corps.z, 0.12, corps.y + 0.55, corps.y + corps.hauteur - 0.1, ({ element }) => !['barre', 'poteau'].includes(jeu.mouvement) || !element.fin)
        // Contre un mur ou pendu à un rebord, c'est normal de ne plus bouger.
        immobile = vitesse < 0.3 && jeu.ordres.force > 0 && !corps.auSol && jeu.mouvement !== 'suspendu' ? immobile + 1 : 0
        // Il peut quitter la terrasse par les ouvertures, mais pas passer à travers son sol. Tombé dehors, un dash peut couper le coin de l'immeuble, pas y rester.
        const sousLeSol = jeu.mouvement !== 'dash' && corps.y < -0.01 && Math.abs(corps.x) < 34 && corps.z > -24 && corps.z < 62
        if (!(vitesse < 75) || auMur || immobile > 120 || sousLeSol) throw new Error(nom)
      })
    }
    expect(MOUVEMENTS.map(({ nom }) => nom).filter((nom) => !vus.has(nom))).toEqual([])
  }, 30_000)
})
