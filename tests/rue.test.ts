import { describe, expect, it } from 'vitest'
import { PAS } from '../src/simulation/horloge'
import { Rue } from '../src/simulation/rue/rue'
import type { Incident } from '../src/simulation/rue/incident'
import { GABARIT, MODELES } from '../src/simulation/rue/modeles'
import { DEPART } from '../src/ville/grand-quartier'
import { CARREFOURS } from '../src/ville/grand-quartier/chaussees'
import { enX, enZ, RESEAU } from '../src/ville/grand-quartier/plan'
import { Plan } from '../src/ville/reseau'
import { salleEssai } from '../src/ville/salle-essai'
import type { Mannequin } from '../src/simulation/adversaires/mannequin'
import type { Passant } from '../src/simulation/rue/passants'
import { RobotDe } from './robots'
import { Pouvoirs } from '../src/simulation/pouvoirs'

const ville = salleEssai()
/** Un carrefour de la rue des restaurants. */
const [X, Z] = [enX(-92), enZ(0)]
const plan = new Plan(RESEAU)

/** Un robot posé là, et la rue de sa ville. */
function ici(x: number, y: number, z: number): { robot: RobotDe; rue: Rue } {
  const robot = new RobotDe(new Pouvoirs(), ville)
  robot.jeu.corps.placer(x, y, z, 0)
  return { robot, rue: robot.jeu.rue! }
}

const attendre = (robot: RobotDe, duree: number, regarder: () => void = () => {}): void => {
  for (let i = 0; i < duree / PAS; i++) {
    robot.pas()
    regarder()
  }
}

describe('la rue', () => {
  it('ne bouge que quand il est là', () => {
    const { robot, rue } = ici(0, 0, 0)
    attendre(robot, 2)
    expect(rue.eveillee).toBe(false)
    expect(robot.jeu.terrain.mobiles).toEqual([])
    robot.jeu.corps.placer(DEPART.x, DEPART.y, DEPART.z, 0)
    attendre(robot, 2)
    expect(rue.eveillee).toBe(true)
    expect(robot.jeu.terrain.mobiles.length).toBeGreaterThan(0)
  })

  it.each([[-85, 20], [-255, 100], [-262, -100]])('pendant quatre minutes, en %s, %s, aucune voiture n’en touche une autre, ni un passant, ni ne reste coincée', (u, v) => {
    const { robot, rue } = ici(enX(u), 0.2, enZ(v))
    const passees = new Set<unknown>()
    const immobiles = new Map<unknown, number>()
    let pire = 0
    let dedans = 0
    let renverses = 0
    let proches = Infinity
    attendre(robot, 240, () => {
      const presentes = rue.voitures.toutes.filter(({ attente }) => attente <= 0)
      for (const voiture of presentes) {
        passees.add(voiture.trajet)
        immobiles.set(voiture, voiture.vitesse < 0.1 ? (immobiles.get(voiture) ?? 0) + PAS : 0)
        pire = Math.max(pire, immobiles.get(voiture)!)
        // Une fois entrée dans le croisement, elle en ressort : c'est là que tout se bloquait.
        const { arret, libre } = voiture.trajet
        if (voiture.place > arret + 1 && voiture.place < libre) dedans = Math.max(dedans, immobiles.get(voiture)!)
        for (const autre of presentes) if (autre !== voiture) proches = Math.min(proches, Math.hypot(autre.x - voiture.x, autre.z - voiture.z))
        const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
        const { long, large } = MODELES[voiture.modele]
        for (const { x, z } of rue.passants.tous) {
          const [dx, dz] = [x - voiture.x, z - voiture.z]
          if (Math.abs(dx * sin + dz * cos) < long / 2 && Math.abs(dx * cos - dz * sin) < large / 2) renverses++
        }
      }
    })
    expect(passees.size).toBeGreaterThan(3)
    expect(pire).toBeLessThan(80)
    expect(renverses).toBe(0)
    expect(proches).toBeGreaterThan(GABARIT.large)
    expect(dedans).toBeLessThan(4)
  })

  it('les passants restent sur les trottoirs, sauf aux passages piétons', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const allees = rue.passants.tous.map(({ x, z }) => ({ x, z, loin: 0 }))
    attendre(robot, 90, () => {
      rue.passants.tous.forEach(({ x, z }, n) => {
        const { bord, trottoir } = plan.ecart(x, z)
        if (bord < 0) expect(Math.min(...CARREFOURS.map((lieu) => Math.hypot(x - lieu.x, z - lieu.z)))).toBeLessThan(26)
        expect(bord, `${(x - enX(0)).toFixed(1)}, ${(z - enZ(0)).toFixed(1)}`).toBeLessThan(trottoir + 2)
        allees[n]!.loin = Math.max(allees[n]!.loin, Math.hypot(x - allees[n]!.x, z - allees[n]!.z))
      })
    })
    for (const { loin } of allees) expect(loin).toBeGreaterThan(5)
  })

  it('une voiture s’arrête devant lui, et klaxonne s’il reste là', () => {
    const { robot, rue } = ici(X + 2.5, 0.05, Z + 22)
    let klaxons = 0
    let contact = Infinity
    attendre(robot, 25, () => {
      robot.jeu.corps.placer(X + 2.5, 0, Z + 22, 0)
      klaxons += robot.jeu.relever().filter(({ nom }) => nom === 'klaxon').length
      for (const { x, z, attente } of rue.voitures.toutes) if (attente <= 0 && Math.abs(x - X - 2.5) < 1) contact = Math.min(contact, Math.abs(z - Z - 22))
    })
    expect(klaxons).toBeGreaterThan(0)
    expect(contact).toBeGreaterThan(GABARIT.long / 2 + 0.4)
    expect(contact).toBeLessThan(GABARIT.long / 2 + 4)
  })

  it('debout sur un toit, il avance avec la voiture', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    const roule = () => rue.voitures.toutes.find(({ attente, vitesse, place, trajet }) => attente <= 0 && vitesse > 6 && trajet.feux && trajet.arret - place > 24)
    while (!roule()) robot.pas()
    const voiture = roule()!
    robot.jeu.corps.placer(voiture.x, 1.55, voiture.z, voiture.cap)
    attendre(robot, 0.4)
    const depart = { x: robot.jeu.corps.x, z: robot.jeu.corps.z }
    attendre(robot, 1.2)
    const { corps } = robot.jeu
    expect(Math.hypot(corps.x - depart.x, corps.z - depart.z)).toBeGreaterThan(3)
    expect(Math.hypot(corps.x - voiture.x, corps.z - voiture.z)).toBeLessThan(2.4)
    expect(corps.y).toBeGreaterThan(0.8)
  })
})

/** Quelqu'un qui sait se battre, sans rien d'autre. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}

/** Fait arriver celui-là tout de suite, dès que quelqu'un s'y prête. */
function provoquer(robot: RobotDe, incident: Incident): void {
  const { hasards, passants } = robot.jeu.rue!
  attendre(robot, 1)
  for (let i = 0; i < 40 / PAS && !hasards.enCours; i++) {
    if (incident.commencer(robot.jeu, passants)) hasards.enCours = incident
    else robot.pas()
  }
}

describe('une agression', () => {
  /** Attend qu'elle éclate. */
  function eclater(): { robot: RobotDe; rue: Rue; eux: RobotDe['jeu']['adversaires']['mannequins'] } {
    const robot = new RobotDe(new Costaud(), ville)
    robot.jeu.corps.placer(X + 7, 0.2, Z + 20, 0)
    const rue = robot.jeu.rue!
    provoquer(robot, rue.agression)
    expect(rue.agression.victime).not.toBeNull()
    return { robot, rue, eux: robot.jeu.adversaires.mannequins.filter(({ depart }) => depart.surgit === 'agression') }
  }

  it('n’arrive jamais devant quelqu’un qui ne sait pas se battre', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    attendre(robot, 70, () => expect(rue.agression.victime).toBeNull())
  })

  /** Ils l'ont rejoint, et le tiennent. */
  function attraper(): ReturnType<typeof eclater> {
    const scene = eclater()
    const victime = scene.rue.agression.victime!
    for (let i = 0; i < 16 / PAS && !scene.rue.agression.tenue; i++) {
      scene.robot.pas()
      if (!scene.rue.agression.tenue) expect(victime.etat).not.toBe('tenu')
    }
    expect(scene.rue.agression.tenue).toBe(true)
    return scene
  }

  it('ils arrivent de là où il ne les voit pas, en marchant, et personne ne se doute de rien', () => {
    const { robot, eux } = eclater()
    for (const { x, z } of eux) expect(Math.hypot(x - robot.jeu.corps.x, z - robot.jeu.corps.z)).toBeGreaterThan(8)
    expect(robot.jeu.relever().some(({ nom }) => nom === 'agression')).toBe(false)
  })

  it('l’un d’eux attrape un passant par le col, les autres l’entourent, et tout le monde s’enfuit', () => {
    const { robot, rue, eux } = attraper()
    const victime = rue.agression.victime!
    expect(robot.jeu.relever().some(({ nom }) => nom === 'agression')).toBe(true)
    attendre(robot, 3)
    expect(victime.etat).toBe('tenu')
    const chefs = eux.filter(({ humeur }) => humeur === 'empoigne')
    expect(chefs).toHaveLength(1)
    // Juste à la distance où leurs gestes vont ensemble, et face à face.
    expect(Math.hypot(chefs[0]!.x - victime.x, chefs[0]!.z - victime.z)).toBeCloseTo(0.74, 1)
    expect(Math.cos(chefs[0]!.cap - victime.cap)).toBeLessThan(-0.95)
    for (const { x, z } of eux) expect(Math.hypot(x - victime.x, z - victime.z)).toBeLessThan(2.6)
    for (const passant of rue.passants.tous) if (passant !== victime && Math.hypot(passant.x - victime.x, passant.z - victime.z) < 10) expect(passant.etat).toBe('fuit')
  })

  it('il s’approche : ils se retournent contre lui. Battus, le passant le remercie, puis repart', () => {
    const { robot, rue, eux } = attraper()
    const victime = rue.agression.victime!
    attendre(robot, 1)
    robot.jeu.corps.placer(victime.x + Math.sin(victime.cap) * 4, 0.2, victime.z + Math.cos(victime.cap) * 4, 0)
    attendre(robot, 0.2)
    expect(rue.agression.engagee).toBe(true)
    expect(victime.etat).toBe('tremble')
    expect(robot.jeu.adversaires.menace.enColere).toBe(true)
    robot.jeu.relever()
    for (const lui of eux) lui.recevoir({ genre: 'eclate', pousse: 0 } as never, 1, 0, 0, 0)
    attendre(robot, 0.1)
    expect(robot.jeu.relever().some(({ nom }) => nom === 'secouru')).toBe(true)
    expect(victime.etat).toBe('remercie')
    attendre(robot, 5)
    expect(rue.agression.victime).toBeNull()
    expect(victime.etat).not.toBe('remercie')
    // Personne ne se reforme : la rue redevient calme.
    expect(eux.every(({ etat }) => etat === 'défait')).toBe(true)
  })

  it('s’il ne vient pas, ils finissent par s’en aller ; et s’il recommence, tout le monde disparaît', () => {
    const { robot, rue, eux } = attraper()
    attendre(robot, 61)
    expect(eux.every(({ fuit, fini }) => fuit || fini)).toBe(true)
    // Le premier d'entre eux vole aussi des sacs : pas cette fois.
    attendre(robot, 25, () => {
      if (rue.hasards.enCours !== rue.agression) rue.hasards.oublier()
    })
    expect(rue.agression.victime).toBeNull()
    expect(eux.every(({ absent }) => absent)).toBe(true)
    const suite = attraper()
    suite.robot.jeu.revenir()
    expect(suite.rue.agression.victime).toBeNull()
    expect(suite.eux.every(({ absent }) => absent)).toBe(true)
  })
})

describe('un vol', () => {
  const voler = (): { robot: RobotDe; rue: Rue; voleur: Mannequin; victime: Passant } => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    provoquer(robot, rue.vol)
    return { robot, rue, voleur: robot.jeu.adversaires.mannequins[rue.vol.sac.numero]!, victime: rue.vol.victime! }
  }
  /** Il est là, à côté de quelque chose. */
  const aller = (robot: RobotDe, { x, z }: { x: number; z: number }): void => {
    robot.jeu.corps.placer(x + 0.7, 0.2, z, 0)
    attendre(robot, 0.1)
  }

  it('éclate aussi devant quelqu’un qui ne sait pas se battre, et le voleur s’échappe si on le laisse', () => {
    const { robot, rue, voleur, victime } = voler()
    expect(victime.etat).toBe('appelle')
    attendre(robot, 6)
    expect(Math.hypot(voleur.x - victime.x, voleur.z - victime.z)).toBeGreaterThan(8)
    expect(rue.vol.repere).toBe(rue.vol.sac)
    attendre(robot, 60, () => {
      if (rue.hasards.enCours !== rue.vol) robot.jeu.rue!.hasards.oublier()
    })
    expect(voleur.absent).toBe(true)
    expect(victime.etat).not.toBe('appelle')
  })

  it('renversé, il se relève et repart avec le sac ; KO, il le lâche ; et c’est en le rapportant qu’on nous remercie', () => {
    const { robot, rue: { vol }, voleur, victime } = voler()
    voleur.recevoir({ genre: 'projette', plie: true, pousse: 3, monte: 3 }, 1, 0, 0, 0)
    attendre(robot, 3.5)
    expect(vol.avec).toBe('voleur')
    expect(voleur.fuit).toBe(true)
    expect(Math.hypot(voleur.vx, voleur.vz)).toBeGreaterThan(5)
    voleur.recevoir({ genre: 'eclate', pousse: 0 }, 1, 0, 0, 0)
    attendre(robot, 0.8)
    expect(vol.avec).toBe('personne')
    expect(victime.etat).toBe('appelle')
    aller(robot, vol.sac)
    expect(vol.avec).toBe('lui')
    expect(vol.repere).toBe(victime)
    // À l'arrêt, il se baisse pour le prendre.
    expect(robot.jeu.mouvement).toBe('ramasse')
    attendre(robot, 1.5)
    expect(robot.jeu.mouvement).toBe('course')
    aller(robot, victime)
    expect(robot.jeu.mouvement).toBe('donne')
    expect(victime.etat).toBe('reçoit')
    // Le sac ne change de mains qu'au milieu du geste.
    expect(vol.avec).toBe('lui')
    attendre(robot, 1)
    expect(vol.avec).toBe('victime')
    expect(victime.porte).toBe('sac')
    attendre(robot, 5)
    expect(vol.victime).toBeNull()
    expect(victime.tranquille).toBe(true)
  })

  it('en pleine course, il cueille le sac sans s’arrêter', () => {
    const { robot, rue: { vol }, voleur } = voler()
    // Loin de sa victime : là, il ne le rend pas tout de suite.
    attendre(robot, 3)
    voleur.recevoir({ genre: 'eclate', pousse: 0 }, 1, 0, 0, 0)
    attendre(robot, 1.5)
    const { jeu } = robot
    jeu.corps.placer(vol.sac.x - 1.2, 0.2, vol.sac.z, Math.PI / 2)
    jeu.corps.vx = 8
    jeu.diriger(1, 0)
    attendre(robot, 0.2)
    expect(vol.avec).toBe('lui')
    expect(jeu.rue!.charge?.auPassage).toBe(true)
    expect(jeu.mouvement).toBe('course')
    expect(jeu.corps.vitesse).toBeGreaterThan(5)
  })

  it('ne s’en prend jamais à quelqu’un qui a déjà une main prise par son parapluie', () => {
    expect(voler().victime.parapluie).toBe(false)
  })

  it('qui ne sait pas se battre le lui reprend en le touchant', () => {
    const { robot, rue: { vol }, voleur } = voler()
    aller(robot, voleur)
    expect(vol.avec).not.toBe('voleur')
  })
})

describe('un chat perdu', () => {
  it('est posé au bord d’un toit : on le prend, on le ramène, et on nous remercie', () => {
    const { robot, rue } = ici(X + 7, 0.2, Z + 20)
    provoquer(robot, rue.chat)
    const { chat } = rue.chat
    const victime = rue.chat.victime!
    expect(chat.y).toBeGreaterThan(7)
    expect(rue.chat.repere).toBe(chat)
    robot.jeu.corps.placer(chat.x + 0.8, chat.y, chat.z, 0)
    attendre(robot, 0.2)
    expect(rue.chat.avec).toBe('lui')
    expect(rue.chat.repere).toBe(victime)
    expect(robot.jeu.mouvement).toBe('ramasse')
    attendre(robot, 2)
    robot.jeu.corps.placer(victime.x, victime.y, victime.z + 1.2, 0)
    attendre(robot, 0.2)
    expect(robot.jeu.mouvement).toBe('donne')
    expect(victime.etat).toBe('reçoit')
    attendre(robot, 7)
    expect(victime.porte).toBe('chat')
    expect(rue.chat.victime).toBeNull()
  })

  it('chaque perche est vraiment au bord d’un toit', () => {
    const { robot } = ici(0, 0, 0)
    for (const { x, y, z } of ville.rues!.perches) {
      const toit = robot.jeu.terrain.sol(x, z, 0.2, y + 2)
      expect(toit).not.toBeNull()
      expect(Math.abs(toit!.hauteur - y)).toBeLessThan(1.2)
    }
  })
})
